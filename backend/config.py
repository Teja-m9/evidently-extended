"""Application configuration using pydantic-settings."""

from __future__ import annotations

import secrets
from typing import List

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Central configuration loaded from environment variables / .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # ── Application ──────────────────────────────────────────────────────
    app_name: str = "Evidently AI Platform"
    app_version: str = "1.0.0"
    debug: bool = False
    environment: str = Field(default="development", pattern="^(development|staging|production)$")
    log_level: str = "INFO"

    # ── Database (PostgreSQL + async) ────────────────────────────────────
    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/evidently"
    database_pool_size: int = 20
    database_max_overflow: int = 10
    database_echo: bool = False

    # ── Redis ────────────────────────────────────────────────────────────
    redis_url: str = "redis://localhost:6379/0"
    redis_ttl_seconds: int = 3600

    # ── JWT / Auth ───────────────────────────────────────────────────────
    jwt_secret_key: str = Field(default_factory=lambda: secrets.token_urlsafe(64))
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = 30
    jwt_refresh_token_expire_days: int = 7

    # ── CORS ─────────────────────────────────────────────────────────────
    cors_origins: List[str] = ["http://localhost:3000", "http://localhost:5173"]
    cors_allow_credentials: bool = True
    cors_allow_methods: List[str] = ["*"]
    cors_allow_headers: List[str] = ["*"]

    # ── External API Keys ────────────────────────────────────────────────
    openai_api_key: str = ""
    anthropic_api_key: str = ""
    evidently_cloud_token: str = ""

    # ── WebSocket ────────────────────────────────────────────────────────
    ws_heartbeat_interval: int = 30

    # ── Scheduler ────────────────────────────────────────────────────────
    scheduler_enabled: bool = True
    scheduler_default_interval_seconds: int = 300

    # ── Plugins ──────────────────────────────────────────────────────────
    plugin_directory: str = "plugins"

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, v: str | List[str]) -> List[str]:
        if isinstance(v, str):
            return [origin.strip() for origin in v.split(",") if origin.strip()]
        return v


settings = Settings()
