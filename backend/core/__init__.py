"""Core monitoring engine for Evidently Extended.

This package provides drift detection, LLM evaluation, real-time streaming
statistics, alerting, and high-performance computation utilities.
"""

from backend.core.drift import (
    BucketMethod,
    ChangePoint,
    CUSUMDetector,
    CUSUMResult,
    MMDResult,
    PSIResult,
    WassersteinResult,
    compute_mmd,
    compute_psi,
    compute_wasserstein,
    detect_change_points,
)
from backend.core.llm import (
    HallucinationScorer,
    PromptDriftDetector,
    RAGEvaluator,
)
from backend.core.performance import (
    AsyncBatchProcessor,
    BatchProcessor,
    ComputationEngine,
    TTLCache,
)
from backend.core.realtime import (
    Alert,
    AlertEngine,
    AlertSeverity,
    AnomalyRule,
    StreamingStats,
    ThresholdRule,
    TrendRule,
)

__all__ = [
    # Drift detection
    "compute_psi",
    "compute_mmd",
    "compute_wasserstein",
    "detect_change_points",
    "CUSUMDetector",
    "PSIResult",
    "MMDResult",
    "WassersteinResult",
    "CUSUMResult",
    "ChangePoint",
    "BucketMethod",
    # LLM evaluation
    "HallucinationScorer",
    "PromptDriftDetector",
    "RAGEvaluator",
    # Real-time
    "StreamingStats",
    "AlertEngine",
    "Alert",
    "AlertSeverity",
    "ThresholdRule",
    "AnomalyRule",
    "TrendRule",
    # Performance
    "ComputationEngine",
    "TTLCache",
    "BatchProcessor",
    "AsyncBatchProcessor",
]
