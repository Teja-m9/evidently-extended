// =============================================================================
// Evidently Extended - WebSocket Hook for Real-Time Data Streaming
// =============================================================================

"use client";

import { useEffect, useRef, useCallback, useState, useMemo } from "react";
import { io, Socket } from "socket.io-client";
import { getStoredToken, API_BASE_URL } from "@/lib/api";
import type {
  WebSocketMessage,
  WebSocketEventType,
  DriftUpdatePayload,
  AlertTriggeredPayload,
  MetricUpdatePayload,
  ReportCompletedPayload,
  LLMEvalCompletePayload,
  HeartbeatPayload,
  ConnectionStatusPayload,
} from "@/types";

// ── Types ────────────────────────────────────────────────────────────────────

export type ConnectionState = "connecting" | "connected" | "disconnected" | "reconnecting";

interface UseWebSocketOptions {
  /** Auto-connect on mount. Default true. */
  autoConnect?: boolean;
  /** Project IDs to subscribe to. Empty = all projects. */
  projectIds?: string[];
  /** Event types to listen to. Empty = all events. */
  events?: WebSocketEventType[];
  /** Reconnection attempts before giving up. Default 10. */
  maxReconnectAttempts?: number;
  /** Base delay between reconnection attempts in ms. Default 1000. */
  reconnectDelay?: number;
  /** Enable debug logging. Default false. */
  debug?: boolean;
}

interface UseWebSocketReturn {
  /** Current connection state. */
  connectionState: ConnectionState;
  /** Whether the socket is connected. */
  isConnected: boolean;
  /** Last received message of any type. */
  lastMessage: WebSocketMessage | null;
  /** Last drift update payload. */
  lastDriftUpdate: DriftUpdatePayload | null;
  /** Last alert triggered payload. */
  lastAlert: AlertTriggeredPayload | null;
  /** Last metric update payload. */
  lastMetricUpdate: MetricUpdatePayload | null;
  /** Last report completed payload. */
  lastReportComplete: ReportCompletedPayload | null;
  /** Last LLM evaluation payload. */
  lastLLMEval: LLMEvalCompletePayload | null;
  /** Number of reconnection attempts so far. */
  reconnectAttempts: number;
  /** Manually connect the socket. */
  connect: () => void;
  /** Manually disconnect the socket. */
  disconnect: () => void;
  /** Subscribe to specific project updates. */
  subscribeToProject: (projectId: string) => void;
  /** Unsubscribe from a project. */
  unsubscribeFromProject: (projectId: string) => void;
  /** Register a custom event handler. */
  on: <T = unknown>(event: WebSocketEventType, handler: (data: T) => void) => () => void;
  /** Send a message through the socket. */
  emit: (event: string, data: unknown) => void;
}

// ── Hook Implementation ──────────────────────────────────────────────────────

