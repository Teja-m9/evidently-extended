"""Drift detection endpoints: run analysis, get results, compare distributions."""

from __future__ import annotations

import uuid
from typing import Any, Dict, Optional

import numpy as np
from fastapi import APIRouter, Depends, HTTPException, Query, status
from scipy import stats as sp_stats
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api.middleware.auth import get_current_user
from backend.models.database import DriftResult, Project, User, get_db
from backend.models.schemas import (
    DistributionCompareRequest,
    DistributionCompareResponse,
    DriftAnalysisRequest,
    DriftResultListResponse,
    DriftResultResponse,
)

router = APIRouter(prefix="/drift", tags=["Drift Detection"])

# ── Default thresholds per method ────────────────────────────────────────

_DEFAULT_THRESHOLDS: Dict[str, float] = {
    "ks": 0.05,
    "psi": 0.2,
    "kl_divergence": 0.1,
    "wasserstein": 0.1,
    "chi_squared": 0.05,
    "jensen_shannon": 0.1,
}


# ── Statistical helpers ──────────────────────────────────────────────────

def _ks_test(ref: np.ndarray, cur: np.ndarray) -> float:
    stat, p_value = sp_stats.ks_2samp(ref, cur)
    return float(p_value)


def _psi(ref: np.ndarray, cur: np.ndarray, bins: int = 20) -> float:
    """Population Stability Index."""
    eps = 1e-8
    breakpoints = np.histogram_bin_edges(np.concatenate([ref, cur]), bins=bins)
    ref_hist = np.histogram(ref, bins=breakpoints)[0].astype(float)
    cur_hist = np.histogram(cur, bins=breakpoints)[0].astype(float)
    ref_pct = ref_hist / (ref_hist.sum() + eps)
    cur_pct = cur_hist / (cur_hist.sum() + eps)
    ref_pct = np.clip(ref_pct, eps, None)
    cur_pct = np.clip(cur_pct, eps, None)
    return float(np.sum((cur_pct - ref_pct) * np.log(cur_pct / ref_pct)))


def _kl_divergence(ref: np.ndarray, cur: np.ndarray, bins: int = 20) -> float:
    eps = 1e-8
    breakpoints = np.histogram_bin_edges(np.concatenate([ref, cur]), bins=bins)
    ref_hist = np.histogram(ref, bins=breakpoints)[0].astype(float)
    cur_hist = np.histogram(cur, bins=breakpoints)[0].astype(float)
    ref_pct = ref_hist / (ref_hist.sum() + eps) + eps
    cur_pct = cur_hist / (cur_hist.sum() + eps) + eps
    return float(np.sum(ref_pct * np.log(ref_pct / cur_pct)))


def _wasserstein(ref: np.ndarray, cur: np.ndarray) -> float:
    return float(sp_stats.wasserstein_distance(ref, cur))


def _chi_squared(ref: np.ndarray, cur: np.ndarray, bins: int = 20) -> float:
    breakpoints = np.histogram_bin_edges(np.concatenate([ref, cur]), bins=bins)
    ref_hist = np.histogram(ref, bins=breakpoints)[0].astype(float)
    cur_hist = np.histogram(cur, bins=breakpoints)[0].astype(float)
    stat, p_value = sp_stats.chisquare(cur_hist + 1, f_exp=ref_hist + 1)
    return float(p_value)


def _jensen_shannon(ref: np.ndarray, cur: np.ndarray, bins: int = 20) -> float:
    eps = 1e-8
    breakpoints = np.histogram_bin_edges(np.concatenate([ref, cur]), bins=bins)
    ref_hist = np.histogram(ref, bins=breakpoints)[0].astype(float)
    cur_hist = np.histogram(cur, bins=breakpoints)[0].astype(float)
    ref_pct = ref_hist / (ref_hist.sum() + eps) + eps
    cur_pct = cur_hist / (cur_hist.sum() + eps) + eps
    m = 0.5 * (ref_pct + cur_pct)
    jsd = 0.5 * float(np.sum(ref_pct * np.log(ref_pct / m))) + 0.5 * float(
        np.sum(cur_pct * np.log(cur_pct / m))
    )
    return float(np.sqrt(max(jsd, 0.0)))


_DRIFT_FUNCTIONS = {
    "ks": _ks_test,
    "psi": _psi,
    "kl_divergence": _kl_divergence,
    "wasserstein": _wasserstein,
    "chi_squared": _chi_squared,
    "jensen_shannon": _jensen_shannon,
}


