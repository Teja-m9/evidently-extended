"""LLM monitoring routes: evaluate responses, hallucination checks, RAG eval, prompt drift."""

from __future__ import annotations

import uuid
from difflib import SequenceMatcher
from typing import Any, Dict, List, Optional

import numpy as np
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api.middleware.auth import get_current_user
from backend.models.database import LLMEvaluation, Project, User, get_db
from backend.models.schemas import (
    HallucinationCheckRequest,
    LLMEvalListResponse,
    LLMEvalRequest,
    LLMEvalResponse,
    PromptDriftRequest,
    PromptDriftResponse,
    RAGEvalRequest,
)

router = APIRouter(prefix="/llm", tags=["LLM Monitoring"])


# ── Evaluation Helpers ───────────────────────────────────────────────────

def _text_similarity(a: str, b: str) -> float:
    """Simple sequence-matcher based text similarity [0..1]."""
    return SequenceMatcher(None, a.lower(), b.lower()).ratio()


def _token_overlap(text: str, context: str) -> float:
    """Fraction of response tokens present in the context."""
    if not context:
        return 0.0
    resp_tokens = set(text.lower().split())
    ctx_tokens = set(context.lower().split())
    if not resp_tokens:
        return 0.0
    return len(resp_tokens & ctx_tokens) / len(resp_tokens)


def _evaluate_hallucination(prompt: str, response: str, context: Optional[str]) -> Dict[str, Any]:
    """Heuristic hallucination scorer.

    Returns a score in [0, 1] where 0 = no hallucination, 1 = full hallucination.
    """
    if context:
        overlap = _token_overlap(response, context)
        hallucination_score = 1.0 - overlap
    else:
        # Without context, fall back to response length heuristic
        # (long unsupported answers are more suspicious)
        word_count = len(response.split())
        hallucination_score = min(1.0, word_count / 500.0) * 0.5

    passed = hallucination_score < 0.5
    return {
        "score": round(hallucination_score, 4),
        "passed": passed,
        "details": {
            "method": "token_overlap",
            "context_provided": context is not None,
        },
    }


def _evaluate_rag(
    query: str,
    response: str,
    retrieved_contexts: List[str],
    ground_truth: Optional[str],
) -> Dict[str, Any]:
    """RAG evaluation: faithfulness + relevance + optional answer correctness."""
    combined_context = " ".join(retrieved_contexts)

    # Faithfulness: how much of the response is grounded in retrieved contexts
    faithfulness = _token_overlap(response, combined_context)

    # Context relevance: similarity between query and combined context
    context_relevance = _text_similarity(query, combined_context)

    # Answer correctness (if ground truth is available)
    correctness: Optional[float] = None
    if ground_truth:
        correctness = _text_similarity(response, ground_truth)

    scores = {
        "faithfulness": round(faithfulness, 4),
        "context_relevance": round(context_relevance, 4),
    }
    if correctness is not None:
        scores["answer_correctness"] = round(correctness, 4)

    aggregate = np.mean(list(scores.values()))
    passed = float(aggregate) >= 0.4

    return {
        "score": round(float(aggregate), 4),
        "passed": passed,
        "details": {
            "method": "rag_triad",
            "component_scores": scores,
            "num_contexts": len(retrieved_contexts),
        },
    }


def _evaluate_response_quality(response: str) -> Dict[str, Any]:
    """Basic heuristic quality metrics for LLM output."""
    words = response.split()
    word_count = len(words)
    unique_ratio = len(set(w.lower() for w in words)) / max(word_count, 1)
    avg_word_len = np.mean([len(w) for w in words]) if words else 0.0

    # Simple composite
    length_score = min(1.0, word_count / 100.0)
    diversity_score = unique_ratio
    score = round((length_score + diversity_score) / 2, 4)
    passed = score >= 0.35

    return {
        "score": score,
        "passed": passed,
        "details": {
            "method": "heuristic_quality",
            "word_count": word_count,
            "unique_word_ratio": round(unique_ratio, 4),
            "avg_word_length": round(float(avg_word_len), 2),
        },
    }


def _evaluate_prompt_drift(
    reference_prompts: List[str], current_prompts: List[str]
) -> Dict[str, Any]:
    """Measure semantic drift between two sets of prompts using pairwise similarity."""
    if not reference_prompts or not current_prompts:
        return {"drift_score": 0.0, "is_drifted": False, "details": {"error": "empty input"}}

    similarities = []
    for cur in current_prompts:
        best = max(_text_similarity(cur, ref) for ref in reference_prompts)
        similarities.append(best)

    avg_similarity = float(np.mean(similarities))
    drift_score = round(1.0 - avg_similarity, 4)
    is_drifted = drift_score > 0.3

    return {
        "drift_score": drift_score,
        "is_drifted": is_drifted,
        "details": {
            "method": "pairwise_sequence_similarity",
            "avg_best_similarity": round(avg_similarity, 4),
            "n_reference": len(reference_prompts),
            "n_current": len(current_prompts),
            "per_prompt_similarity": [round(s, 4) for s in similarities],
        },
    }


