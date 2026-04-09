"""Route module exports."""

from backend.api.routes.alerts import router as alerts_router
from backend.api.routes.auth import router as auth_router
from backend.api.routes.drift import router as drift_router
from backend.api.routes.llm import router as llm_router
from backend.api.routes.projects import router as projects_router
from backend.api.routes.reports import router as reports_router
from backend.api.routes.websocket import router as websocket_router

__all__ = [
    "alerts_router",
    "auth_router",
    "drift_router",
    "llm_router",
    "projects_router",
    "reports_router",
    "websocket_router",
]