def _compute_summary(data: np.ndarray) -> Dict[str, Any]:
    return {
        "mean": float(np.mean(data)),
        "std": float(np.std(data)),
        "min": float(np.min(data)),
        "max": float(np.max(data)),
        "median": float(np.median(data)),
        "count": int(len(data)),
    }


# ── Routes ───────────────────────────────────────────────────────────────

@router.post(
    "/analyze",
    response_model=DriftResultResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Run a drift analysis on supplied data",
)
async def run_drift_analysis(
    body: DriftAnalysisRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DriftResult:
    # Verify project ownership
    proj = await db.execute(
        select(Project).where(
            Project.id == body.project_id, Project.owner_id == current_user.id
        )
    )
    if proj.scalar_one_or_none() is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    ref = np.array(body.reference_data, dtype=float)
    cur = np.array(body.current_data, dtype=float)

    method = body.drift_method
    threshold = body.threshold or _DEFAULT_THRESHOLDS.get(method, 0.05)

    compute_fn = _DRIFT_FUNCTIONS.get(method)
    if compute_fn is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unknown drift method: {method}",
        )

    score = compute_fn(ref, cur)

    # For p-value based methods (ks, chi_squared), drift = p < threshold
    # For distance-based methods, drift = score > threshold
    if method in ("ks", "chi_squared"):
        is_drifted = score < threshold
    else:
        is_drifted = score > threshold

    result = DriftResult(
        project_id=body.project_id,
        feature_name=body.feature_name,
        drift_method=method,
        drift_score=score,
        is_drifted=is_drifted,
        threshold=threshold,
        reference_distribution=_compute_summary(ref),
        current_distribution=_compute_summary(cur),
        details={
            "method": method,
            "n_reference": len(body.reference_data),
            "n_current": len(body.current_data),
        },
    )
    db.add(result)
    await db.flush()
    await db.refresh(result)
    return result


@router.get(
    "/results",
    response_model=DriftResultListResponse,
    summary="List drift results for a project",
)
async def list_drift_results(
    project_id: uuid.UUID = Query(...),
    feature_name: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DriftResultListResponse:
    # Verify project
    proj = await db.execute(
        select(Project).where(
            Project.id == project_id, Project.owner_id == current_user.id
        )
    )
    if proj.scalar_one_or_none() is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    base_q = select(DriftResult).where(DriftResult.project_id == project_id)
    if feature_name:
        base_q = base_q.where(DriftResult.feature_name == feature_name)

    total_result = await db.execute(
        select(func.count()).select_from(base_q.subquery())
    )
    total = total_result.scalar_one()

    rows = await db.execute(
        base_q.order_by(DriftResult.timestamp.desc()).offset(skip).limit(limit)
    )
    items = list(rows.scalars().all())

    return DriftResultListResponse(items=items, total=total)


@router.get(
    "/results/{result_id}",
    response_model=DriftResultResponse,
    summary="Get a single drift result",
)
async def get_drift_result(
    result_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DriftResult:
    result = await db.execute(
        select(DriftResult).where(DriftResult.id == result_id)
    )
    drift = result.scalar_one_or_none()
    if drift is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Drift result not found")

    # Verify ownership through project
    proj = await db.execute(
        select(Project).where(
            Project.id == drift.project_id, Project.owner_id == current_user.id
        )
    )
    if proj.scalar_one_or_none() is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Drift result not found")

    return drift


@router.post(
    "/compare-distributions",
    response_model=DistributionCompareResponse,
    summary="Compare two distributions and return histogram + statistics",
)
async def compare_distributions(
    body: DistributionCompareRequest,
    _current_user: User = Depends(get_current_user),
) -> DistributionCompareResponse:
    ref = np.array(body.reference_data, dtype=float)
    cur = np.array(body.current_data, dtype=float)
    bins = body.bins

    breakpoints = np.histogram_bin_edges(np.concatenate([ref, cur]), bins=bins)
    ref_counts, _ = np.histogram(ref, bins=breakpoints)
    cur_counts, _ = np.histogram(cur, bins=breakpoints)

    bin_edges = breakpoints.tolist()

    ks_stat, ks_p = sp_stats.ks_2samp(ref, cur)

    return DistributionCompareResponse(
        reference_histogram={
            "counts": ref_counts.tolist(),
            "bin_edges": bin_edges,
        },
        current_histogram={
            "counts": cur_counts.tolist(),
            "bin_edges": bin_edges,
        },
        statistics={
            "reference": _compute_summary(ref),
            "current": _compute_summary(cur),
            "ks_statistic": float(ks_stat),
            "ks_p_value": float(ks_p),
            "wasserstein_distance": float(sp_stats.wasserstein_distance(ref, cur)),
        },
    )
