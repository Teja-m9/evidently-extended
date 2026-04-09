"""Hallucination detection scorer for LLM outputs.

Provides three complementary scoring strategies:
1. **Embedding similarity** -- cosine distance between source and generated text.
2. **Entity extraction** -- verifies that named entities in the generated text
   appear in the source context.
3. **Factual consistency** -- sentence-level entailment proxy via embedding
   alignment between source sentences and generated claims.

All scorers are designed to work *without* an external model API call (they
operate on pre-computed embeddings or lightweight heuristics), so they can
run at high throughput in a monitoring pipeline.
"""

from __future__ import annotations

import logging
import re
from dataclasses import dataclass, field
from enum import Enum
from typing import Dict, List, Optional, Sequence, Set, Tuple

import numpy as np
from numpy.typing import ArrayLike

logger = logging.getLogger(__name__)

__all__ = [
    "HallucinationScore",
    "HallucinationSeverity",
    "EntityVerificationResult",
    "FactualConsistencyResult",
    "HallucinationScorer",
]


# ---------------------------------------------------------------------------
# Enums & data classes
# ---------------------------------------------------------------------------


class HallucinationSeverity(Enum):
    """Risk level for hallucination."""

    LOW = "low"
    MODERATE = "moderate"
    HIGH = "high"
    CRITICAL = "critical"


@dataclass(frozen=True)
class EntityVerificationResult:
    """Result of entity-level verification."""

    source_entities: List[str]
    generated_entities: List[str]
    verified_entities: List[str]
    unverified_entities: List[str]
    entity_precision: float  # fraction of generated entities found in source

    def to_dict(self) -> dict:
        return {
            "source_entities": self.source_entities,
            "generated_entities": self.generated_entities,
            "verified_entities": self.verified_entities,
            "unverified_entities": self.unverified_entities,
            "entity_precision": self.entity_precision,
        }


@dataclass(frozen=True)
class FactualConsistencyResult:
    """Result of sentence-level factual consistency check."""

    claim_scores: List[float]  # per-sentence alignment score
    mean_score: float
    min_score: float
    unsupported_claims: List[str]  # sentences below threshold

    def to_dict(self) -> dict:
        return {
            "claim_scores": self.claim_scores,
            "mean_score": self.mean_score,
            "min_score": self.min_score,
            "unsupported_claims": self.unsupported_claims,
        }


@dataclass(frozen=True)
class HallucinationScore:
    """Aggregated hallucination score for a single LLM output."""

    overall_score: float  # 0 = no hallucination, 1 = full hallucination
    severity: HallucinationSeverity
    embedding_similarity: float  # cosine similarity (higher = more faithful)
    entity_verification: EntityVerificationResult
    factual_consistency: FactualConsistencyResult

    def to_dict(self) -> dict:
        return {
            "overall_score": self.overall_score,
            "severity": self.severity.value,
            "embedding_similarity": self.embedding_similarity,
            "entity_verification": self.entity_verification.to_dict(),
            "factual_consistency": self.factual_consistency.to_dict(),
        }


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

# Simple regex-based entity extraction (proper nouns, capitalised phrases,
# numbers, dates).  In production this would be replaced by a spaCy NER
# model, but this keeps the dependency footprint small.

_ENTITY_PATTERN = re.compile(
    r"""
    (?:                         # named-entity-like patterns
        [A-Z][a-z]+(?:\s[A-Z][a-z]+)+  # multi-word proper nouns
        | [A-Z][a-z]{2,}        # single proper noun (>= 3 chars)
    )
    | \d{4}[-/]\d{2}[-/]\d{2}  # dates YYYY-MM-DD
    | \$[\d,.]+                 # currency
    | \d+(?:\.\d+)?%            # percentages
    | \d{2,}(?:,\d{3})*(?:\.\d+)?  # large numbers
    """,
    re.VERBOSE,
)


def _extract_entities(text: str) -> List[str]:
    """Extract entity-like tokens from *text*."""
    matches = _ENTITY_PATTERN.findall(text)
    # Deduplicate while preserving order
    seen: Set[str] = set()
    unique: List[str] = []
    for m in matches:
        m_lower = m.strip().lower()
        if m_lower and m_lower not in seen:
            seen.add(m_lower)
            unique.append(m.strip())
    return unique


def _split_sentences(text: str) -> List[str]:
    """Naively split text into sentences."""
    parts = re.split(r"(?<=[.!?])\s+", text.strip())
    return [p.strip() for p in parts if len(p.strip()) > 5]


