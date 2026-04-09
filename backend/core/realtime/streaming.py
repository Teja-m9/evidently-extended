"""Streaming statistics engine for real-time monitoring.

Provides online (single-pass) algorithms for:
- **Mean & Variance** via Welford's algorithm.
- **Quantile estimation** via reservoir sampling with weighted merging.
- **Min / Max / Count** tracking.
- **Exponentially Weighted Moving Average (EWMA)** for trend tracking.

All estimators are incremental -- they process one observation (or a small
batch) at a time without storing the full dataset.
"""

from __future__ import annotations

import logging
import math
import threading
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Sequence

import numpy as np
from numpy.typing import ArrayLike

logger = logging.getLogger(__name__)

__all__ = [
    "StreamingStats",
    "ReservoirQuantile",
    "EWMATracker",
    "MultiVariateStreamingStats",
    "StreamingStatsSnapshot",
]


# ---------------------------------------------------------------------------
# Snapshot
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class StreamingStatsSnapshot:
    """Immutable snapshot of current streaming statistics."""

    count: int
    mean: float
    variance: float
    std: float
    min: float
    max: float
    sum: float
    quantiles: Dict[float, float]  # e.g. {0.5: 12.3, 0.95: 45.6}
    ewma: Optional[float]

    def to_dict(self) -> dict:
        return {
            "count": self.count,
            "mean": self.mean,
            "variance": self.variance,
            "std": self.std,
            "min": self.min,
            "max": self.max,
            "sum": self.sum,
            "quantiles": self.quantiles,
            "ewma": self.ewma,
        }


# ---------------------------------------------------------------------------
# Welford online mean & variance
# ---------------------------------------------------------------------------


class _WelfordAccumulator:
    """Welford's online algorithm for mean and variance."""

    __slots__ = ("_count", "_mean", "_m2")

    def __init__(self) -> None:
        self._count: int = 0
        self._mean: float = 0.0
        self._m2: float = 0.0

    @property
    def count(self) -> int:
        return self._count

    @property
    def mean(self) -> float:
        return self._mean

    @property
    def variance(self) -> float:
        if self._count < 2:
            return 0.0
        return self._m2 / (self._count - 1)

    @property
    def population_variance(self) -> float:
        if self._count < 1:
            return 0.0
        return self._m2 / self._count

    def update(self, value: float) -> None:
        self._count += 1
        delta = value - self._mean
        self._mean += delta / self._count
        delta2 = value - self._mean
        self._m2 += delta * delta2

    def merge(self, other: _WelfordAccumulator) -> None:
        """Merge another accumulator (Chan's parallel algorithm)."""
        if other._count == 0:
            return
        combined_count = self._count + other._count
        delta = other._mean - self._mean
        self._m2 = (
            self._m2
            + other._m2
            + (delta ** 2) * (self._count * other._count) / combined_count
        )
        self._mean = (
            (self._mean * self._count + other._mean * other._count) / combined_count
        )
        self._count = combined_count


# ---------------------------------------------------------------------------
# Reservoir sampling for quantile estimation
# ---------------------------------------------------------------------------


class ReservoirQuantile:
    """Approximate quantile estimation via reservoir sampling.

    Maintains a fixed-size sample of observations; quantiles are computed
    on the sample.

    Parameters
    ----------
    reservoir_size : int
        Maximum number of samples to keep in memory.
    seed : int, optional
        Random seed for reproducibility.
    """

    def __init__(self, reservoir_size: int = 10_000, seed: Optional[int] = None) -> None:
        self._max_size = reservoir_size
        self._reservoir: List[float] = []
        self._count: int = 0
        self._rng = np.random.default_rng(seed)
        self._sorted = False

    @property
    def count(self) -> int:
        return self._count

    def update(self, value: float) -> None:
        """Add a single observation."""
        self._count += 1
        if len(self._reservoir) < self._max_size:
            self._reservoir.append(value)
        else:
            # Vitter's Algorithm R
            j = int(self._rng.integers(0, self._count))
            if j < self._max_size:
                self._reservoir[j] = value
        self._sorted = False

    def update_batch(self, values: ArrayLike) -> None:
        """Add a batch of observations."""
        arr = np.asarray(values, dtype=np.float64).ravel()
        for v in arr:
            self.update(float(v))

    def _ensure_sorted(self) -> None:
        if not self._sorted:
            self._reservoir.sort()
            self._sorted = True

    def quantile(self, q: float) -> float:
        """Estimate the *q*-th quantile (0 <= q <= 1)."""
        if not self._reservoir:
            return float("nan")
        self._ensure_sorted()
        idx = q * (len(self._reservoir) - 1)
        lo = int(math.floor(idx))
        hi = min(lo + 1, len(self._reservoir) - 1)
        frac = idx - lo
        return self._reservoir[lo] * (1 - frac) + self._reservoir[hi] * frac

    def quantiles(self, qs: Sequence[float]) -> Dict[float, float]:
        """Estimate multiple quantiles at once."""
        return {q: self.quantile(q) for q in qs}

    def median(self) -> float:
        return self.quantile(0.5)


# ---------------------------------------------------------------------------
# Exponentially Weighted Moving Average
# ---------------------------------------------------------------------------


