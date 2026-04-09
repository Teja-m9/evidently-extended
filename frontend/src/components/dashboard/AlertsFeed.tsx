"use client";

import { useState } from "react";
import { CheckCircle2, AlertTriangle, XCircle, Info, Clock } from "lucide-react";
import Badge, { type BadgeVariant } from "../ui/Badge";
import Button from "../ui/Button";

type AlertSeverity = "critical" | "warning" | "info" | "resolved";

interface Alert {
  id: string;
  severity: AlertSeverity;
  title: string;
  message: string;
  timestamp: string;
  source?: string;
  acknowledged?: boolean;
}

interface AlertsFeedProps {
  alerts: Alert[];
  maxHeight?: number | string;
  onAcknowledge?: (alertId: string) => void;
  onViewAll?: () => void;
  className?: string;
}

const severityConfig: Record<
  AlertSeverity,
  {
    icon: typeof AlertTriangle;
    badgeVariant: BadgeVariant;
    label: string;
    accentColor: string;
  }
> = {
  critical: {
    icon: XCircle,
    badgeVariant: "error",
    label: "CRITICAL",
    accentColor: "border-l-red-400",
  },
  warning: {
    icon: AlertTriangle,
    badgeVariant: "warning",
    label: "WARNING",
    accentColor: "border-l-orange-400",
  },
  info: {
    icon: Info,
    badgeVariant: "info",
    label: "INFO",
    accentColor: "border-l-blue-400",
  },
  resolved: {
    icon: CheckCircle2,
    badgeVariant: "success",
    label: "RESOLVED",
    accentColor: "border-l-green-400",
  },
};

function formatTimestamp(ts: string): string {
  try {
    const date = new Date(ts);
    return date.toLocaleTimeString("en-US", {
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return ts;
  }
}

export default function AlertsFeed({
  alerts,
  maxHeight = 480,
  onAcknowledge,
  onViewAll,
  className = "",
}: AlertsFeedProps) {
  const [acknowledgedIds, setAcknowledgedIds] = useState<Set<string>>(
    new Set()
  );

  const handleAcknowledge = (alertId: string) => {
    setAcknowledgedIds((prev) => new Set(prev).add(alertId));
    onAcknowledge?.(alertId);
  };

  return (
    <div
      className={`border border-neutral-800 bg-neutral-900/50 ${className}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-neutral-800 px-5 py-3">
        <h3 className="font-mono text-sm text-[#e5e5e5]">
          <span className="text-green-400">~</span>
          <span className="text-neutral-500">/</span>
          <span className="text-neutral-400">alerts</span>
          <span className="text-neutral-600"> $ </span>
          <span className="text-[#e5e5e5]">feed</span>
          <span className="text-orange-400"> --live</span>
          <span className="text-green-400">_</span>
        </h3>
        <div className="flex items-center gap-2">
          <Badge variant="neutral" dot>
            {alerts.length} active
          </Badge>
        </div>
      </div>

      {/* Alerts list */}
      <div
        className="overflow-y-auto"
        style={{
          maxHeight: typeof maxHeight === "number" ? `${maxHeight}px` : maxHeight,
        }}
      >
        {alerts.length === 0 ? (
          <div className="flex items-center justify-center py-12">
            <p className="font-mono text-xs text-neutral-600">
              -- no active alerts --
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-neutral-800/50">
            {alerts.map((alert) => {
              const config = severityConfig[alert.severity];
              const Icon = config.icon;
              const isAcked =
                alert.acknowledged || acknowledgedIds.has(alert.id);

              return (
                <li
                  key={alert.id}
                  className={`border-l-2 px-5 py-3 transition-colors hover:bg-neutral-800/30 ${
                    config.accentColor
                  } ${isAcked ? "opacity-50" : ""}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <Icon
                        className={`mt-0.5 h-4 w-4 flex-shrink-0 ${
                          config.badgeVariant === "error"
                            ? "text-red-400"
                            : config.badgeVariant === "warning"
                              ? "text-orange-400"
                              : config.badgeVariant === "info"
                                ? "text-blue-400"
                                : "text-green-400"
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge variant={config.badgeVariant}>
                            {config.label}
                          </Badge>
                          {alert.source && (
                            <span className="font-mono text-[10px] text-neutral-600">
                              src:{alert.source}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 font-mono text-sm text-[#e5e5e5]">
                          {alert.title}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-neutral-500">
                          {alert.message}
                        </p>
                        <div className="mt-1.5 flex items-center gap-1 text-neutral-600">
                          <Clock className="h-3 w-3" />
                          <span className="font-mono text-[10px]">
                            {formatTimestamp(alert.timestamp)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {!isAcked && alert.severity !== "resolved" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleAcknowledge(alert.id)}
                        className="flex-shrink-0"
                      >
                        ack
                      </Button>
                    )}
                    {isAcked && (
                      <span className="flex-shrink-0 font-mono text-[10px] text-green-400/60">
                        [acked]
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Footer */}
      {onViewAll && (
        <div className="border-t border-neutral-800 px-5 py-2">
          <button
            onClick={onViewAll}
            className="font-mono text-xs text-neutral-500 transition-colors hover:text-green-400"
          >
            view all alerts &gt;&gt;
          </button>
        </div>
      )}
    </div>
  );
}
