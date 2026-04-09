"""Drift detection algorithms.

This package provides multiple statistical and kernel-based methods for
detecting distribution drift between reference and observed data.
"""

from backend.core.drift.cusum import (
    ChangePoint,
    CUSUMDetector,
    CUSUMDirection,
    CUSUMResult,
    detect_change_points,
)
from backend.core.drift.mmd import (
    MMDResult,
    MMDTestOutcome,
    compute_mmd,
    median_heuristic_bandwidth,
)
from backend.core.drift.psi import (
    BucketMethod,
    PSIResult,
    PSISeverity,
    compute_psi,
    compute_psi_multidimensional,
)
from backend.core.drift.wasserstein import (
    WassersteinOutcome,
    WassersteinResult,
    compute_sliced_wasserstein,
    compute_wasserstein,
)

__all__ = [
    # PSI
    "PSIResult",
    "PSISeverity",
    "BucketMethod",
    "compute_psi",
    "compute_psi_multidimensional",
    # MMD
    "MMDResult",
    "MMDTestOutcome",
    "compute_mmd",
    "median_heuristic_bandwidth",
    # CUSUM
    "CUSUMResult",
    "CUSUMDirection",
    "ChangePoint",
    "CUSUMDetector",
    "detect_change_points",
    # Wasserstein
    "WassersteinResult",
    "WassersteinOutcome",
    "compute_wasserstein",
    "compute_sliced_wasserstein",
]
