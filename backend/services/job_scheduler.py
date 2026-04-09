"""Background job scheduler for periodic monitoring tasks using asyncio."""

from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Coroutine, Dict, List, Optional

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from backend.config import settings
from backend.models.database import JobSchedule, async_session_factory

logger = logging.getLogger(__name__)

# Type alias for async job handlers
JobHandler = Callable[[Dict[str, Any]], Coroutine[Any, Any, None]]


class JobScheduler:
    """Lightweight asyncio-based scheduler that runs periodic monitoring jobs.

    Usage:
        scheduler = JobScheduler()
        scheduler.register_handler("drift_check", my_drift_check_handler)
        await scheduler.start()   # called during app lifespan startup
        await scheduler.stop()    # called during app lifespan shutdown
    """

    def __init__(self) -> None:
        self._handlers: Dict[str, JobHandler] = {}
        self._running = False
        self._task: Optional[asyncio.Task[None]] = None
        self._poll_interval: int = 15  # seconds between schedule checks

    # ── Handler Registration ─────────────────────────────────────────────

    def register_handler(self, job_type: str, handler: JobHandler) -> None:
        """Register an async handler for a given job_type."""
        self._handlers[job_type] = handler
        logger.info("Registered job handler for type '%s'", job_type)

    # ── Lifecycle ────────────────────────────────────────────────────────

    async def start(self) -> None:
        """Start the scheduler loop."""
        if not settings.scheduler_enabled:
            logger.info("Scheduler is disabled via configuration")
            return
        if self._running:
            logger.warning("Scheduler is already running")
            return

        self._running = True
        self._task = asyncio.create_task(self._loop(), name="job_scheduler")
        logger.info("Job scheduler started (poll every %ds)", self._poll_interval)

    async def stop(self) -> None:
        """Gracefully stop the scheduler."""
        self._running = False
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None
        logger.info("Job scheduler stopped")

    # ── Main Loop ────────────────────────────────────────────────────────

    async def _loop(self) -> None:
        while self._running:
            try:
                await self._tick()
            except asyncio.CancelledError:
                break
            except Exception:
                logger.exception("Scheduler tick failed")
            await asyncio.sleep(self._poll_interval)

    async def _tick(self) -> None:
        """Single scheduler tick: find due jobs and execute them."""
        now = datetime.now(timezone.utc)

        async with async_session_factory() as session:
            result = await session.execute(
                select(JobSchedule).where(
                    JobSchedule.is_active == True,  # noqa: E712
                    JobSchedule.next_run_at <= now,
                )
            )
            due_jobs: List[JobSchedule] = list(result.scalars().all())

        for job in due_jobs:
            asyncio.create_task(self._execute_job(job), name=f"job_{job.id}")

    async def _execute_job(self, job: JobSchedule) -> None:
        """Execute a single job and update its schedule in the database."""
        handler = self._handlers.get(job.job_type)
        now = datetime.now(timezone.utc)

        async with async_session_factory() as session:
            try:
                if handler is None:
                    raise RuntimeError(f"No handler registered for job type '{job.job_type}'")

                logger.info("Executing job %s (type=%s, project=%s)", job.id, job.job_type, job.project_id)
                params = job.parameters or {}
                params["project_id"] = str(job.project_id)
                params["job_id"] = str(job.id)

                await handler(params)

                # Update job record on success
                next_run = self._compute_next_run(job, now)
                await session.execute(
                    update(JobSchedule)
                    .where(JobSchedule.id == job.id)
                    .values(
                        last_run_at=now,
                        next_run_at=next_run,
                        last_status="success",
                        last_error=None,
                    )
                )
                await session.commit()
                logger.info("Job %s completed successfully, next run at %s", job.id, next_run)

            except Exception as exc:
                logger.exception("Job %s failed: %s", job.id, exc)
                next_run = self._compute_next_run(job, now)
                await session.execute(
                    update(JobSchedule)
                    .where(JobSchedule.id == job.id)
                    .values(
                        last_run_at=now,
                        next_run_at=next_run,
                        last_status="failed",
                        last_error=str(exc)[:2000],
                    )
                )
                await session.commit()

    @staticmethod
    def _compute_next_run(job: JobSchedule, now: datetime) -> datetime:
        """Compute next_run_at based on interval_seconds or cron_expression."""
        if job.interval_seconds:
            return now + timedelta(seconds=job.interval_seconds)
        # For cron_expression support a simple fallback to default interval
        return now + timedelta(seconds=settings.scheduler_default_interval_seconds)


# ── Singleton ────────────────────────────────────────────────────────────

scheduler = JobScheduler()


# ── Built-in Job Handlers ────────────────────────────────────────────────

async def _drift_check_handler(params: Dict[str, Any]) -> None:
    """Placeholder drift check job. Override with real logic."""
    logger.info("Running drift check for project %s", params.get("project_id"))


async def _data_quality_handler(params: Dict[str, Any]) -> None:
    """Placeholder data quality job."""
    logger.info("Running data quality check for project %s", params.get("project_id"))


async def _llm_eval_handler(params: Dict[str, Any]) -> None:
    """Placeholder LLM evaluation job."""
    logger.info("Running LLM evaluation for project %s", params.get("project_id"))


async def _report_gen_handler(params: Dict[str, Any]) -> None:
    """Placeholder report generation job."""
    logger.info("Running report generation for project %s", params.get("project_id"))


def register_default_handlers() -> None:
    """Register the built-in handlers on the global scheduler instance."""
    scheduler.register_handler("drift_check", _drift_check_handler)
    scheduler.register_handler("data_quality", _data_quality_handler)
    scheduler.register_handler("llm_eval", _llm_eval_handler)
    scheduler.register_handler("report_gen", _report_gen_handler)
