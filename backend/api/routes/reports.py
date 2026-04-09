"""Report generation routes: create, list, get, export."""

from __future__ import annotations

import json
import uuid
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import JSONResponse, Response
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api.middleware.auth import get_current_user
from backend.models.database import DriftResult, LLMEvaluation, Project, Report, User, get_db
from backend.models.schemas import (
    ReportCreate,
    ReportExport,
    ReportListResponse,
    ReportResponse,
)

router = APIRouter(prefix="/reports", tags=["Reports"])


# ── Report Generation Logic ─────────────────────────────────────────────

async def _generate_report_payload(
    db: AsyncSession, report: Report
) -> dict:
    """Build the report payload based on report type.

    In a production system this would call the Observo core analysis engine.
    Here we aggregate existing results from the database.
    """
    project_id = report.project_id
    payload: dict = {"report_type": report.report_type, "sections": []}

    if report.report_type in ("drift", "data_quality"):
        rows = await db.execute(
            select(DriftResult)
            .where(DriftResult.project_id == project_id)
            .order_by(DriftResult.timestamp.desc())
            .limit(100)
        )
        drift_items = rows.scalars().all()
        drifted_count = sum(1 for d in drift_items if d.is_drifted)
        payload["sections"].append(
            {
                "title": "Drift Summary",
                "total_features_checked": len(drift_items),
                "drifted_features": drifted_count,
                "drift_ratio": round(drifted_count / max(len(drift_items), 1), 4),
                "results": [
                    {
                        "feature": d.feature_name,
                        "method": d.drift_method,
                        "score": d.drift_score,
                        "is_drifted": d.is_drifted,
                    }
                    for d in drift_items
                ],
            }
        )

    elif report.report_type == "llm":
        rows = await db.execute(
            select(LLMEvaluation)
            .where(LLMEvaluation.project_id == project_id)
            .order_by(LLMEvaluation.created_at.desc())
            .limit(100)
        )
        eval_items = rows.scalars().all()
        passed_count = sum(1 for e in eval_items if e.passed)
        payload["sections"].append(
            {
                "title": "LLM Evaluation Summary",
                "total_evaluations": len(eval_items),
                "passed": passed_count,
                "failed": len(eval_items) - passed_count,
                "pass_rate": round(passed_count / max(len(eval_items), 1), 4),
                "evaluations": [
                    {
                        "eval_type": e.eval_type,
                        "score": e.score,
                        "passed": e.passed,
                    }
                    for e in eval_items
                ],
            }
        )

    elif report.report_type == "performance":
        payload["sections"].append(
            {
                "title": "Performance Overview",
                "note": "Performance metrics will be populated by the monitoring pipeline.",
            }
        )

    return payload


# ── Routes ───────────────────────────────────────────────────────────────

@router.post(
    "",
    response_model=ReportResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create and generate a report",
)
async def create_report(
    body: ReportCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Report:
    # Verify project
    proj_result = await db.execute(
        select(Project).where(
            Project.id == body.project_id, Project.owner_id == current_user.id
        )
    )
    if proj_result.scalar_one_or_none() is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    report = Report(
        project_id=body.project_id,
        title=body.title,
        report_type=body.report_type,
        parameters=body.parameters,
        status="running",
    )
    db.add(report)
    await db.flush()
    await db.refresh(report)

    # Generate report synchronously for now (could be a background task)
    try:
        payload = await _generate_report_payload(db, report)
        report.result_payload = payload
        report.status = "completed"
    except Exception as exc:
        report.status = "failed"
        report.error_message = str(exc)

    await db.flush()
    await db.refresh(report)
    return report


@router.get(
    "",
    response_model=ReportListResponse,
    summary="List reports for a project",
)
async def list_reports(
    project_id: uuid.UUID = Query(...),
    report_type: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReportListResponse:
    # Verify project
    proj_result = await db.execute(
        select(Project).where(
            Project.id == project_id, Project.owner_id == current_user.id
        )
    )
    if proj_result.scalar_one_or_none() is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    base_q = select(Report).where(Report.project_id == project_id)
    if report_type:
        base_q = base_q.where(Report.report_type == report_type)
    if status_filter:
        base_q = base_q.where(Report.status == status_filter)

    total_result = await db.execute(
        select(func.count()).select_from(base_q.subquery())
    )
    total = total_result.scalar_one()

    rows = await db.execute(
        base_q.order_by(Report.created_at.desc()).offset(skip).limit(limit)
    )
    items = list(rows.scalars().all())

    return ReportListResponse(items=items, total=total)


@router.get(
    "/{report_id}",
    response_model=ReportResponse,
    summary="Get a single report",
)
async def get_report(
    report_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Report:
    result = await db.execute(select(Report).where(Report.id == report_id))
    report = result.scalar_one_or_none()
    if report is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")

    # Verify ownership
    proj_result = await db.execute(
        select(Project).where(
            Project.id == report.project_id, Project.owner_id == current_user.id
        )
    )
    if proj_result.scalar_one_or_none() is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")

    return report


@router.post(
    "/{report_id}/export",
    summary="Export a report in the requested format",
)
async def export_report(
    report_id: uuid.UUID,
    body: ReportExport,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    result = await db.execute(select(Report).where(Report.id == report_id))
    report = result.scalar_one_or_none()
    if report is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")

    # Verify ownership
    proj_result = await db.execute(
        select(Project).where(
            Project.id == report.project_id, Project.owner_id == current_user.id
        )
    )
    if proj_result.scalar_one_or_none() is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")

    if report.status != "completed" or report.result_payload is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Report is not completed yet or has no payload",
        )

    if body.format == "json":
        return JSONResponse(
            content=report.result_payload,
            headers={
                "Content-Disposition": f'attachment; filename="report_{report_id}.json"'
            },
        )

    if body.format == "html":
        html = _render_html_report(report)
        return Response(
            content=html,
            media_type="text/html",
            headers={
                "Content-Disposition": f'attachment; filename="report_{report_id}.html"'
            },
        )

    # PDF placeholder
    raise HTTPException(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        detail="PDF export is not yet implemented; use json or html",
    )


def _render_html_report(report: Report) -> str:
    """Render a simple HTML representation of a report."""
    sections_html = ""
    if report.result_payload and "sections" in report.result_payload:
        for section in report.result_payload["sections"]:
            title = section.get("title", "Section")
            section_copy = {k: v for k, v in section.items() if k != "title"}
            sections_html += f"<h2>{title}</h2><pre>{json.dumps(section_copy, indent=2)}</pre>"

    return f"""<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>{report.title}</title>
<style>
  body {{ font-family: system-ui, sans-serif; max-width: 960px; margin: 2rem auto; padding: 0 1rem; }}
  pre {{ background: #f4f4f4; padding: 1rem; border-radius: 4px; overflow-x: auto; }}
  h1 {{ border-bottom: 2px solid #333; padding-bottom: .5rem; }}
</style></head>
<body>
<h1>{report.title}</h1>
<p><strong>Type:</strong> {report.report_type} | <strong>Status:</strong> {report.status}</p>
{sections_html}
</body></html>"""