export function useWebSocket(options: UseWebSocketOptions = {}): UseWebSocketReturn {
  const {
    autoConnect = true,
    projectIds = [],
    events = [],
    maxReconnectAttempts = 10,
    reconnectDelay = 1000,
    debug = false,
  } = options;

  const socketRef = useRef<Socket | null>(null);
  const handlersRef = useRef<Map<WebSocketEventType, Set<(data: unknown) => void>>>(new Map());
  const subscribedProjectsRef = useRef<Set<string>>(new Set(projectIds));

  const [connectionState, setConnectionState] = useState<ConnectionState>("disconnected");
  const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null);
  const [lastDriftUpdate, setLastDriftUpdate] = useState<DriftUpdatePayload | null>(null);
  const [lastAlert, setLastAlert] = useState<AlertTriggeredPayload | null>(null);
  const [lastMetricUpdate, setLastMetricUpdate] = useState<MetricUpdatePayload | null>(null);
  const [lastReportComplete, setLastReportComplete] = useState<ReportCompletedPayload | null>(null);
  const [lastLLMEval, setLastLLMEval] = useState<LLMEvalCompletePayload | null>(null);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);

  const log = useCallback(
    (...args: unknown[]) => {
      if (debug) {
        console.log("[WS]", ...args);
      }
    },
    [debug],
  );

  // Process incoming messages and route to the correct state setters / handlers
  const handleMessage = useCallback(
    (message: WebSocketMessage) => {
      log("Received:", message.event, message.data);

      // Filter by project if we have subscriptions
      if (
        subscribedProjectsRef.current.size > 0 &&
        message.project_id &&
        !subscribedProjectsRef.current.has(message.project_id)
      ) {
        return;
      }

      // Filter by event type if specified
      if (events.length > 0 && !events.includes(message.event)) {
        return;
      }

      setLastMessage(message);

      // Route to typed state
      switch (message.event) {
        case "drift_update" as WebSocketEventType:
          setLastDriftUpdate(message.data as DriftUpdatePayload);
          break;
        case "alert_triggered" as WebSocketEventType:
          setLastAlert(message.data as AlertTriggeredPayload);
          break;
        case "metric_update" as WebSocketEventType:
          setLastMetricUpdate(message.data as MetricUpdatePayload);
          break;
        case "report_completed" as WebSocketEventType:
          setLastReportComplete(message.data as ReportCompletedPayload);
          break;
        case "llm_eval_complete" as WebSocketEventType:
          setLastLLMEval(message.data as LLMEvalCompletePayload);
          break;
        case "heartbeat" as WebSocketEventType: {
          const _heartbeat = message.data as HeartbeatPayload;
          log("Heartbeat:", _heartbeat.server_time);
          break;
        }
        default:
          break;
      }

      // Fire custom handlers
      const eventHandlers = handlersRef.current.get(message.event);
      if (eventHandlers) {
        eventHandlers.forEach((handler) => {
          try {
            handler(message.data);
          } catch (err) {
            console.error("[WS] Handler error:", err);
          }
        });
      }
    },
    [events, log],
  );

  // Connect the socket
  const connect = useCallback(() => {
    if (socketRef.current?.connected) {
      log("Already connected");
      return;
    }

    const token = getStoredToken();
    const wsUrl = API_BASE_URL || window.location.origin;

    log("Connecting to", wsUrl);
    setConnectionState("connecting");

    const socket = io(wsUrl, {
      path: "/ws/socket.io",
      transports: ["websocket", "polling"],
      auth: token ? { token } : undefined,
      reconnection: true,
      reconnectionAttempts: maxReconnectAttempts,
      reconnectionDelay: reconnectDelay,
      reconnectionDelayMax: reconnectDelay * 10,
      timeout: 10000,
      autoConnect: true,
    });

    // Connection events
    socket.on("connect", () => {
      log("Connected, id:", socket.id);
      setConnectionState("connected");
      setReconnectAttempts(0);

      // Subscribe to project rooms
      subscribedProjectsRef.current.forEach((projectId) => {
        socket.emit("subscribe", { project_id: projectId });
      });
    });

    socket.on("disconnect", (reason) => {
      log("Disconnected:", reason);
      setConnectionState("disconnected");
    });

    socket.on("connect_error", (error) => {
      log("Connection error:", error.message);
      setConnectionState("reconnecting");
      setReconnectAttempts((prev) => prev + 1);
    });

    socket.io.on("reconnect_attempt", (attempt) => {
      log("Reconnect attempt:", attempt);
      setConnectionState("reconnecting");
      setReconnectAttempts(attempt);
    });

    socket.io.on("reconnect", (attempt) => {
      log("Reconnected after", attempt, "attempts");
      setConnectionState("connected");
      setReconnectAttempts(0);
    });

    socket.io.on("reconnect_failed", () => {
      log("Reconnection failed after max attempts");
      setConnectionState("disconnected");
    });

    // Data events -- the server emits a generic "message" event with typed payloads
    socket.on("message", (data: WebSocketMessage) => {
      handleMessage(data);
    });

    // Also listen for individually named events
    const eventNames: WebSocketEventType[] = [
      "drift_update" as WebSocketEventType,
      "alert_triggered" as WebSocketEventType,
      "report_completed" as WebSocketEventType,
      "metric_update" as WebSocketEventType,
      "llm_eval_complete" as WebSocketEventType,
      "heartbeat" as WebSocketEventType,
    ];

    eventNames.forEach((eventName) => {
      socket.on(eventName, (data: unknown) => {
        const message: WebSocketMessage = {
          event: eventName,
          data,
          timestamp: new Date().toISOString(),
        };
        handleMessage(message);
      });
    });

    socketRef.current = socket;
  }, [handleMessage, log, maxReconnectAttempts, reconnectDelay]);

  // Disconnect
  const disconnect = useCallback(() => {
    if (socketRef.current) {
      log("Disconnecting");
      socketRef.current.disconnect();
      socketRef.current = null;
      setConnectionState("disconnected");
    }
  }, [log]);

  // Subscribe to a project's real-time updates
  const subscribeToProject = useCallback(
    (projectId: string) => {
      subscribedProjectsRef.current.add(projectId);
      if (socketRef.current?.connected) {
        socketRef.current.emit("subscribe", { project_id: projectId });
        log("Subscribed to project:", projectId);
      }
    },
    [log],
  );

  // Unsubscribe from a project
  const unsubscribeFromProject = useCallback(
    (projectId: string) => {
      subscribedProjectsRef.current.delete(projectId);
      if (socketRef.current?.connected) {
        socketRef.current.emit("unsubscribe", { project_id: projectId });
        log("Unsubscribed from project:", projectId);
      }
    },
    [log],
  );

  // Register a custom event handler, returns an unsubscribe function
  const on = useCallback(
    <T = unknown>(event: WebSocketEventType, handler: (data: T) => void): (() => void) => {
      if (!handlersRef.current.has(event)) {
        handlersRef.current.set(event, new Set());
      }
      const wrappedHandler = handler as (data: unknown) => void;
      handlersRef.current.get(event)!.add(wrappedHandler);

      return () => {
        handlersRef.current.get(event)?.delete(wrappedHandler);
      };
    },
    [],
  );

  // Emit a message
  const emit = useCallback(
    (event: string, data: unknown) => {
      if (socketRef.current?.connected) {
        socketRef.current.emit(event, data);
        log("Emitted:", event, data);
      } else {
        console.warn("[WS] Cannot emit, socket not connected");
      }
    },
    [log],
  );

  // Auto-connect on mount
  useEffect(() => {
    if (autoConnect) {
      connect();
    }
    return () => {
      disconnect();
    };
    // Only run on mount/unmount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync project subscriptions when the projectIds prop changes
  useEffect(() => {
    const currentSubs = subscribedProjectsRef.current;
    const newIds = new Set(projectIds);

    // Unsubscribe from removed projects
    currentSubs.forEach((id) => {
      if (!newIds.has(id)) {
        unsubscribeFromProject(id);
      }
    });

    // Subscribe to new projects
    newIds.forEach((id) => {
      if (!currentSubs.has(id)) {
        subscribeToProject(id);
      }
    });
  }, [projectIds, subscribeToProject, unsubscribeFromProject]);

  const isConnected = connectionState === "connected";

  return useMemo(
    () => ({
      connectionState,
      isConnected,
      lastMessage,
      lastDriftUpdate,
      lastAlert,
      lastMetricUpdate,
      lastReportComplete,
      lastLLMEval,
      reconnectAttempts,
      connect,
      disconnect,
      subscribeToProject,
      unsubscribeFromProject,
      on,
      emit,
    }),
    [
      connectionState,
      isConnected,
      lastMessage,
      lastDriftUpdate,
      lastAlert,
      lastMetricUpdate,
      lastReportComplete,
      lastLLMEval,
      reconnectAttempts,
      connect,
      disconnect,
      subscribeToProject,
      unsubscribeFromProject,
      on,
      emit,
    ],
  );
}

// ── Convenience Hooks ────────────────────────────────────────────────────────

/**
 * Subscribe to drift updates for a specific project.
 */
export function useDriftUpdates(projectId: string) {
  return useWebSocket({
    projectIds: [projectId],
    events: ["drift_update" as WebSocketEventType],
  });
}

/**
 * Subscribe to alert notifications across all projects.
 */
export function useAlertNotifications() {
  return useWebSocket({
    events: ["alert_triggered" as WebSocketEventType],
  });
}

/**
 * Subscribe to metric updates for a specific project.
 */
export function useMetricStream(projectId: string) {
  return useWebSocket({
    projectIds: [projectId],
    events: ["metric_update" as WebSocketEventType],
  });
}

/**
 * Subscribe to LLM evaluation completions.
 */
export function useLLMEvalStream(projectId: string) {
  return useWebSocket({
    projectIds: [projectId],
    events: ["llm_eval_complete" as WebSocketEventType],
  });
}
