"""Alert management routes: CRUD rules, list triggered alerts, acknowledge."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api.middleware.auth import get_current_user
from backend.models.database import Alert, Project, User, get_db
from backend.models.schemas import (
    AlertAcknowledge,
    AlertCreate,
    AlertListResponse,
    AlertResponse,
    AlertUpdate,
)

router = APIRouter(prefix="/alerts", tags=["Alerts"])


# ── Helpers ──────────────────────────────────────────────────────────────

async def _verify_project(db: AsyncSession, project_id: uuid.UUID, owner_id: uuid.UUID) -> None:
    result = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == owner_id)
    )
    if result.scalar_one_or_none() is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")


async def _get_alert(
    db: AsyncSession, alert_id: uuid.UUID, owner_id: uuid.UUID
) -> Alert:
    result = await db.execute(
        select(Alert).where(Alert.id == alert_id, Alert.owner_id == owner_id)
    )
    alert = result.scalar_one_or_none()
    if alert is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")
    return alert


# ── Routes ───────────────────────────────────────────────────────────────

@router.post(
    "",
    response_model=AlertResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create an alert rule",
)
async def create_alert(
    body: AlertCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Alert:
    await _verify_project(db, body.project_id, current_user.id)

    alert = Alert(
        project_id=body.project_id,
        owner_id=current_user.id,
        name=body.name,
        description=body.description,
        metric=body.metric,
        condition=body.condition,
        threshold_value=body.threshold_value,
        severity=body.severity,
        notification_channels=body.notification_channels,
    )
    db.add(alert)
    await db.flush()
    await db.refresh(alert)
    return alert


@router.get(
    "",
    response_model=AlertListResponse,
    summary="List alerts (optionally filter by project or status)",
)
async def list_alerts(
    project_id: Optional[uuid.UUID] = Query(None),
    alert_status: Optional[str] = Query(None, alias="status"),
    severity: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AlertListResponse:
    base_q = select(Alert).where(Alert.owner_id == current_user.id)
    if project_id:
        base_q = base_q.where(Alert.project_id == project_id)
    if alert_status:
        base_q = base_q.where(Alert.status == alert_status)
    if severity:
        base_q = base_q.where(Alert.severity == severity)

    total_result = await db.execute(
        select(func.count()).select_from(base_q.subquery())
    )
    total = total_result.scalar_one()

    rows = await db.execute(
        base_q.order_by(Alert.created_at.desc()).offset(skip).limit(limit)
    )
    items = list(rows.scalars().all())

    return AlertListResponse(items=items, total=total)


@router.get(
    "/triggered",
    response_model=AlertListResponse,
    summary="List only triggered alerts",
)
async def list_triggered_alerts(
    project_id: Optional[uuid.UUID] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AlertListResponse:
    base_q = select(Alert).where(
        Alert.owner_id == current_user.id,
        Alert.status == "triggered",
    )
    if project_id:
        base_q = base_q.where(Alert.project_id == project_id)

    total_result = await db.execute(
        select(func.count()).select_from(base_q.subquery())
    )
    total = total_result.scalar_one()

    rows = await db.execute(
        base_q.order_by(Alert.last_triggered_at.desc().nullslast()).offset(skip).limit(limit)
    )
    items = list(rows.scalars().all())

    return AlertListResponse(items=items, total=total)


@router.get(
    "/{alert_id}",
    response_model=AlertResponse,
    summary="Get a single alert",
)
async def get_alert(
    alert_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Alert:
    return await _get_alert(db, alert_id, current_user.id)


@router.patch(
    "/{alert_id}",
    response_model=AlertResponse,
    summary="Update an alert rule",
)
async def update_alert(
    alert_id: uuid.UUID,
    body: AlertUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Alert:
    alert = await _get_alert(db, alert_id, current_user.id)

    update_data = body.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(alert, field, value)

    await db.flush()
    await db.refresh(alert)
    return alert


@router.post(
    "/{alert_id}/acknowledge",
    response_model=AlertResponse,
    summary="Acknowledge a triggered alert",
)
async def acknowledge_alert(
    alert_id: uuid.UUID,
    body: AlertAcknowledge,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Alert:
    alert = await _get_alert(db, alert_id, current_user.id)

    if alert.status != "triggered":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot acknowledge an alert with status '{alert.status}'; must be 'triggered'",
        )

    alert.status = "acknowledged"
    if body.note:
        channels = alert.notification_channels or {}
        ack_notes = channels.get("acknowledgement_notes", [])
        ack_notes.append(
            {
                "note": body.note,
                "acknowledged_by": str(current_user.id),
                "acknowledged_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        channels["acknowledgement_notes"] = ack_notes
        alert.notification_channels = channels

    await db.flush()
    await db.refresh(alert)
    return alert


@router.delete(
    "/{alert_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete an alert rule",
)
async def delete_alert(
    alert_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    alert = await _get_alert(db, alert_id, current_user.id)
    await db.delete(alert)
    await db.flush()