def _cosine_similarity(a: np.ndarray, b: np.ndarray) -> float:
    """Cosine similarity between two vectors."""
    a = a.ravel().astype(np.float64)
    b = b.ravel().astype(np.float64)
    dot = np.dot(a, b)
    norm = np.linalg.norm(a) * np.linalg.norm(b)
    if norm == 0:
        return 0.0
    return float(np.clip(dot / norm, -1.0, 1.0))


def _cosine_similarity_matrix(A: np.ndarray, B: np.ndarray) -> np.ndarray:
    """Row-wise cosine similarity matrix between rows of A and B."""
    A = A.astype(np.float64)
    B = B.astype(np.float64)
    A_norm = np.linalg.norm(A, axis=1, keepdims=True)
    B_norm = np.linalg.norm(B, axis=1, keepdims=True)
    A_norm = np.where(A_norm == 0, 1.0, A_norm)
    B_norm = np.where(B_norm == 0, 1.0, B_norm)
    return (A / A_norm) @ (B / B_norm).T


def _classify_severity(score: float) -> HallucinationSeverity:
    """Map an overall hallucination score [0, 1] to a severity level."""
    if score < 0.15:
        return HallucinationSeverity.LOW
    if score < 0.40:
        return HallucinationSeverity.MODERATE
    if score < 0.70:
        return HallucinationSeverity.HIGH
    return HallucinationSeverity.CRITICAL


# ---------------------------------------------------------------------------
# Scorer
# ---------------------------------------------------------------------------


