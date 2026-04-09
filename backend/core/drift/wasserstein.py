"""Wasserstein (Earth Mover's) distance for distribution comparison.

The 1-Wasserstein distance (a.k.a. Earth Mover's Distance) measures the
minimum "work" needed to transform one distribution into another.  This
module computes the distance and provides a permutation-based significance
test for the null hypothesis of equal distributions.

For 1-D distributions, ``scipy.stats.wasserstein_distance`` is used under
the hood.  For higher dimensions, a sliced-Wasserstein approximation is
available.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from enum import Enum
from typing import Optional

import numpy as np
from numpy.typing import ArrayLike
from scipy import stats as sp_stats

logger = logging.getLogger(__name__)

__all__ = [
    "WassersteinResult",
    "WassersteinOutcome",
    "compute_wasserstein",
    "compute_sliced_wasserstein",
]


class WassersteinOutcome(Enum):
    """Outcome of the Wasserstein significance test."""

    NO_DRIFT = "no_drift"
    DRIFT_DETECTED = "drift_detected"


@dataclass(frozen=True)
class WassersteinResult:
    """Result container for Wasserstein distance computation."""

    distance: float
    p_value: Optional[float]
    outcome: Optional[WassersteinOutcome]
    n_permutations: int
    effect_size: Optional[float]  # distance / pooled std
    null_distribution: Optional[np.ndarray]

    def to_dict(self) -> dict:
        return {
            "distance": self.distance,
            "p_value": self.p_value,
            "outcome": self.outcome.value if self.outcome else None,
            "n_permutations": self.n_permutations,
            "effect_size": self.effect_size,
        }


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _to_1d(x: ArrayLike) -> np.ndarray:
    arr = np.asarray(x, dtype=np.float64).ravel()
    if arr.size == 0:
        raise ValueError("Input array must not be empty.")
    return arr


def _to_2d(x: ArrayLike) -> np.ndarray:
    arr = np.asarray(x, dtype=np.float64)
    if arr.ndim == 1:
        arr = arr.reshape(-1, 1)
    if arr.ndim != 2:
        raise ValueError(f"Expected 1-D or 2-D array, got {arr.ndim}-D.")
    if arr.shape[0] == 0:
        raise ValueError("Input array must not be empty.")
    return arr


def _pooled_std(a: np.ndarray, b: np.ndarray) -> float:
    """Pooled standard deviation of two 1-D arrays."""
    n_a, n_b = a.size, b.size
    var_a = float(np.var(a, ddof=1)) if n_a > 1 else 0.0
    var_b = float(np.var(b, ddof=1)) if n_b > 1 else 0.0
    if n_a + n_b <= 2:
        return 1.0
    pooled = np.sqrt(((n_a - 1) * var_a + (n_b - 1) * var_b) / (n_a + n_b - 2))
    return pooled if pooled > 0 else 1.0


# ---------------------------------------------------------------------------
# 1-D Wasserstein
# ---------------------------------------------------------------------------


def _permutation_test_1d(
    joint: np.ndarray,
    m: int,
    observed: float,
    n_permutations: int,
    rng: np.random.Generator,
) -> np.ndarray:
    """Generate null distribution for 1-D Wasserstein via permutation."""
    null_values = np.empty(n_permutations, dtype=np.float64)
    for i in range(n_permutations):
        perm = rng.permutation(joint.size)
        a = joint[perm[:m]]
        b = joint[perm[m:]]
        null_values[i] = sp_stats.wasserstein_distance(a, b)
    return null_values


def compute_wasserstein(
    reference: ArrayLike,
    actual: ArrayLike,
    n_permutations: int = 500,
    alpha: float = 0.05,
    random_state: Optional[int] = None,
) -> WassersteinResult:
    """Compute 1-D Wasserstein distance with optional permutation test.

    Parameters
    ----------
    reference, actual : array-like
        1-D samples to compare.
    n_permutations : int
        Number of permutations for the significance test.  Set to 0 to
        skip the test and return only the distance.
    alpha : float
        Significance level.
    random_state : int, optional
        Seed for reproducibility.

    Returns
    -------
    WassersteinResult
    """
    ref = _to_1d(reference)
    act = _to_1d(actual)

    observed = float(sp_stats.wasserstein_distance(ref, act))
    pooled = _pooled_std(ref, act)
    effect_size = observed / pooled

    p_value: Optional[float] = None
    outcome: Optional[WassersteinOutcome] = None
    null_dist: Optional[np.ndarray] = None

    if n_permutations > 0:
        rng = np.random.default_rng(random_state)
        joint = np.concatenate([ref, act])
        null_dist = _permutation_test_1d(joint, ref.size, observed, n_permutations, rng)
        p_value = float((np.sum(null_dist >= observed) + 1) / (n_permutations + 1))
        outcome = (
            WassersteinOutcome.DRIFT_DETECTED if p_value < alpha else WassersteinOutcome.NO_DRIFT
        )

    return WassersteinResult(
        distance=observed,
        p_value=p_value,
        outcome=outcome,
        n_permutations=n_permutations,
        effect_size=effect_size,
        null_distribution=null_dist,
    )


# ---------------------------------------------------------------------------
# Sliced Wasserstein (multi-dimensional)
# ---------------------------------------------------------------------------


def _sliced_wasserstein_distance(
    X: np.ndarray,
    Y: np.ndarray,
    n_projections: int,
    rng: np.random.Generator,
) -> float:
    """Approximate the Wasserstein distance in d-D via random 1-D projections.

    The Sliced Wasserstein Distance averages 1-D Wasserstein distances over
    uniformly sampled projection directions on the unit sphere.
    """
    d = X.shape[1]
    # Sample random directions on the unit sphere
    directions = rng.standard_normal((n_projections, d))
    directions /= np.linalg.norm(directions, axis=1, keepdims=True)

    total = 0.0
    for theta in directions:
        proj_x = X @ theta
        proj_y = Y @ theta
        total += sp_stats.wasserstein_distance(proj_x, proj_y)

    return total / n_projections


def compute_sliced_wasserstein(
    reference: ArrayLike,
    actual: ArrayLike,
    n_projections: int = 100,
    n_permutations: int = 500,
    alpha: float = 0.05,
    random_state: Optional[int] = None,
) -> WassersteinResult:
    """Compute the Sliced Wasserstein Distance for multi-dimensional data.

    Parameters
    ----------
    reference, actual : array-like of shape (n_samples, n_features)
        The two samples to compare.
    n_projections : int
        Number of random 1-D projections used to approximate the distance.
    n_permutations : int
        Number of permutations for the significance test.  0 to skip.
    alpha : float
        Significance level.
    random_state : int, optional
        Seed for reproducibility.

    Returns
    -------
    WassersteinResult
    """
    X = _to_2d(reference)
    Y = _to_2d(actual)

    if X.shape[1] != Y.shape[1]:
        raise ValueError(
            f"Feature dimension mismatch: reference has {X.shape[1]}, "
            f"actual has {Y.shape[1]}."
        )

    rng = np.random.default_rng(random_state)
    observed = _sliced_wasserstein_distance(X, Y, n_projections, rng)

    # Rough effect size via average pooled std across dimensions
    pooled_stds = [_pooled_std(X[:, j], Y[:, j]) for j in range(X.shape[1])]
    avg_pooled = float(np.mean(pooled_stds))
    effect_size = observed / avg_pooled if avg_pooled > 0 else observed

    p_value: Optional[float] = None
    outcome: Optional[WassersteinOutcome] = None
    null_dist: Optional[np.ndarray] = None

    if n_permutations > 0:
        joint = np.vstack([X, Y])
        m = X.shape[0]
        null_values = np.empty(n_permutations, dtype=np.float64)
        for i in range(n_permutations):
            perm = rng.permutation(joint.shape[0])
            X_perm = joint[perm[:m]]
            Y_perm = joint[perm[m:]]
            null_values[i] = _sliced_wasserstein_distance(X_perm, Y_perm, n_projections, rng)
        null_dist = null_values
        p_value = float((np.sum(null_dist >= observed) + 1) / (n_permutations + 1))
        outcome = (
            WassersteinOutcome.DRIFT_DETECTED if p_value < alpha else WassersteinOutcome.NO_DRIFT
        )

    return WassersteinResult(
        distance=observed,
        p_value=p_value,
        outcome=outcome,
        n_permutations=n_permutations,
        effect_size=effect_size,
        null_distribution=null_dist,
    )
