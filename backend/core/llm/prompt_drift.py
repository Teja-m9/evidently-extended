"""Prompt drift detection over time.

Monitors changes in prompt distributions by tracking:
1. **Embedding distance** -- drift in the semantic content of prompts using
   cosine distance over a sliding window.
2. **Token distribution** -- shift in token-level frequency distributions
   measured via Jensen-Shannon divergence and chi-squared tests.

Designed for continuous monitoring pipelines where prompts are collected
in time-ordered batches.
"""

from __future__ import annotations

import logging
import math
from collections import Counter
from dataclasses import dataclass, field
from enum import Enum
from typing import Dict, List, Optional, Sequence, Tuple

import numpy as np
from numpy.typing import ArrayLike

logger = logging.getLogger(__name__)

__all__ = [
    "PromptDriftResult",
    "EmbeddingDriftResult",
    "TokenDriftResult",
    "DriftLevel",
    "PromptDriftDetector",
]


# ---------------------------------------------------------------------------
# Enums & data classes
# ---------------------------------------------------------------------------


class DriftLevel(Enum):
    """Qualitative drift severity."""

    NONE = "none"
    LOW = "low"
    MODERATE = "moderate"
    HIGH = "high"


@dataclass(frozen=True)
class EmbeddingDriftResult:
    """Drift measured via embedding cosine distance."""

    mean_cosine_distance: float
    max_cosine_distance: float
    centroid_shift: float  # distance between reference and current centroids
    drift_level: DriftLevel

    def to_dict(self) -> dict:
        return {
            "mean_cosine_distance": self.mean_cosine_distance,
            "max_cosine_distance": self.max_cosine_distance,
            "centroid_shift": self.centroid_shift,
            "drift_level": self.drift_level.value,
        }


@dataclass(frozen=True)
class TokenDriftResult:
    """Drift measured via token frequency distributions."""

    jensen_shannon_divergence: float
    chi_squared_statistic: float
    chi_squared_p_value: float
    top_new_tokens: List[Tuple[str, float]]  # tokens appearing more in current
    top_lost_tokens: List[Tuple[str, float]]  # tokens appearing less in current
    drift_level: DriftLevel

    def to_dict(self) -> dict:
        return {
            "jensen_shannon_divergence": self.jensen_shannon_divergence,
            "chi_squared_statistic": self.chi_squared_statistic,
            "chi_squared_p_value": self.chi_squared_p_value,
            "top_new_tokens": self.top_new_tokens,
            "top_lost_tokens": self.top_lost_tokens,
            "drift_level": self.drift_level.value,
        }


@dataclass(frozen=True)
class PromptDriftResult:
    """Combined drift result."""

    embedding_drift: Optional[EmbeddingDriftResult]
    token_drift: Optional[TokenDriftResult]
    overall_drift_level: DriftLevel
    timestamp_range: Optional[Tuple[float, float]]  # (start, end) if available

    def to_dict(self) -> dict:
        return {
            "embedding_drift": self.embedding_drift.to_dict() if self.embedding_drift else None,
            "token_drift": self.token_drift.to_dict() if self.token_drift else None,
            "overall_drift_level": self.overall_drift_level.value,
        }


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

_EPSILON = 1e-10


def _cosine_distance(a: np.ndarray, b: np.ndarray) -> float:
    """1 - cosine_similarity."""
    dot = np.dot(a, b)
    norm = np.linalg.norm(a) * np.linalg.norm(b)
    if norm == 0:
        return 1.0
    sim = dot / norm
    return float(1.0 - np.clip(sim, -1.0, 1.0))


def _centroid(embeddings: np.ndarray) -> np.ndarray:
    return embeddings.mean(axis=0)


def _classify_embedding_drift(centroid_shift: float) -> DriftLevel:
    if centroid_shift < 0.05:
        return DriftLevel.NONE
    if centroid_shift < 0.15:
        return DriftLevel.LOW
    if centroid_shift < 0.30:
        return DriftLevel.MODERATE
    return DriftLevel.HIGH


def _classify_token_drift(jsd: float) -> DriftLevel:
    if jsd < 0.01:
        return DriftLevel.NONE
    if jsd < 0.05:
        return DriftLevel.LOW
    if jsd < 0.15:
        return DriftLevel.MODERATE
    return DriftLevel.HIGH