class HallucinationScorer:
    """Stateless scorer that evaluates potential hallucinations.

    The scorer operates on *embeddings* rather than raw text for the
    similarity and consistency checks, allowing callers to bring their own
    embedding model (e.g. sentence-transformers, OpenAI embeddings, etc.).

    Parameters
    ----------
    entity_weight : float
        Weight of entity verification in the overall score.
    consistency_weight : float
        Weight of factual consistency in the overall score.
    similarity_weight : float
        Weight of embedding similarity in the overall score.
    consistency_threshold : float
        Minimum cosine similarity for a claim to be considered supported.
    """

    def __init__(
        self,
        entity_weight: float = 0.30,
        consistency_weight: float = 0.45,
        similarity_weight: float = 0.25,
        consistency_threshold: float = 0.70,
    ) -> None:
        total = entity_weight + consistency_weight + similarity_weight
        self.entity_weight = entity_weight / total
        self.consistency_weight = consistency_weight / total
        self.similarity_weight = similarity_weight / total
        self.consistency_threshold = consistency_threshold

    # -- entity verification -----------------------------------------------

    def verify_entities(
        self,
        source_text: str,
        generated_text: str,
    ) -> EntityVerificationResult:
        """Check that entities in *generated_text* appear in *source_text*."""
        source_entities = _extract_entities(source_text)
        gen_entities = _extract_entities(generated_text)

        source_lower = {e.lower() for e in source_entities}
        # Also accept sub-string containment (e.g., "New York" in source
        # verifies "New York City" in generated)
        source_text_lower = source_text.lower()

        verified: List[str] = []
        unverified: List[str] = []

        for ent in gen_entities:
            ent_lower = ent.lower()
            if ent_lower in source_lower or ent_lower in source_text_lower:
                verified.append(ent)
            else:
                unverified.append(ent)

        precision = len(verified) / len(gen_entities) if gen_entities else 1.0

        return EntityVerificationResult(
            source_entities=source_entities,
            generated_entities=gen_entities,
            verified_entities=verified,
            unverified_entities=unverified,
            entity_precision=precision,
        )

    # -- factual consistency via embeddings --------------------------------

    def check_factual_consistency(
        self,
        source_sentence_embeddings: ArrayLike,
        generated_sentence_embeddings: ArrayLike,
        generated_sentences: List[str],
    ) -> FactualConsistencyResult:
        """Sentence-level entailment proxy using embedding alignment.

        For each generated sentence, the maximum cosine similarity against
        *any* source sentence is treated as the support score.

        Parameters
        ----------
        source_sentence_embeddings : array-like (n_src, dim)
            Embeddings of source/context sentences.
        generated_sentence_embeddings : array-like (n_gen, dim)
            Embeddings of generated sentences.
        generated_sentences : list of str
            The raw text of generated sentences (aligned with embeddings).
        """
        src_emb = np.asarray(source_sentence_embeddings, dtype=np.float64)
        gen_emb = np.asarray(generated_sentence_embeddings, dtype=np.float64)

        if src_emb.ndim == 1:
            src_emb = src_emb.reshape(1, -1)
        if gen_emb.ndim == 1:
            gen_emb = gen_emb.reshape(1, -1)

        if src_emb.shape[0] == 0 or gen_emb.shape[0] == 0:
            return FactualConsistencyResult(
                claim_scores=[],
                mean_score=1.0,
                min_score=1.0,
                unsupported_claims=[],
            )

        sim_matrix = _cosine_similarity_matrix(gen_emb, src_emb)  # (n_gen, n_src)
        max_sims = np.max(sim_matrix, axis=1)  # best match per generated sentence

        claim_scores = max_sims.tolist()
        unsupported = [
            sent
            for sent, score in zip(generated_sentences, claim_scores)
            if score < self.consistency_threshold
        ]

        return FactualConsistencyResult(
            claim_scores=claim_scores,
            mean_score=float(np.mean(max_sims)),
            min_score=float(np.min(max_sims)),
            unsupported_claims=unsupported,
        )

    # -- full scoring pipeline ---------------------------------------------

    def score(
        self,
        source_text: str,
        generated_text: str,
        source_embedding: ArrayLike,
        generated_embedding: ArrayLike,
        source_sentence_embeddings: Optional[ArrayLike] = None,
        generated_sentence_embeddings: Optional[ArrayLike] = None,
    ) -> HallucinationScore:
        """Compute an overall hallucination score.

        Parameters
        ----------
        source_text : str
            The ground-truth / source context text.
        generated_text : str
            The LLM-generated text to evaluate.
        source_embedding : array-like (dim,)
            Document-level embedding of the source text.
        generated_embedding : array-like (dim,)
            Document-level embedding of the generated text.
        source_sentence_embeddings : array-like (n_src, dim), optional
            Per-sentence embeddings for the source.  If *None*, sentence-level
            consistency is estimated from document embeddings.
        generated_sentence_embeddings : array-like (n_gen, dim), optional
            Per-sentence embeddings for the generated text.
        """
        # 1. Embedding similarity (higher = more faithful)
        src_emb = np.asarray(source_embedding, dtype=np.float64)
        gen_emb = np.asarray(generated_embedding, dtype=np.float64)
        emb_sim = _cosine_similarity(src_emb, gen_emb)

        # 2. Entity verification
        entity_result = self.verify_entities(source_text, generated_text)

        # 3. Factual consistency
        gen_sentences = _split_sentences(generated_text)
        if source_sentence_embeddings is not None and generated_sentence_embeddings is not None:
            consistency_result = self.check_factual_consistency(
                source_sentence_embeddings,
                generated_sentence_embeddings,
                gen_sentences,
            )
        else:
            # Fallback: use document embedding as a single "sentence"
            consistency_result = self.check_factual_consistency(
                src_emb.reshape(1, -1),
                gen_emb.reshape(1, -1),
                gen_sentences[:1] if gen_sentences else [],
            )

        # 4. Aggregate into [0, 1] hallucination score
        #    Each sub-score is converted so that higher = MORE hallucination.
        sim_risk = 1.0 - max(emb_sim, 0.0)  # low similarity -> high risk
        entity_risk = 1.0 - entity_result.entity_precision
        consistency_risk = 1.0 - consistency_result.mean_score

        overall = (
            self.similarity_weight * sim_risk
            + self.entity_weight * entity_risk
            + self.consistency_weight * consistency_risk
        )
        overall = float(np.clip(overall, 0.0, 1.0))

        return HallucinationScore(
            overall_score=overall,
            severity=_classify_severity(overall),
            embedding_similarity=emb_sim,
            entity_verification=entity_result,
            factual_consistency=consistency_result,
        )

    def score_batch(
        self,
        source_texts: Sequence[str],
        generated_texts: Sequence[str],
        source_embeddings: ArrayLike,
        generated_embeddings: ArrayLike,
    ) -> List[HallucinationScore]:
        """Score a batch of (source, generated) pairs.

        Embeddings should be 2-D arrays with shape ``(batch, dim)``.
        """
        src_embs = np.asarray(source_embeddings, dtype=np.float64)
        gen_embs = np.asarray(generated_embeddings, dtype=np.float64)

        if src_embs.ndim == 1:
            src_embs = src_embs.reshape(1, -1)
        if gen_embs.ndim == 1:
            gen_embs = gen_embs.reshape(1, -1)

        n = len(source_texts)
        if len(generated_texts) != n or src_embs.shape[0] != n or gen_embs.shape[0] != n:
            raise ValueError("All inputs must have the same batch size.")

        return [
            self.score(
                source_text=source_texts[i],
                generated_text=generated_texts[i],
                source_embedding=src_embs[i],
                generated_embedding=gen_embs[i],
            )
            for i in range(n)
        ]
