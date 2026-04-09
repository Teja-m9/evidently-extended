"""WebSocket endpoint for real-time metric streaming."""

from __future__ import annotations

import asyncio
import json
import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, Set

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from jose import JWTError, jwt

from backend.config import settings

logger = logging.getLogger(__name__)

router = APIRouter(tags=["WebSocket"])


# ── Connection Manager ───────────────────────────────────────────────────

class ConnectionManager:
    """Manages active WebSocket connections, grouped by channel (project_id)."""

    def __init__(self) -> None:
        # channel -> set of websockets
        self._channels: Dict[str, Set[WebSocket]] = {}
        self._user_map: Dict[WebSocket, str] = {}

    async def connect(self, websocket: WebSocket, channel: str, user_id: str) -> None:
        await websocket.accept()
        self._channels.setdefault(channel, set()).add(websocket)
        self._user_map[websocket] = user_id
        logger.info("WS connected: user=%s channel=%s", user_id, channel)

    def disconnect(self, websocket: WebSocket, channel: str) -> None:
        conns = self._channels.get(channel)
        if conns:
            conns.discard(websocket)
            if not conns:
                del self._channels[channel]
        self._user_map.pop(websocket, None)
        logger.info("WS disconnected: channel=%s", channel)

    async def broadcast(self, channel: str, message: Dict[str, Any]) -> None:
        conns = self._channels.get(channel, set()).copy()
        payload = json.dumps(message)
        for ws in conns:
            try:
                await ws.send_text(payload)
            except Exception:
                self.disconnect(ws, channel)

    async def send_personal(self, websocket: WebSocket, message: Dict[str, Any]) -> None:
        await websocket.send_text(json.dumps(message))

    @property
    def active_connections(self) -> int:
        return sum(len(c) for c in self._channels.values())

    @property
    def active_channels(self) -> list[str]:
        return list(self._channels.keys())


manager = ConnectionManager()


# ── Auth helper ──────────────────────────────────────────────────────────

def _authenticate_ws_token(token: str) -> str | None:
    """Validate a JWT token and return the user_id (sub claim) or None."""
    try:
        payload = jwt.decode(
            token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm]
        )
        if payload.get("type") != "access":
            return None
        return payload.get("sub")
    except JWTError:
        return None


# ── WebSocket Route ──────────────────────────────────────────────────────

@router.websocket("/ws/{channel}")
async def websocket_endpoint(websocket: WebSocket, channel: str) -> None:
    """Real-time metric streaming WebSocket.

    Connection flow:
    1. Client connects to /ws/{channel}?token=<jwt>
    2. Server validates JWT from query param
    3. On success the connection is accepted and added to the channel
    4. Server sends heartbeats and metric events
    5. Client can send JSON messages to request specific metric streams
    """
    # Authenticate via query param
    token = websocket.query_params.get("token")
    if not token:
        await websocket.close(code=4001, reason="Missing authentication token")
        return

    user_id = _authenticate_ws_token(token)
    if user_id is None:
        await websocket.close(code=4003, reason="Invalid or expired token")
        return

    await manager.connect(websocket, channel, user_id)

    # Start heartbeat task
    heartbeat_task = asyncio.create_task(_heartbeat(websocket, channel))

    try:
        while True:
            raw = await websocket.receive_text()
            try:
                message = json.loads(raw)
            except json.JSONDecodeError:
                await manager.send_personal(
                    websocket,
                    {"event": "error", "data": {"message": "Invalid JSON"}},
                )
                continue

            event = message.get("event", "")

            if event == "subscribe":
                # Client subscribes to a sub-channel / metric type
                await manager.send_personal(
                    websocket,
                    {
                        "event": "subscribed",
                        "data": {"channel": channel, "filter": message.get("data", {})},
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                    },
                )

            elif event == "ping":
                await manager.send_personal(
                    websocket,
                    {
                        "event": "pong",
                        "data": {},
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                    },
                )

            else:
                # Echo unknown events back for debugging
                await manager.send_personal(
                    websocket,
                    {
                        "event": "ack",
                        "data": {"original_event": event},
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                    },
                )

    except WebSocketDisconnect:
        pass
    except Exception as exc:
        logger.exception("WebSocket error: %s", exc)
    finally:
        heartbeat_task.cancel()
        manager.disconnect(websocket, channel)


async def _heartbeat(websocket: WebSocket, channel: str) -> None:
    """Send periodic heartbeats to keep the connection alive."""
    interval = settings.ws_heartbeat_interval
    try:
        while True:
            await asyncio.sleep(interval)
            await manager.send_personal(
                websocket,
                {
                    "event": "heartbeat",
                    "data": {
                        "active_connections": manager.active_connections,
                        "channel": channel,
                    },
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                },
            )
    except asyncio.CancelledError:
        pass
    except Exception:
        pass


# ── Public API for broadcasting from other services ──────────────────────

async def broadcast_metric(channel: str, metric_name: str, value: float, metadata: Dict[str, Any] | None = None) -> None:
    """Broadcast a metric update to all subscribers of a channel."""
    await manager.broadcast(
        channel,
        {
            "event": "metric_update",
            "data": {
                "metric": metric_name,
                "value": value,
                "metadata": metadata or {},
            },
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    )


async def broadcast_alert(channel: str, alert_data: Dict[str, Any]) -> None:
    """Broadcast an alert event to all subscribers of a channel."""
    await manager.broadcast(
        channel,
        {
            "event": "alert_triggered",
            "data": alert_data,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    )
