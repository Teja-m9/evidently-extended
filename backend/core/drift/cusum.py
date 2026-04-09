"""Cumulative Sum (CUSUM) change-point detection algorithm.

CUSUM is a sequential analysis technique for detecting persistent shifts in
the mean of a process.  This module implements both the tabular (one-sided
and two-sided) CUSUM and a Bayesian-flavoured online variant.

References
----------
- E. S. Page, "Continuous Inspection Schemes", Biometrika, 1954.
- Montgomery, "Introduction to Statistical Quality Control", ch. 9.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from enum import Enum
from typing import List, Optional, Sequence, Tuple

import numpy as np
from numpy.typing import ArrayLike

logger = logging.getLogger(__name__)

__all__ = [
    "CUSUMResult",
    "CUSUMDirection",
    "ChangePoint",
    "CUSUMDetector",
    "detect_change_points",
]


class CUSUMDirection(Enum):
    """Direction of a detected shift."""

    INCREASE = "increase"
    DECREASE = "decrease"


@dataclass(frozen=True)
class ChangePoint:
    """A single detected change point."""

    index: int
    direction: CUSUMDirection
    cumulative_sum: float
    magnitude: float  # estimated shift magnitude at detection


@dataclass(frozen=True)
class CUSUMResult:
    """Result of a CUSUM analysis."""

    change_points: List[ChangePoint]
    upper_cusum: np.ndarray  # S_H (positive shifts)
    lower_cusum: np.ndarray  # S_L (negative shifts)
    threshold: float
    allowance: float
    target_mean: float

    @property
    def drift_detected(self) -> bool:
        return len(self.change_points) > 0

    def to_dict(self) -> dict:
        return {
            "drift_detected": self.drift_detected,
            "n_change_points": len(self.change_points),
            "change_points": [
                {
                    "index": cp.index,
                    "direction": cp.direction.value,
                    "cumulative_sum": cp.cumulative_sum,
                    "magnitude": cp.magnitude,
                }
                for cp in self.change_points
            ],
            "threshold": self.threshold,
            "allowance": self.allowance,
            "target_mean": self.target_mean,
        }


# ---------------------------------------------------------------------------
# Tabular CUSUM (batch)
# ---------------------------------------------------------------------------


def _estimate_parameters(
    data: np.ndarray,
    target_mean: Optional[float],
    allowance: Optional[float],
    threshold: Optional[float],
    std: Optional[float],
) -> Tuple[float, float, float, float]:
    """Fill in default values for CUSUM parameters when not supplied."""
    if target_mean is None:
        target_mean = float(np.mean(data))
    if std is None:
        std = float(np.std(data, ddof=1))
        if std == 0:
            std = 1.0  # degenerate case
    if allowance is None:
        # Default: half the standard deviation (detect 1-sigma shift)
        allowance = 0.5 * std
    if threshold is None:
        # Default: 5 * standard deviation (ARL-tuned heuristic)
        threshold = 5.0 * std
    return target_mean, allowance, threshold, std


def detect_change_points(
    data: ArrayLike,
    target_mean: Optional[float] = None,
    allowance: Optional[float] = None,
    threshold: Optional[float] = None,
    std: Optional[float] = None,
) -> CUSUMResult:
    """Run two-sided tabular CUSUM on a 1-D signal.

    Parameters
    ----------
    data : array-like of shape (n_samples,)
        The time series to analyse.
    target_mean : float, optional
        Known in-control mean.  Estimated from *data* if not provided.
    allowance : float, optional
        The slack parameter *K* (a.k.a. reference value).  Controls the
        minimum shift size the detector is tuned for.  Default: ``0.5 * std``.
    threshold : float, optional
        The decision interval *H*.  An alarm is raised when the cumulative
        sum exceeds this value.  Default: ``5.0 * std``.
    std : float, optional
        Known in-control standard deviation.  Estimated if not provided.

    Returns
    -------
    CUSUMResult
    """
    arr = np.asarray(data, dtype=np.float64).ravel()
    if arr.size == 0:
        raise ValueError("Input data must not be empty.")

    mu, K, H, sigma = _estimate_parameters(arr, target_mean, allowance, threshold, std)

    n = arr.size
    S_H = np.zeros(n, dtype=np.float64)  # upper CUSUM
    S_L = np.zeros(n, dtype=np.float64)  # lower CUSUM
    change_points: List[ChangePoint] = []

    for i in range(n):
        xi = arr[i]
        s_h_prev = S_H[i - 1] if i > 0 else 0.0
        s_l_prev = S_L[i - 1] if i > 0 else 0.0

        S_H[i] = max(0.0, s_h_prev + (xi - mu) - K)
        S_L[i] = max(0.0, s_l_prev - (xi - mu) - K)

        if S_H[i] > H:
            magnitude = S_H[i] / max(1, i + 1)  # rough per-step average
            change_points.append(
                ChangePoint(
                    index=i,
                    direction=CUSUMDirection.INCREASE,
                    cumulative_sum=float(S_H[i]),
                    magnitude=float(magnitude),
                )
            )
            S_H[i] = 0.0  # reset after alarm

        if S_L[i] > H:
            magnitude = S_L[i] / max(1, i + 1)
            change_points.append(
                ChangePoint(
                    index=i,
                    direction=CUSUMDirection.DECREASE,
                    cumulative_sum=float(S_L[i]),
                    magnitude=float(magnitude),
                )
            )
            S_L[i] = 0.0

    return CUSUMResult(
        change_points=change_points,
        upper_cusum=S_H,
        lower_cusum=S_L,
        threshold=H,
        allowance=K,
        target_mean=mu,
    )


# ---------------------------------------------------------------------------
# Online (streaming) CUSUM detector
# ---------------------------------------------------------------------------


class CUSUMDetector:
    """Streaming CUSUM detector that processes observations one at a time.

    Useful for real-time monitoring where data arrives incrementally.

    Parameters
    ----------
    target_mean : float
        Expected in-control mean.
    allowance : float
        Slack parameter *K*.
    threshold : float
        Decision interval *H*.
    """

    def __init__(self, target_mean: float, allowance: float, threshold: float) -> None:
        self.target_mean = target_mean
        self.allowance = allowance
        self.threshold = threshold

        self._s_high: float = 0.0
        self._s_low: float = 0.0
        self._index: int = 0
        self._change_points: List[ChangePoint] = []

    # -- state accessors ---------------------------------------------------

    @property
    def s_high(self) -> float:
        """Current upper cumulative sum."""
        return self._s_high

    @property
    def s_low(self) -> float:
        """Current lower cumulative sum."""
        return self._s_low

    @property
    def change_points(self) -> List[ChangePoint]:
        """All change points detected so far."""
        return list(self._change_points)

    # -- core API ----------------------------------------------------------

    def update(self, value: float) -> Optional[ChangePoint]:
        """Feed a single observation and return a :class:`ChangePoint` if triggered.

        Returns *None* when no change is detected at this step.
        """
        xi = float(value)
        self._s_high = max(0.0, self._s_high + (xi - self.target_mean) - self.allowance)
        self._s_low = max(0.0, self._s_low - (xi - self.target_mean) - self.allowance)

        cp: Optional[ChangePoint] = None

        if self._s_high > self.threshold:
            cp = ChangePoint(
                index=self._index,
                direction=CUSUMDirection.INCREASE,
                cumulative_sum=self._s_high,
                magnitude=self._s_high,
            )
            self._change_points.append(cp)
            self._s_high = 0.0

        elif self._s_low > self.threshold:
            cp = ChangePoint(
                index=self._index,
                direction=CUSUMDirection.DECREASE,
                cumulative_sum=self._s_low,
                magnitude=self._s_low,
            )
            self._change_points.append(cp)
            self._s_low = 0.0

        self._index += 1
        return cp

    def update_batch(self, values: ArrayLike) -> List[ChangePoint]:
        """Feed multiple observations, returning any triggered change points."""
        arr = np.asarray(values, dtype=np.float64).ravel()
        detected: List[ChangePoint] = []
        for v in arr:
            cp = self.update(float(v))
            if cp is not None:
                detected.append(cp)
        return detected

    def reset(self) -> None:
        """Reset internal state."""
        self._s_high = 0.0
        self._s_low = 0.0
        self._index = 0
        self._change_points.clear()