# ── Routes ───────────────────────────────────────────────────────────────

async def _verify_project(db: AsyncSession, project_id: uuid.UUID, owner_id: uuid.UUID) -> None:
    result = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == owner_id)
    )
    if result.scalar_one_or_none() is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")


@router.post(
    "/evaluate",
    response_model=LLMEvalResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Run a generic LLM evaluation",
)
async def evaluate_llm(
    body: LLMEvalRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> LLMEvaluation:
    await _verify_project(db, body.project_id, current_user.id)

    if body.eval_type == "hallucination":
        result = _evaluate_hallucination(body.prompt or "", body.response, body.context)
    elif body.eval_type == "response_quality":
        result = _evaluate_response_quality(body.response)
    elif body.eval_type == "rag_eval":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Use /llm/rag-eval endpoint for RAG evaluations",
        )
    elif body.eval_type == "prompt_drift":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Use /llm/prompt-drift endpoint for prompt drift analysis",
        )
    else:
        result = _evaluate_response_quality(body.response)

    evaluation = LLMEvaluation(
        project_id=body.project_id,
        eval_type=body.eval_type,
        prompt=body.prompt,
        response=body.response,
        context=body.context,
        ground_truth=body.ground_truth,
        score=result["score"],
        passed=result["passed"],
        details=result["details"],
    )
    db.add(evaluation)
    await db.flush()
    await db.refresh(evaluation)
    return evaluation


@router.post(
    "/hallucination-check",
    response_model=LLMEvalResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Dedicated hallucination check endpoint",
)
async def hallucination_check(
    body: HallucinationCheckRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> LLMEvaluation:
    await _verify_project(db, body.project_id, current_user.id)

    result = _evaluate_hallucination(body.prompt, body.response, body.context)

    evaluation = LLMEvaluation(
        project_id=body.project_id,
        eval_type="hallucination",
        prompt=body.prompt,
        response=body.response,
        context=body.context,
        score=result["score"],
        passed=result["passed"],
        details=result["details"],
    )
    db.add(evaluation)
    await db.flush()
    await db.refresh(evaluation)
    return evaluation


@router.post(
    "/rag-eval",
    response_model=LLMEvalResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Evaluate a RAG pipeline response",
)
async def rag_eval(
    body: RAGEvalRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> LLMEvaluation:
    await _verify_project(db, body.project_id, current_user.id)

    result = _evaluate_rag(
        query=body.query,
        response=body.response,
        retrieved_contexts=body.retrieved_contexts,
        ground_truth=body.ground_truth,
    )

    evaluation = LLMEvaluation(
        project_id=body.project_id,
        eval_type="rag_eval",
        prompt=body.query,
        response=body.response,
        context="; ".join(body.retrieved_contexts),
        ground_truth=body.ground_truth,
        score=result["score"],
        passed=result["passed"],
        details=result["details"],
    )
    db.add(evaluation)
    await db.flush()
    await db.refresh(evaluation)
    return evaluation


@router.post(
    "/prompt-drift",
    response_model=PromptDriftResponse,
    summary="Detect drift between reference and current prompt sets",
)
async def prompt_drift(
    body: PromptDriftRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PromptDriftResponse:
    await _verify_project(db, body.project_id, current_user.id)

    result = _evaluate_prompt_drift(body.reference_prompts, body.current_prompts)
    return PromptDriftResponse(
        drift_score=result["drift_score"],
        is_drifted=result["is_drifted"],
        details=result["details"],
    )


@router.get(
    "/evaluations",
    response_model=LLMEvalListResponse,
    summary="List LLM evaluations for a project",
)
async def list_evaluations(
    project_id: uuid.UUID = Query(...),
    eval_type: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> LLMEvalListResponse:
    await _verify_project(db, project_id, current_user.id)

    base_q = select(LLMEvaluation).where(LLMEvaluation.project_id == project_id)
    if eval_type:
        base_q = base_q.where(LLMEvaluation.eval_type == eval_type)

    total_result = await db.execute(
        select(func.count()).select_from(base_q.subquery())
    )
    total = total_result.scalar_one()

    rows = await db.execute(
        base_q.order_by(LLMEvaluation.created_at.desc()).offset(skip).limit(limit)
    )
    items = list(rows.scalars().all())

    return LLMEvalListResponse(items=items, total=total)
