"""LLM monitoring and evaluation modules."""

from backend.core.llm.hallucination import (
    EntityVerificationResult,
    FactualConsistencyResult,
    HallucinationScore,
    HallucinationScorer,
    HallucinationSeverity,
)
from backend.core.llm.prompt_drift import (
    DriftLevel,
    EmbeddingDriftResult,
    PromptDriftDetector,
    PromptDriftResult,
    TokenDriftResult,
)
from backend.core.llm.rag_eval import (
    AnswerFaithfulnessResult,
    AnswerRelevanceResult,
    ContextRelevanceResult,
    QualityLevel,
    RAGEvalResult,
    RAGEvaluator,
)

__all__ = [
    # Hallucination
    "HallucinationScorer",
    "HallucinationScore",
    "HallucinationSeverity",
    "EntityVerificationResult",
    "FactualConsistencyResult",
    # Prompt drift
    "PromptDriftDetector",
    "PromptDriftResult",
    "EmbeddingDriftResult",
    "TokenDriftResult",
    "DriftLevel",
    # RAG evaluation
    "RAGEvaluator",
    "RAGEvalResult",
    "ContextRelevanceResult",
    "AnswerFaithfulnessResult",
    "AnswerRelevanceResult",
    "QualityLevel",
]