def _tokenize_simple(text: str) -> List[str]:
    """Whitespace + punctuation tokeniser (no external dependency)."""
    import re

    return [t.lower() for t in re.findall(r"\b\w+\b", text)]


def _build_freq_vector(
    counter: Counter, vocab: List[str]
) -> np.ndarray:
    """Build a normalised frequency vector aligned with *vocab*."""
    total = sum(counter.values()) or 1
    vec = np.array([counter.get(tok, 0) / total for tok in vocab], dtype=np.float64)
    return vec


def _jensen_shannon_divergence(p: np.ndarray, q: np.ndarray) -> float:
    """Compute JSD between two probability vectors."""
    p = p + _EPSILON
    q = q + _EPSILON
    p = p / p.sum()
    q = q / q.sum()
    m = 0.5 * (p + q)
    kl_pm = float(np.sum(p * np.log(p / m)))
    kl_qm = float(np.sum(q * np.log(q / m)))
    return 0.5 * (kl_pm + kl_qm)


def _chi_squared_test(
    observed_counts: np.ndarray, expected_counts: np.ndarray
) -> Tuple[float, float]:
    """Simple chi-squared goodness-of-fit returning (statistic, p-value)."""
    from scipy import stats as sp_stats

    # Combine low-count bins to satisfy chi-squared assumptions
    mask = expected_counts >= 5
    if mask.sum() < 2:
        # Not enough bins -- return no-signal
        return 0.0, 1.0
    obs = observed_counts[mask]
    exp = expected_counts[mask]
    stat, p_value = sp_stats.chisquare(obs, f_exp=exp)
    return float(stat), float(p_value)


# ---------------------------------------------------------------------------
# Detector
# ---------------------------------------------------------------------------


