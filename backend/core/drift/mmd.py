"""Maximum Mean Discrepancy (MMD) with RBF kernel and permutation test.

MMD is a kernel-based two-sample test that measures the distance between
the mean embeddings of two distributions in a Reproducing Kernel Hilbert
Space (RKHS).  A permutation test provides a p-value for the null
hypothesis that the two samples come from the same distribution.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from enum import Enum
from typing import Optional

import numpy as np
from numpy.typing import ArrayLike

logger = logging.getLogger(__name__)

__all__ = [
    "MMDResult",
    "MMDTestOutcome",
    "compute_mmd",
    "median_heuristic_bandwidth",
]


class MMDTestOutcome(Enum):
    """Outcome of the MMD permutation test."""

    NO_DRIFT = "no_drift"
    DRIFT_DETECTED = "drift_detected"


@dataclass(frozen=True)
class MMDResult:
    """Result of an MMD computation with optional permutation test."""

    mmd_squared: float
    mmd: float
    p_value: Optional[float]
    outcome: Optional[MMDTestOutcome]
    bandwidth: float
    n_permutations: int
    null_distribution: Optional[np.ndarray]  # MMD^2 values under null

    def to_dict(self) -> dict:
        return {
            "mmd_squared": self.mmd_squared,
            "mmd": self.mmd,
            "p_value": self.p_value,
            "outcome": self.outcome.value if self.outcome else None,
            "bandwidth": self.bandwidth,
            "n_permutations": self.n_permutations,
        }


# ---------------------------------------------------------------------------
# Kernel helpers
# ---------------------------------------------------------------------------


def _to_2d(x: ArrayLike) -> np.ndarray:
    arr = np.asarray(x, dtype=np.float64)
    if arr.ndim == 1:
        arr = arr.reshape(-1, 1)
    if arr.ndim != 2:
        raise ValueError(f"Expected 1-D or 2-D array, got {arr.ndim}-D.")
    if arr.shape[0] == 0:
        raise ValueError("Input array must not be empty.")
    return arr


def median_heuristic_bandwidth(X: np.ndarray, Y: np.ndarray) -> float:
    """Compute the median-heuristic bandwidth for an RBF kernel.

    The bandwidth is set to the median of pairwise distances in the joint
    sample, which is a common default that adapts to the data scale.
    """
    joint = np.vstack([X, Y])
    # For efficiency, subsample when the joint set is large
    max_samples = 2000
    if joint.shape[0] > max_samples:
        rng = np.random.default_rng(42)
        idx = rng.choice(joint.shape[0], max_samples, replace=False)
        joint = joint[idx]

    # Pairwise squared distances via broadcasting
    diffs = joint[:, np.newaxis, :] - joint[np.newaxis, :, :]
    sq_dists = np.sum(diffs ** 2, axis=-1)
    # Take upper triangle (exclude diagonal zeros)
    triu_idx = np.triu_indices(sq_dists.shape[0], k=1)
    median_sq_dist = float(np.median(sq_dists[triu_idx]))
    if median_sq_dist <= 0:
        median_sq_dist = 1.0
    return median_sq_dist


def _rbf_kernel(X: np.ndarray, Y: np.ndarray, bandwidth: float) -> np.ndarray:
    """Compute the RBF (Gaussian) kernel matrix K(X, Y).

    K(x, y) = exp(-||x - y||^2 / bandwidth)
    """
    # ||x_i - y_j||^2  via the expansion trick
    X_sq = np.sum(X ** 2, axis=1, keepdims=True)
    Y_sq = np.sum(Y ** 2, axis=1, keepdims=True)
    sq_dists = X_sq - 2.0 * X @ Y.T + Y_sq.T
    sq_dists = np.maximum(sq_dists, 0.0)  # numerical safety
    return np.exp(-sq_dists / bandwidth)


# ---------------------------------------------------------------------------
# Core MMD computation
# ---------------------------------------------------------------------------


def _mmd_squared_unbiased(K_XX: np.ndarray, K_YY: np.ndarray, K_XY: np.ndarray) -> float:
    """Compute the unbiased estimator of MMD^2.

    Uses the U-statistic formulation which excludes diagonal terms.
    """
    m = K_XX.shape[0]
    n = K_YY.shape[0]

    # Zero out diagonals so they don't contribute
    np.fill_diagonal(K_XX, 0.0)
    np.fill_diagonal(K_YY, 0.0)

    term_xx = np.sum(K_XX) / (m * (m - 1)) if m > 1 else 0.0
    term_yy = np.sum(K_YY) / (n * (n - 1)) if n > 1 else 0.0
    term_xy = np.sum(K_XY) / (m * n)

    return float(term_xx + term_yy - 2.0 * term_xy)


def _permutation_mmd(
    joint: np.ndarray,
    m: int,
    bandwidth: float,
    n_permutations: int,
    rng: np.random.Generator,
) -> np.ndarray:
    """Compute the null distribution of MMD^2 via permutations."""
    n_total = joint.shape[0]
    null_values = np.empty(n_permutations, dtype=np.float64)

    for i in range(n_permutations):
        perm = rng.permutation(n_total)
        X_perm = joint[perm[:m]]
        Y_perm = joint[perm[m:]]
        K_XX = _rbf_kernel(X_perm, X_perm, bandwidth)
        K_YY = _rbf_kernel(Y_perm, Y_perm, bandwidth)
        K_XY = _rbf_kernel(X_perm, Y_perm, bandwidth)
        null_values[i] = _mmd_squared_unbiased(K_XX, K_YY, K_XY)

    return null_values


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------


def compute_mmd(
    X: ArrayLike,
    Y: ArrayLike,
    bandwidth: Optional[float] = None,
    n_permutations: int = 500,
    alpha: float = 0.05,
    random_state: Optional[int] = None,
) -> MMDResult:
    """Compute the Maximum Mean Discrepancy between two samples.

    Parameters
    ----------
    X, Y : array-like of shape (n_samples,) or (n_samples, n_features)
        The two samples to compare.
    bandwidth : float, optional
        RBF kernel bandwidth.  If *None*, the median heuristic is used.
    n_permutations : int
        Number of permutations for the significance test.  Set to 0 to
        skip the permutation test.
    alpha : float
        Significance level for the hypothesis test.
    random_state : int, optional
        Seed for reproducibility.

    Returns
    -------
    MMDResult
    """
    X_arr = _to_2d(X)
    Y_arr = _to_2d(Y)

    if X_arr.shape[1] != Y_arr.shape[1]:
        raise ValueError(
            f"Feature dimension mismatch: X has {X_arr.shape[1]}, "
            f"Y has {Y_arr.shape[1]}."
        )

    if bandwidth is None:
        bandwidth = median_heuristic_bandwidth(X_arr, Y_arr)

    # Observed MMD^2
    K_XX = _rbf_kernel(X_arr, X_arr, bandwidth)
    K_YY = _rbf_kernel(Y_arr, Y_arr, bandwidth)
    K_XY = _rbf_kernel(X_arr, Y_arr, bandwidth)
    observed_mmd2 = _mmd_squared_unbiased(K_XX.copy(), K_YY.copy(), K_XY)

    # Permutation test
    p_value: Optional[float] = None
    outcome: Optional[MMDTestOutcome] = None
    null_dist: Optional[np.ndarray] = None

    if n_permutations > 0:
        rng = np.random.default_rng(random_state)
        joint = np.vstack([X_arr, Y_arr])
        null_dist = _permutation_mmd(joint, X_arr.shape[0], bandwidth, n_permutations, rng)
        # p-value: fraction of null values >= observed (plus 1 for the observed itself)
        p_value = float((np.sum(null_dist >= observed_mmd2) + 1) / (n_permutations + 1))
        outcome = MMDTestOutcome.DRIFT_DETECTED if p_value < alpha else MMDTestOutcome.NO_DRIFT

    mmd_val = float(np.sqrt(max(observed_mmd2, 0.0)))

    return MMDResult(
        mmd_squared=observed_mmd2,
        mmd=mmd_val,
        p_value=p_value,
        outcome=outcome,
        bandwidth=bandwidth,
        n_permutations=n_permutations,
        null_distribution=null_dist,
    )