class EWMATracker:
    """Exponentially Weighted Moving Average tracker.

    Parameters
    ----------
    alpha : float
        Smoothing factor in (0, 1].  Larger values weight recent
        observations more heavily.
    """

    def __init__(self, alpha: float = 0.1) -> None:
        if not 0 < alpha <= 1:
            raise ValueError("alpha must be in (0, 1].")
        self.alpha = alpha
        self._value: Optional[float] = None

    @property
    def value(self) -> Optional[float]:
        return self._value

    def update(self, observation: float) -> float:
        if self._value is None:
            self._value = observation
        else:
            self._value = self.alpha * observation + (1 - self.alpha) * self._value
        return self._value

    def reset(self) -> None:
        self._value = None


# ---------------------------------------------------------------------------
# StreamingStats -- combined engine
# ---------------------------------------------------------------------------


class StreamingStats:
    """Combined streaming statistics engine (thread-safe).

    Tracks mean, variance, min, max, sum, quantile estimates, and EWMA
    for a single numeric metric.

    Parameters
    ----------
    quantile_points : sequence of float
        Quantiles to track (default: 0.25, 0.50, 0.75, 0.90, 0.95, 0.99).
    reservoir_size : int
        Size of the reservoir for quantile estimation.
    ewma_alpha : float
        Smoothing factor for the EWMA tracker.
    seed : int, optional
        Random seed.
    """

    def __init__(
        self,
        quantile_points: Sequence[float] = (0.25, 0.50, 0.75, 0.90, 0.95, 0.99),
        reservoir_size: int = 10_000,
        ewma_alpha: float = 0.1,
        seed: Optional[int] = None,
    ) -> None:
        self._lock = threading.Lock()
        self._welford = _WelfordAccumulator()
        self._reservoir = ReservoirQuantile(reservoir_size, seed)
        self._ewma = EWMATracker(ewma_alpha)
        self._quantile_points = list(quantile_points)
        self._min: float = float("inf")
        self._max: float = float("-inf")
        self._sum: float = 0.0

    # -- update ------------------------------------------------------------

    def update(self, value: float) -> None:
        """Process a single observation."""
        with self._lock:
            self._welford.update(value)
            self._reservoir.update(value)
            self._ewma.update(value)
            if value < self._min:
                self._min = value
            if value > self._max:
                self._max = value
            self._sum += value

    def update_batch(self, values: ArrayLike) -> None:
        """Process a batch of observations."""
        arr = np.asarray(values, dtype=np.float64).ravel()
        for v in arr:
            self.update(float(v))

    # -- query -------------------------------------------------------------

    def snapshot(self) -> StreamingStatsSnapshot:
        """Return an immutable snapshot of the current statistics."""
        with self._lock:
            count = self._welford.count
            mean = self._welford.mean
            var = self._welford.variance
            std = math.sqrt(var) if var > 0 else 0.0
            q = self._reservoir.quantiles(self._quantile_points)
            return StreamingStatsSnapshot(
                count=count,
                mean=mean,
                variance=var,
                std=std,
                min=self._min if count > 0 else float("nan"),
                max=self._max if count > 0 else float("nan"),
                sum=self._sum,
                quantiles=q,
                ewma=self._ewma.value,
            )

    def reset(self) -> None:
        """Reset all internal state."""
        with self._lock:
            self._welford = _WelfordAccumulator()
            self._reservoir = ReservoirQuantile(
                self._reservoir._max_size, seed=None
            )
            self._ewma.reset()
            self._min = float("inf")
            self._max = float("-inf")
            self._sum = 0.0


# ---------------------------------------------------------------------------
# Multi-variate wrapper
# ---------------------------------------------------------------------------


class MultiVariateStreamingStats:
    """Track streaming statistics for multiple named metrics.

    Example::

        mv = MultiVariateStreamingStats(["latency", "throughput", "error_rate"])
        mv.update("latency", 0.123)
        mv.update("throughput", 42.0)
        snap = mv.snapshot()  # dict of metric_name -> StreamingStatsSnapshot
    """

    def __init__(
        self,
        metric_names: Sequence[str],
        reservoir_size: int = 10_000,
        ewma_alpha: float = 0.1,
        seed: Optional[int] = None,
    ) -> None:
        self._stats: Dict[str, StreamingStats] = {
            name: StreamingStats(reservoir_size=reservoir_size, ewma_alpha=ewma_alpha, seed=seed)
            for name in metric_names
        }

    def update(self, metric_name: str, value: float) -> None:
        if metric_name not in self._stats:
            raise KeyError(f"Unknown metric: {metric_name!r}")
        self._stats[metric_name].update(value)

    def update_batch(self, metric_name: str, values: ArrayLike) -> None:
        if metric_name not in self._stats:
            raise KeyError(f"Unknown metric: {metric_name!r}")
        self._stats[metric_name].update_batch(values)

    def snapshot(self) -> Dict[str, StreamingStatsSnapshot]:
        return {name: stats.snapshot() for name, stats in self._stats.items()}

    def snapshot_metric(self, metric_name: str) -> StreamingStatsSnapshot:
        if metric_name not in self._stats:
            raise KeyError(f"Unknown metric: {metric_name!r}")
        return self._stats[metric_name].snapshot()

    def add_metric(
        self,
        metric_name: str,
        reservoir_size: int = 10_000,
        ewma_alpha: float = 0.1,
        seed: Optional[int] = None,
    ) -> None:
        """Dynamically add a new metric to track."""
        if metric_name in self._stats:
            raise ValueError(f"Metric {metric_name!r} already exists.")
        self._stats[metric_name] = StreamingStats(
            reservoir_size=reservoir_size, ewma_alpha=ewma_alpha, seed=seed
        )

    @property
    def metric_names(self) -> List[str]:
        return list(self._stats.keys())