class PromptDriftDetector:
    """Detect drift in prompts over time.

    Typical usage::

        detector = PromptDriftDetector()
        detector.set_reference(ref_texts, ref_embeddings)
        result = detector.detect(current_texts, current_embeddings)

    Parameters
    ----------
    top_k_tokens : int
        Number of top gained/lost tokens to report.
    token_chi_alpha : float
        Significance level for the chi-squared test.
    """

    def __init__(self, top_k_tokens: int = 10, token_chi_alpha: float = 0.05) -> None:
        self.top_k_tokens = top_k_tokens
        self.token_chi_alpha = token_chi_alpha

        self._ref_embeddings: Optional[np.ndarray] = None
        self._ref_centroid: Optional[np.ndarray] = None
        self._ref_token_counter: Optional[Counter] = None
        self._ref_total_tokens: int = 0

    # -- reference management ----------------------------------------------

    def set_reference(
        self,
        texts: Sequence[str],
        embeddings: Optional[ArrayLike] = None,
    ) -> None:
        """Set the reference (baseline) prompt distribution.

        Parameters
        ----------
        texts : sequence of str
            The reference prompt texts.
        embeddings : array-like (n, dim), optional
            Pre-computed embeddings.  If *None*, only token-based drift
            detection is available.
        """
        if embeddings is not None:
            self._ref_embeddings = np.asarray(embeddings, dtype=np.float64)
            if self._ref_embeddings.ndim == 1:
                self._ref_embeddings = self._ref_embeddings.reshape(1, -1)
            self._ref_centroid = _centroid(self._ref_embeddings)

        counter: Counter = Counter()
        for t in texts:
            counter.update(_tokenize_simple(t))
        self._ref_token_counter = counter
        self._ref_total_tokens = sum(counter.values())

    # -- embedding drift ---------------------------------------------------

    def _compute_embedding_drift(
        self, current_embeddings: np.ndarray
    ) -> EmbeddingDriftResult:
        assert self._ref_centroid is not None
        assert self._ref_embeddings is not None

        cur_centroid = _centroid(current_embeddings)
        centroid_shift = _cosine_distance(self._ref_centroid, cur_centroid)

        # Per-prompt distances to reference centroid
        distances = np.array(
            [_cosine_distance(cur_centroid, emb) for emb in current_embeddings],
            dtype=np.float64,
        )
        # Also compare each current prompt to the reference centroid
        ref_distances = np.array(
            [_cosine_distance(self._ref_centroid, emb) for emb in current_embeddings],
            dtype=np.float64,
        )

        return EmbeddingDriftResult(
            mean_cosine_distance=float(np.mean(ref_distances)),
            max_cosine_distance=float(np.max(ref_distances)),
            centroid_shift=centroid_shift,
            drift_level=_classify_embedding_drift(centroid_shift),
        )

    # -- token drift -------------------------------------------------------

    def _compute_token_drift(self, current_texts: Sequence[str]) -> TokenDriftResult:
        assert self._ref_token_counter is not None

        cur_counter: Counter = Counter()
        for t in current_texts:
            cur_counter.update(_tokenize_simple(t))
        cur_total = sum(cur_counter.values()) or 1

        # Build shared vocabulary
        vocab = sorted(set(self._ref_token_counter.keys()) | set(cur_counter.keys()))

        ref_vec = _build_freq_vector(self._ref_token_counter, vocab)
        cur_vec = _build_freq_vector(cur_counter, vocab)

        jsd = _jensen_shannon_divergence(ref_vec, cur_vec)

        # Chi-squared: scale reference frequencies to current sample size
        ref_expected = ref_vec * cur_total
        cur_observed = np.array(
            [cur_counter.get(tok, 0) for tok in vocab], dtype=np.float64
        )
        chi_stat, chi_p = _chi_squared_test(cur_observed, ref_expected)

        # Top gained / lost tokens by frequency delta
        deltas: Dict[str, float] = {}
        for tok in vocab:
            ref_freq = self._ref_token_counter.get(tok, 0) / max(self._ref_total_tokens, 1)
            cur_freq = cur_counter.get(tok, 0) / cur_total
            deltas[tok] = cur_freq - ref_freq

        sorted_deltas = sorted(deltas.items(), key=lambda kv: kv[1], reverse=True)
        top_new = [(t, round(d, 6)) for t, d in sorted_deltas[: self.top_k_tokens] if d > 0]
        top_lost = [
            (t, round(abs(d), 6))
            for t, d in sorted_deltas[-self.top_k_tokens :]
            if d < 0
        ]

        return TokenDriftResult(
            jensen_shannon_divergence=jsd,
            chi_squared_statistic=chi_stat,
            chi_squared_p_value=chi_p,
            top_new_tokens=top_new,
            top_lost_tokens=top_lost,
            drift_level=_classify_token_drift(jsd),
        )

    # -- public API --------------------------------------------------------

    def detect(
        self,
        current_texts: Sequence[str],
        current_embeddings: Optional[ArrayLike] = None,
        timestamp_range: Optional[Tuple[float, float]] = None,
    ) -> PromptDriftResult:
        """Detect prompt drift between reference and current batches.

        Parameters
        ----------
        current_texts : sequence of str
            Current batch of prompt texts.
        current_embeddings : array-like (n, dim), optional
            Pre-computed embeddings for current prompts.
        timestamp_range : (float, float), optional
            Optional time bounds for the current window.

        Returns
        -------
        PromptDriftResult
        """
        if self._ref_token_counter is None:
            raise RuntimeError("Reference not set. Call set_reference() first.")

        emb_result: Optional[EmbeddingDriftResult] = None
        if current_embeddings is not None and self._ref_embeddings is not None:
            cur_emb = np.asarray(current_embeddings, dtype=np.float64)
            if cur_emb.ndim == 1:
                cur_emb = cur_emb.reshape(1, -1)
            emb_result = self._compute_embedding_drift(cur_emb)

        tok_result: Optional[TokenDriftResult] = None
        if current_texts:
            tok_result = self._compute_token_drift(current_texts)

        # Overall drift = max of sub-levels
        levels = []
        if emb_result:
            levels.append(emb_result.drift_level)
        if tok_result:
            levels.append(tok_result.drift_level)

        _level_order = {DriftLevel.NONE: 0, DriftLevel.LOW: 1, DriftLevel.MODERATE: 2, DriftLevel.HIGH: 3}
        overall = max(levels, key=lambda lv: _level_order[lv]) if levels else DriftLevel.NONE

        return PromptDriftResult(
            embedding_drift=emb_result,
            token_drift=tok_result,
            overall_drift_level=overall,
            timestamp_range=timestamp_range,
        )
