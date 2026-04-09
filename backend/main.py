"""FastAPI application entry point with all routes, middleware, CORS, and lifespan events."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from typing import AsyncGenerator

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from backend.config import settings
from backend.models.database import dispose_engine, init_db
from backend.models.schemas import ErrorResponse, HealthResponse
from backend.services.job_scheduler import register_default_handlers, scheduler
from backend.services.plugin_registry import initialize_plugins, registry

# ── Logging ──────────────────────────────────────────────────────────────

logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)


# ── Lifespan ─────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Startup and shutdown events."""
    logger.info("Starting %s v%s [%s]", settings.app_name, settings.app_version, settings.environment)

    # Initialize database tables (dev convenience; use Alembic in production)
    try:
        await init_db()
        logger.info("Database tables created / verified")
    except Exception:
        logger.warning("Could not initialize database (is PostgreSQL running?)")

    # Load plugins
    await initialize_plugins()

    # Start the background job scheduler
    register_default_handlers()
    await scheduler.start()

    yield

    # Shutdown
    await scheduler.stop()
    registry.teardown_all()
    await dispose_engine()
    logger.info("Application shut down gracefully")


# ── App Factory ──────────────────────────────────────────────────────────

def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Observo - ML & LLM monitoring platform with drift detection, LLM evaluation, alerting, and plugin support.",
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )

    # ── CORS ─────────────────────────────────────────────────────────
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=settings.cors_allow_credentials,
        allow_methods=settings.cors_allow_methods,
        allow_headers=settings.cors_allow_headers,
    )

    # ── Global Exception Handler ─────────────────────────────────────
    @app.exception_handler(Exception)
    async def global_exception_handler(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled exception on %s %s", request.method, request.url.path)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=ErrorResponse(
                detail="An internal server error occurred",
                code="INTERNAL_ERROR",
            ).model_dump(),
        )

    # ── Health Check ─────────────────────────────────────────────────
    @app.get(
        "/health",
        response_model=HealthResponse,
        tags=["Health"],
        summary="Application health check",
    )
    async def health() -> HealthResponse:
        return HealthResponse(
            status="ok",
            version=settings.app_version,
            environment=settings.environment,
        )

    # ── Include Routers ──────────────────────────────────────────────
    from backend.api.routes.auth import router as auth_router
    from backend.api.routes.projects import router as projects_router
    from backend.api.routes.drift import router as drift_router
    from backend.api.routes.llm import router as llm_router
    from backend.api.routes.reports import router as reports_router
    from backend.api.routes.alerts import router as alerts_router
    from backend.api.routes.websocket import router as websocket_router

    api_prefix = "/api/v1"
    app.include_router(auth_router, prefix=api_prefix)
    app.include_router(projects_router, prefix=api_prefix)
    app.include_router(drift_router, prefix=api_prefix)
    app.include_router(llm_router, prefix=api_prefix)
    app.include_router(reports_router, prefix=api_prefix)
    app.include_router(alerts_router, prefix=api_prefix)
    app.include_router(websocket_router)  # WebSocket at root /ws/{channel}

    return app


app = create_app()
