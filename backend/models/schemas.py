"""Pydantic schemas for API request / response validation."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


# ── Mixins ───────────────────────────────────────────────────────────────

class TimestampSchema(BaseModel):
    created_at: datetime
    updated_at: datetime


# ── Auth ─────────────────────────────────────────────────────────────────

class UserRegister(BaseModel):
    email: EmailStr
    username: str = Field(min_length=3, max_length=150)
    password: str = Field(min_length=8, max_length=128)
    full_name: Optional[str] = Field(default=None, max_length=300)


class UserLogin(BaseModel):
    username: str
    password: str


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class TokenRefresh(BaseModel):
    refresh_token: str


class UserResponse(TimestampSchema):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    username: str
    full_name: Optional[str] = None
    is_active: bool
    is_superuser: bool


# ── Project ──────────────────────────────────────────────────────────────

class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=300)
    description: Optional[str] = None
    config: Optional[Dict[str, Any]] = None


class ProjectUpdate(BaseModel):
    name: Optional[str] = Field(default=None, max_length=300)
    description: Optional[str] = None
    config: Optional[Dict[str, Any]] = None
    is_archived: Optional[bool] = None


class ProjectResponse(TimestampSchema):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    description: Optional[str] = None
    owner_id: uuid.UUID
    config: Optional[Dict[str, Any]] = None
    is_archived: bool


class ProjectListResponse(BaseModel):
    items: List[ProjectResponse]
    total: int


# ── Report ───────────────────────────────────────────────────────────────

class ReportCreate(BaseModel):
    project_id: uuid.UUID
    title: str = Field(min_length=1, max_length=500)
    report_type: str = Field(pattern="^(data_quality|drift|performance|llm)$")
    parameters: Optional[Dict[str, Any]] = None


class ReportResponse(TimestampSchema):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    project_id: uuid.UUID
    title: str
    report_type: str
    status: str
    parameters: Optional[Dict[str, Any]] = None
    result_payload: Optional[Dict[str, Any]] = None
    error_message: Optional[str] = None


class ReportListResponse(BaseModel):
    items: List[ReportResponse]
    total: int


class ReportExport(BaseModel):
    format: str = Field(default="json", pattern="^(json|html|pdf)$")


# ── Drift ────────────────────────────────────────────────────────────────

class DriftAnalysisRequest(BaseModel):
    project_id: uuid.UUID
    feature_name: str = Field(min_length=1, max_length=300)
    drift_method: str = Field(default="ks", pattern="^(ks|psi|kl_divergence|wasserstein|chi_squared|jensen_shannon)$")
    reference_data: List[float]
    current_data: List[float]
    threshold: Optional[float] = None

    @field_validator("reference_data", "current_data")
    @classmethod
    def data_must_not_be_empty(cls, v: List[float]) -> List[float]:
        if len(v) < 2:
            raise ValueError("Data must contain at least 2 values")
        return v


class DriftResultResponse(TimestampSchema):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    project_id: uuid.UUID
    feature_name: str
    drift_method: str
    drift_score: float
    is_drifted: bool
    threshold: float
    reference_distribution: Optional[Dict[str, Any]] = None
    current_distribution: Optional[Dict[str, Any]] = None
    details: Optional[Dict[str, Any]] = None
    timestamp: datetime


class DriftResultListResponse(BaseModel):
    items: List[DriftResultResponse]
    total: int


class DistributionCompareRequest(BaseModel):
    reference_data: List[float]
    current_data: List[float]
    bins: int = Field(default=20, ge=5, le=500)


class DistributionCompareResponse(BaseModel):
    reference_histogram: Dict[str, Any]
    current_histogram: Dict[str, Any]
    statistics: Dict[str, Any]


# ── LLM ──────────────────────────────────────────────────────────────────

class LLMEvalRequest(BaseModel):
    project_id: uuid.UUID
    eval_type: str = Field(
        pattern="^(hallucination|rag_eval|prompt_drift|response_quality)$"
    )
    prompt: Optional[str] = None
    response: str
    context: Optional[str] = None
    ground_truth: Optional[str] = None


class LLMEvalResponse(TimestampSchema):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    project_id: uuid.UUID
    eval_type: str
    prompt: Optional[str] = None
    response: Optional[str] = None
    context: Optional[str] = None
    ground_truth: Optional[str] = None
    score: float
    passed: bool
    details: Optional[Dict[str, Any]] = None


class LLMEvalListResponse(BaseModel):
    items: List[LLMEvalResponse]
    total: int


class HallucinationCheckRequest(BaseModel):
    project_id: uuid.UUID
    prompt: str
    response: str
    context: Optional[str] = None


class RAGEvalRequest(BaseModel):
    project_id: uuid.UUID
    query: str
    response: str
    retrieved_contexts: List[str]
    ground_truth: Optional[str] = None


class PromptDriftRequest(BaseModel):
    project_id: uuid.UUID
    reference_prompts: List[str]
    current_prompts: List[str]


class PromptDriftResponse(BaseModel):
    drift_score: float
    is_drifted: bool
    details: Dict[str, Any]


# ── Alert ────────────────────────────────────────────────────────────────

class AlertCreate(BaseModel):
    project_id: uuid.UUID
    name: str = Field(min_length=1, max_length=300)
    description: Optional[str] = None
    metric: str = Field(min_length=1, max_length=200)
    condition: str = Field(pattern="^(gt|gte|lt|lte|eq|neq)$")
    threshold_value: float
    severity: str = Field(default="warning", pattern="^(info|warning|critical)$")
    notification_channels: Optional[Dict[str, Any]] = None


class AlertUpdate(BaseModel):
    name: Optional[str] = Field(default=None, max_length=300)
    description: Optional[str] = None
    metric: Optional[str] = Field(default=None, max_length=200)
    condition: Optional[str] = Field(default=None, pattern="^(gt|gte|lt|lte|eq|neq)$")
    threshold_value: Optional[float] = None
    severity: Optional[str] = Field(default=None, pattern="^(info|warning|critical)$")
    status: Optional[str] = Field(
        default=None, pattern="^(active|triggered|acknowledged|resolved|disabled)$"
    )
    notification_channels: Optional[Dict[str, Any]] = None


class AlertResponse(TimestampSchema):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    project_id: uuid.UUID
    owner_id: uuid.UUID
    name: str
    description: Optional[str] = None
    metric: str
    condition: str
    threshold_value: float
    severity: str
    status: str
    last_triggered_at: Optional[datetime] = None
    notification_channels: Optional[Dict[str, Any]] = None


class AlertListResponse(BaseModel):
    items: List[AlertResponse]
    total: int


class AlertAcknowledge(BaseModel):
    note: Optional[str] = None


# ── Plugin ───────────────────────────────────────────────────────────────

class PluginRegister(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    version: str = Field(min_length=1, max_length=50)
    description: Optional[str] = None
    plugin_type: str = Field(pattern="^(metric|detector|exporter|notifier)$")
    module_path: str = Field(min_length=1, max_length=500)
    entry_point: str = Field(min_length=1, max_length=200)
    config: Optional[Dict[str, Any]] = None


class PluginResponse(TimestampSchema):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    version: str
    description: Optional[str] = None
    plugin_type: str
    module_path: str
    entry_point: str
    config: Optional[Dict[str, Any]] = None
    is_enabled: bool


class PluginListResponse(BaseModel):
    items: List[PluginResponse]
    total: int


# ── Job Schedule ─────────────────────────────────────────────────────────

class JobScheduleCreate(BaseModel):
    project_id: uuid.UUID
    name: str = Field(min_length=1, max_length=300)
    job_type: str = Field(pattern="^(drift_check|data_quality|llm_eval|report_gen)$")
    cron_expression: Optional[str] = None
    interval_seconds: Optional[int] = Field(default=None, ge=60)
    parameters: Optional[Dict[str, Any]] = None


class JobScheduleResponse(TimestampSchema):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    project_id: uuid.UUID
    name: str
    job_type: str
    cron_expression: Optional[str] = None
    interval_seconds: Optional[int] = None
    parameters: Optional[Dict[str, Any]] = None
    is_active: bool
    last_run_at: Optional[datetime] = None
    next_run_at: Optional[datetime] = None
    last_status: Optional[str] = None
    last_error: Optional[str] = None


# ── WebSocket ────────────────────────────────────────────────────────────

class WSMessage(BaseModel):
    event: str
    data: Dict[str, Any]
    timestamp: Optional[datetime] = None


# ── Generic ──────────────────────────────────────────────────────────────

class HealthResponse(BaseModel):
    status: str = "ok"
    version: str
    environment: str


class ErrorResponse(BaseModel):
    detail: str
    code: Optional[str] = None
