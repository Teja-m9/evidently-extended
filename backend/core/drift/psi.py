"""Population Stability Index (PSI) for distribution drift detection.

PSI measures how much a population has shifted between two distributions
(typically a reference/expected distribution and an actual/observed one).
Values are interpreted as:
    PSI < 0.10  -- no significant shift
    PSI 0.10-0.25 -- moderate shift, investigation recommended
    PSI >= 0.25 -- significant shift, action required
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from enum import Enum
from typing import List, Optional, Sequence, Union

import numpy as np
from numpy.typing import ArrayLike

logger = logging.getLogger(__name__)

__all__ = [
    "PSIResult",
    "PSISeverity",
    "BucketMethod",
    "compute_psi",
    "compute_psi_multidimensional",
]

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

_EPSILON = 1e-6  # smoothing constant to avoid log(0)


class PSISeverity(Enum):
    """Severity classification for PSI values."""

    NO_SHIFT = "no_shift"
    MODERATE = "moderate"
    SIGNIFICANT = "significant"


class BucketMethod(Enum):
    """Strategy for bucketing continuous distributions."""

    FIXED_WIDTH = "fixed_width"
    QUANTILE = "quantile"
    CUSTOM = "custom"


# ---------------------------------------------------------------------------
# Result container
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class PSIResult:
    """Holds the result of a PSI computation."""

    psi: float
    severity: PSISeverity
    bucket_psi: np.ndarray  # per-bucket contribution
    bucket_edges: np.ndarray
    reference_proportions: np.ndarray
    actual_proportions: np.ndarray

    def to_dict(self) -> dict:
        return {
            "psi": self.psi,
            "severity": self.severity.value,
            "bucket_psi": self.bucket_psi.tolist(),
            "bucket_edges": self.bucket_edges.tolist(),
            "reference_proportions": self.reference_proportions.tolist(),
            "actual_proportions": self.actual_proportions.tolist(),
        }


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _classify_psi(value: float) -> PSISeverity:
    if value < 0.10:
        return PSISeverity.NO_SHIFT
    if value < 0.25:
        return PSISeverity.MODERATE
    return PSISeverity.SIGNIFICANT


def _to_array(x: ArrayLike) -> np.ndarray:
    arr = np.asarray(x, dtype=np.float64).ravel()
    if arr.size == 0:
        raise ValueError("Input array must not be empty.")
    if np.any(np.isnan(arr)):
        logger.warning("NaN values detected; they will be dropped.")
        arr = arr[~np.isnan(arr)]
        if arr.size == 0:
            raise ValueError("All values are NaN after filtering.")
    return arr


def _compute_edges(
    reference: np.ndarray,
    actual: np.ndarray,
    n_buckets: int,
    method: BucketMethod,
    custom_edges: Optional[np.ndarray],
) -> np.ndarray:
    """Compute bucket edges based on the chosen strategy."""
    if method == BucketMethod.CUSTOM:
        if custom_edges is None:
            raise ValueError("custom_edges must be provided when method is CUSTOM.")
        edges = np.sort(np.asarray(custom_edges, dtype=np.float64))
        if edges.size < 2:
            raise ValueError("custom_edges must contain at least 2 values.")
        return edges

    combined_min = min(reference.min(), actual.min())
    combined_max = max(reference.max(), actual.max())

    if method == BucketMethod.FIXED_WIDTH:
        edges = np.linspace(combined_min, combined_max, n_buckets + 1)
    elif method == BucketMethod.QUANTILE:
        # Use reference distribution quantiles so bucketing is stable
        quantiles = np.linspace(0, 100, n_buckets + 1)
        edges = np.percentile(reference, quantiles)
        # Deduplicate while keeping first and last
        edges = np.unique(edges)
        if edges.size < 2:
            # Fallback to fixed width if all values are identical
            edges = np.linspace(combined_min, combined_max, n_buckets + 1)
    else:
        raise ValueError(f"Unknown bucket method: {method}")

    # Extend edges slightly to capture boundary values
    edges[0] = min(edges[0], combined_min) - _EPSILON
    edges[-1] = max(edges[-1], combined_max) + _EPSILON
    return edges


def _bucket_proportions(data: np.ndarray, edges: np.ndarray) -> np.ndarray:
    """Return the proportion of *data* falling in each bucket defined by *edges*."""
    counts = np.histogram(data, bins=edges)[0].astype(np.float64)
    proportions = counts / counts.sum()
    # Apply smoothing to avoid zero proportions
    proportions = np.clip(proportions, _EPSILON, None)
    proportions /= proportions.sum()
    return proportions


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------


def compute_psi(
    reference: ArrayLike,
    actual: ArrayLike,
    n_buckets: int = 10,
    method: BucketMethod = BucketMethod.QUANTILE,
    custom_edges: Optional[ArrayLike] = None,
) -> PSIResult:
    """Compute the Population Stability Index between *reference* and *actual*.

    Parameters
    ----------
    reference : array-like
        The baseline / expected distribution.
    actual : array-like
        The current / observed distribution.
    n_buckets : int
        Number of buckets (ignored when *method* is ``CUSTOM``).
    method : BucketMethod
        Bucketing strategy.
    custom_edges : array-like, optional
        Explicit bucket edges when *method* is ``CUSTOM``.

    Returns
    -------
    PSIResult
    """
    ref = _to_array(reference)
    act = _to_array(actual)

    edges = _compute_edges(
        ref,
        act,
        n_buckets,
        method,
        np.asarray(custom_edges, dtype=np.float64) if custom_edges is not None else None,
    )

    ref_prop = _bucket_proportions(ref, edges)
    act_prop = _bucket_proportions(act, edges)

    bucket_psi = (act_prop - ref_prop) * np.log(act_prop / ref_prop)
    total_psi = float(np.sum(bucket_psi))

    return PSIResult(
        psi=total_psi,
        severity=_classify_psi(total_psi),
        bucket_psi=bucket_psi,
        bucket_edges=edges,
        reference_proportions=ref_prop,
        actual_proportions=act_prop,
    )


def compute_psi_multidimensional(
    reference: ArrayLike,
    actual: ArrayLike,
    n_buckets: int = 10,
    method: BucketMethod = BucketMethod.QUANTILE,
) -> List[PSIResult]:
    """Compute PSI independently for each feature (column).

    Parameters
    ----------
    reference : array-like of shape (n_samples, n_features)
    actual : array-like of shape (m_samples, n_features)
    n_buckets, method : same as :func:`compute_psi`.

    Returns
    -------
    list of PSIResult, one per feature column.
    """
    ref = np.asarray(reference, dtype=np.float64)
    act = np.asarray(actual, dtype=np.float64)

    if ref.ndim == 1:
        ref = ref.reshape(-1, 1)
    if act.ndim == 1:
        act = act.reshape(-1, 1)

    if ref.shape[1] != act.shape[1]:
        raise ValueError(
            f"Feature count mismatch: reference has {ref.shape[1]}, "
            f"actual has {act.shape[1]}."
        )

    results: List[PSIResult] = []
    for col_idx in range(ref.shape[1]):
        results.append(
            compute_psi(ref[:, col_idx], act[:, col_idx], n_buckets=n_buckets, method=method)
        )
    return results
