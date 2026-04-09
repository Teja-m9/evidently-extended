"""RAG (Retrieval-Augmented Generation) evaluation metrics.

Provides three core metrics for evaluating RAG pipelines:

1. **Context Relevance** -- measures how relevant the retrieved context
   chunks are to the original query.
2. **Answer Faithfulness** -- measures whether the generated answer is
   grounded in the retrieved context (inverse of hallucination).
3. **Answer Relevance** -- measures whether the generated answer actually
   addresses the original query.

All metrics operate on pre-computed embeddings to keep inference cost low
and enable high-throughput monitoring.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from enum import Enum
from typing import Dict, List, Optional, Sequence

import numpy as np
from numpy.typing import ArrayLike

logger = logging.getLogger(__name__)

__all__ = [
    "RAGEvalResult",
    "ContextRelevanceResult",
    "AnswerFaithfulnessResult",
    "AnswerRelevanceResult",
    "QualityLevel",
    "RAGEvaluator",
]


# ---------------------------------------------------------------------------
# Enums & data classes
# ---------------------------------------------------------------------------


class QualityLevel(Enum):
    """Qualitative quality rating for a metric."""

    EXCELLENT = "excellent"
    GOOD = "good"
    FAIR = "fair"
    POOR = "poor"


@dataclass(frozen=True)
class ContextRelevanceResult:
    """How relevant the retrieved chunks are to the query."""

    per_chunk_scores: List[float]  # cosine similarity per chunk
    mean_score: float
    max_score: float
    min_score: float
    coverage: float  # fraction of chunks above threshold
    quality: QualityLevel

    def to_dict(self) -> dict:
        return {
            "per_chunk_scores": self.per_chunk_scores,
            "mean_score": self.mean_score,
            "max_score": self.max_score,
            "min_score": self.min_score,
            "coverage": self.coverage,
            "quality": self.quality.value,
        }


@dataclass(frozen=True)
class AnswerFaithfulnessResult:
    """Whether the answer is grounded in the context."""

    per_sentence_scores: List[float]
    mean_score: float
    min_score: float
    grounded_ratio: float  # fraction of answer sentences supported by context
    ungrounded_sentences: List[str]
    quality: QualityLevel

    def to_dict(self) -> dict:
        return {
            "per_sentence_scores": self.per_sentence_scores,
            "mean_score": self.mean_score,
            "min_score": self.min_score,
            "grounded_ratio": self.grounded_ratio,
            "ungrounded_sentences": self.ungrounded_sentences,
            "quality": self.quality.value,
        }


@dataclass(frozen=True)
class AnswerRelevanceResult:
    """Whether the answer addresses the query."""

    score: float  # cosine similarity between query and answer embeddings
    quality: QualityLevel

    def to_dict(self) -> dict:
        return {
            "score": self.score,
            "quality": self.quality.value,
        }


@dataclass(frozen=True)
class RAGEvalResult:
    """Combined evaluation result for a single RAG interaction."""

    context_relevance: ContextRelevanceResult
    answer_faithfulness: AnswerFaithfulnessResult
    answer_relevance: AnswerRelevanceResult
    overall_score: float
    overall_quality: QualityLevel

    def to_dict(self) -> dict:
        return {
            "context_relevance": self.context_relevance.to_dict(),
            "answer_faithfulness": self.answer_faithfulness.to_dict(),
            "answer_relevance": self.answer_relevance.to_dict(),
            "overall_score": self.overall_score,
            "overall_quality": self.overall_quality.value,
        }


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _cosine_similarity(a: np.ndarray, b: np.ndarray) -> float:
    a = a.ravel().astype(np.float64)
    b = b.ravel().astype(np.float64)
    dot = np.dot(a, b)
    norm = np.linalg.norm(a) * np.linalg.norm(b)
    if norm == 0:
        return 0.0
    return float(np.clip(dot / norm, -1.0, 1.0))


def _cosine_similarity_matrix(A: np.ndarray, B: np.ndarray) -> np.ndarray:
    """Row-wise cosine similarity matrix (A rows vs B rows)."""
    A = A.astype(np.float64)
    B = B.astype(np.float64)
    A_norm = np.linalg.norm(A, axis=1, keepdims=True)
    B_norm = np.linalg.norm(B, axis=1, keepdims=True)
    A_norm = np.where(A_norm == 0, 1.0, A_norm)
    B_norm = np.where(B_norm == 0, 1.0, B_norm)
    return (A / A_norm) @ (B / B_norm).T


def _split_sentences(text: str) -> List[str]:
    import re

    parts = re.split(r"(?<=[.!?])\s+", text.strip())
    return [p.strip() for p in parts if len(p.strip()) > 5]


def _classify_quality(score: float) -> QualityLevel:
    if score >= 0.85:
        return QualityLevel.EXCELLENT
    if score >= 0.70:
        return QualityLevel.GOOD
    if score >= 0.50:
        return QualityLevel.FAIR
    return QualityLevel.POOR


# ---------------------------------------------------------------------------
# Evaluator
# ---------------------------------------------------------------------------


class RAGEvaluator:
    """Evaluate RAG pipeline outputs.

    Parameters
    ----------
    relevance_threshold : float
        Minimum cosine similarity for a context chunk to be considered
        relevant or for an answer sentence to be considered grounded.
    context_weight : float
        Weight of context relevance in the overall score.
    faithfulness_weight : float
        Weight of answer faithfulness in the overall score.
    answer_relevance_weight : float
        Weight of answer relevance in the overall score.
    """

    def __init__(
        self,
        relevance_threshold: float = 0.65,
        context_weight: float = 0.30,
        faithfulness_weight: float = 0.40,
        answer_relevance_weight: float = 0.30,
    ) -> None:
        self.relevance_threshold = relevance_threshold
        total = context_weight + faithfulness_weight + answer_relevance_weight
        self.context_weight = context_weight / total
        self.faithfulness_weight = faithfulness_weight / total
        self.answer_relevance_weight = answer_relevance_weight / total

    # -- context relevance -------------------------------------------------

    def evaluate_context_relevance(
        self,
        query_embedding: ArrayLike,
        context_chunk_embeddings: ArrayLike,
    ) -> ContextRelevanceResult:
        """Score how relevant each retrieved context chunk is to the query.

        Parameters
        ----------
        query_embedding : array-like (dim,)
        context_chunk_embeddings : array-like (n_chunks, dim)
        """
        q_emb = np.asarray(query_embedding, dtype=np.float64).ravel()
        c_embs = np.asarray(context_chunk_embeddings, dtype=np.float64)
        if c_embs.ndim == 1:
            c_embs = c_embs.reshape(1, -1)

        scores = [_cosine_similarity(q_emb, c_embs[i]) for i in range(c_embs.shape[0])]
        mean_score = float(np.mean(scores)) if scores else 0.0
        max_score = float(np.max(scores)) if scores else 0.0
        min_score = float(np.min(scores)) if scores else 0.0
        coverage = (
            sum(1 for s in scores if s >= self.relevance_threshold) / len(scores)
            if scores
            else 0.0
        )

        return ContextRelevanceResult(
            per_chunk_scores=scores,
            mean_score=mean_score,
            max_score=max_score,
            min_score=min_score,
            coverage=coverage,
            quality=_classify_quality(mean_score),
        )

    # -- answer faithfulness -----------------------------------------------

    def evaluate_answer_faithfulness(
        self,
        answer_sentence_embeddings: ArrayLike,
        context_chunk_embeddings: ArrayLike,
        answer_sentences: Optional[List[str]] = None,
    ) -> AnswerFaithfulnessResult:
        """Check if each answer sentence is supported by the context.

        For each answer sentence, the maximum cosine similarity against any
        context chunk is used as the grounding score.

        Parameters
        ----------
        answer_sentence_embeddings : array-like (n_sentences, dim)
        context_chunk_embeddings : array-like (n_chunks, dim)
        answer_sentences : list of str, optional
            Raw text of answer sentences (for reporting ungrounded ones).
        """
        a_embs = np.asarray(answer_sentence_embeddings, dtype=np.float64)
        c_embs = np.asarray(context_chunk_embeddings, dtype=np.float64)
        if a_embs.ndim == 1:
            a_embs = a_embs.reshape(1, -1)
        if c_embs.ndim == 1:
            c_embs = c_embs.reshape(1, -1)

        if a_embs.shape[0] == 0:
            return AnswerFaithfulnessResult(
                per_sentence_scores=[],
                mean_score=1.0,
                min_score=1.0,
                grounded_ratio=1.0,
                ungrounded_sentences=[],
                quality=QualityLevel.EXCELLENT,
            )

        sim_matrix = _cosine_similarity_matrix(a_embs, c_embs)
        per_sentence = np.max(sim_matrix, axis=1).tolist()

        grounded_count = sum(1 for s in per_sentence if s >= self.relevance_threshold)
        grounded_ratio = grounded_count / len(per_sentence)

        ungrounded: List[str] = []
        if answer_sentences:
            for sent, score in zip(answer_sentences, per_sentence):
                if score < self.relevance_threshold:
                    ungrounded.append(sent)

        mean_score = float(np.mean(per_sentence))
        min_score = float(np.min(per_sentence))

        return AnswerFaithfulnessResult(
            per_sentence_scores=per_sentence,
            mean_score=mean_score,
            min_score=min_score,
            grounded_ratio=grounded_ratio,
            ungrounded_sentences=ungrounded,
            quality=_classify_quality(mean_score),
        )

    # -- answer relevance --------------------------------------------------

    def evaluate_answer_relevance(
        self,
        query_embedding: ArrayLike,
        answer_embedding: ArrayLike,
    ) -> AnswerRelevanceResult:
        """Score how well the answer addresses the query.

        Parameters
        ----------
        query_embedding : array-like (dim,)
        answer_embedding : array-like (dim,)
        """
        q = np.asarray(query_embedding, dtype=np.float64).ravel()
        a = np.asarray(answer_embedding, dtype=np.float64).ravel()
        score = _cosine_similarity(q, a)
        return AnswerRelevanceResult(score=score, quality=_classify_quality(score))

    # -- full evaluation ---------------------------------------------------

    def evaluate(
        self,
        query_embedding: ArrayLike,
        answer_embedding: ArrayLike,
        context_chunk_embeddings: ArrayLike,
        answer_sentence_embeddings: Optional[ArrayLike] = None,
        answer_text: Optional[str] = None,
    ) -> RAGEvalResult:
        """Run all three evaluations and produce an aggregated result.

        Parameters
        ----------
        query_embedding : array-like (dim,)
        answer_embedding : array-like (dim,)
        context_chunk_embeddings : array-like (n_chunks, dim)
        answer_sentence_embeddings : array-like (n_sentences, dim), optional
            If *None*, the full answer embedding is used as a single sentence.
        answer_text : str, optional
            Raw answer text (used only for reporting ungrounded sentences).
        """
        ctx_rel = self.evaluate_context_relevance(query_embedding, context_chunk_embeddings)
        ans_rel = self.evaluate_answer_relevance(query_embedding, answer_embedding)

        # Faithfulness
        if answer_sentence_embeddings is not None:
            a_s_emb = np.asarray(answer_sentence_embeddings, dtype=np.float64)
            if a_s_emb.ndim == 1:
                a_s_emb = a_s_emb.reshape(1, -1)
        else:
            a_s_emb = np.asarray(answer_embedding, dtype=np.float64).reshape(1, -1)

        answer_sentences = _split_sentences(answer_text) if answer_text else None
        faithfulness = self.evaluate_answer_faithfulness(
            a_s_emb, context_chunk_embeddings, answer_sentences
        )

        overall = (
            self.context_weight * ctx_rel.mean_score
            + self.faithfulness_weight * faithfulness.mean_score
            + self.answer_relevance_weight * ans_rel.score
        )
        overall = float(np.clip(overall, 0.0, 1.0))

        return RAGEvalResult(
            context_relevance=ctx_rel,
            answer_faithfulness=faithfulness,
            answer_relevance=ans_rel,
            overall_score=overall,
            overall_quality=_classify_quality(overall),
        )

    def evaluate_batch(
        self,
        query_embeddings: ArrayLike,
        answer_embeddings: ArrayLike,
        context_chunk_embeddings_list: Sequence[ArrayLike],
        answer_sentence_embeddings_list: Optional[Sequence[ArrayLike]] = None,
        answer_texts: Optional[Sequence[str]] = None,
    ) -> List[RAGEvalResult]:
        """Evaluate a batch of RAG interactions.

        Parameters
        ----------
        query_embeddings : array-like (batch, dim)
        answer_embeddings : array-like (batch, dim)
        context_chunk_embeddings_list : sequence of array-like
            One set of chunk embeddings per interaction.
        answer_sentence_embeddings_list : sequence of array-like, optional
        answer_texts : sequence of str, optional
        """
        q_embs = np.asarray(query_embeddings, dtype=np.float64)
        a_embs = np.asarray(answer_embeddings, dtype=np.float64)
        if q_embs.ndim == 1:
            q_embs = q_embs.reshape(1, -1)
        if a_embs.ndim == 1:
            a_embs = a_embs.reshape(1, -1)

        n = q_embs.shape[0]
        results: List[RAGEvalResult] = []
        for i in range(n):
            a_s_emb = (
                answer_sentence_embeddings_list[i]
                if answer_sentence_embeddings_list is not None
                else None
            )
            a_text = answer_texts[i] if answer_texts is not None else None
            results.append(
                self.evaluate(
                    query_embedding=q_embs[i],
                    answer_embedding=a_embs[i],
                    context_chunk_embeddings=context_chunk_embeddings_list[i],
                    answer_sentence_embeddings=a_s_emb,
                    answer_text=a_text,
                )
            )
        return results
