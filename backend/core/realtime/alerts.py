"""Alert rules engine for real-time monitoring.

Supports three categories of alert rules:

1. **Threshold alerts** -- fire when a metric crosses a static or dynamic
   boundary (upper, lower, or range).
2. **Anomaly alerts** -- fire when a value deviates from the running
   baseline by more than *k* standard deviations (z-score).
3. **Trend alerts** -- fire when a metric shows a sustained increasing or
   decreasing trend over a sliding window (linear regression slope test).

Each rule carries a severity level and optional cooldown to prevent alert
storms.
"""

from __future__ import annotations

import logging
import time
from collections import deque
from dataclasses import dataclass, field
from enum import Enum, IntEnum
from typing import Callable, Deque, Dict, List, Optional, Sequence

import numpy as np

logger = logging.getLogger(__name__)

__all__ = [
    "AlertSeverity",
    "AlertRuleType",
    "Alert",
    "ThresholdRule",
    "AnomalyRule",
    "TrendRule",
    "AlertRule",
    "AlertEngine",
]


# ---------------------------------------------------------------------------
# Enums
# ---------------------------------------------------------------------------


class AlertSeverity(IntEnum):
    """Severity levels (ordered from lowest to highest)."""

    INFO = 0
    WARNING = 1
    ERROR = 2
    CRITICAL = 3


class AlertRuleType(Enum):
    THRESHOLD = "threshold"
    ANOMALY = "anomaly"
    TREND = "trend"


# ---------------------------------------------------------------------------
# Alert data class
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class Alert:
    """An emitted alert."""

    rule_name: str
    rule_type: AlertRuleType
    severity: AlertSeverity
    metric_name: str
    value: float
    message: str
    timestamp: float  # epoch seconds
    details: dict = field(default_factory=dict)

    def to_dict(self) -> dict:
        return {
            "rule_name": self.rule_name,
            "rule_type": self.rule_type.value,
            "severity": self.severity.name,
            "metric_name": self.metric_name,
            "value": self.value,
            "message": self.message,
            "timestamp": self.timestamp,
            "details": self.details,
        }


# ---------------------------------------------------------------------------
# Rule definitions
# ---------------------------------------------------------------------------


@dataclass
class ThresholdRule:
    """Static or dynamic threshold rule.

    Fires when the metric value is above *upper*, below *lower*, or outside
    the [lower, upper] range.
    """

    name: str
    metric_name: str
    severity: AlertSeverity = AlertSeverity.WARNING
    upper: Optional[float] = None
    lower: Optional[float] = None
    cooldown_seconds: float = 0.0  # min time between consecutive alerts

    _last_alert_ts: float = field(default=0.0, init=False, repr=False)

    def evaluate(self, value: float, ts: float) -> Optional[Alert]:
        if self.cooldown_seconds > 0 and (ts - self._last_alert_ts) < self.cooldown_seconds:
            return None

        violated = False
        message_parts: List[str] = []

        if self.upper is not None and value > self.upper:
            violated = True
            message_parts.append(f"value {value:.4f} exceeds upper threshold {self.upper:.4f}")
        if self.lower is not None and value < self.lower:
            violated = True
            message_parts.append(f"value {value:.4f} below lower threshold {self.lower:.4f}")

        if not violated:
            return None

        self._last_alert_ts = ts
        return Alert(
            rule_name=self.name,
            rule_type=AlertRuleType.THRESHOLD,
            severity=self.severity,
            metric_name=self.metric_name,
            value=value,
            message="; ".join(message_parts),
            timestamp=ts,
            details={"upper": self.upper, "lower": self.lower},
        )


@dataclass
class AnomalyRule:
    """Z-score anomaly detection rule.

    Maintains a running mean and standard deviation using Welford's
    algorithm and fires when the z-score exceeds *z_threshold*.

    Parameters
    ----------
    warmup : int
        Minimum number of observations before alerts can fire.
    """

    name: str
    metric_name: str
    z_threshold: float = 3.0
    severity: AlertSeverity = AlertSeverity.ERROR
    warmup: int = 30
    cooldown_seconds: float = 0.0

    _count: int = field(default=0, init=False, repr=False)
    _mean: float = field(default=0.0, init=False, repr=False)
    _m2: float = field(default=0.0, init=False, repr=False)
    _last_alert_ts: float = field(default=0.0, init=False, repr=False)

    def _update_stats(self, value: float) -> None:
        self._count += 1
        delta = value - self._mean
        self._mean += delta / self._count
        delta2 = value - self._mean
        self._m2 += delta * delta2

    @property
    def _std(self) -> float:
        if self._count < 2:
            return 0.0
        return (self._m2 / (self._count - 1)) ** 0.5

    def evaluate(self, value: float, ts: float) -> Optional[Alert]:
        self._update_stats(value)

        if self._count < self.warmup:
            return None

        std = self._std
        if std == 0:
            return None

        z = abs(value - self._mean) / std
        if z <= self.z_threshold:
            return None

        if self.cooldown_seconds > 0 and (ts - self._last_alert_ts) < self.cooldown_seconds:
            return None

        self._last_alert_ts = ts
        return Alert(
            rule_name=self.name,
            rule_type=AlertRuleType.ANOMALY,
            severity=self.severity,
            metric_name=self.metric_name,
            value=value,
            message=(
                f"anomaly detected: z-score {z:.2f} exceeds threshold {self.z_threshold:.2f} "
                f"(mean={self._mean:.4f}, std={std:.4f})"
            ),
            timestamp=ts,
            details={"z_score": z, "running_mean": self._mean, "running_std": std},
        )


@dataclass
class TrendRule:
    """Trend-based alert rule.

    Detects sustained increasing or decreasing trends over a sliding window
    using ordinary least-squares slope estimation.

    Fires when ``|slope| > slope_threshold`` *and* the R^2 of the linear
    fit exceeds *r_squared_min* (ensuring the trend is consistent, not
    just noisy).
    """

    name: str
    metric_name: str
    window_size: int = 30
    slope_threshold: float = 0.0  # absolute slope threshold
    r_squared_min: float = 0.60
    direction: Optional[str] = None  # "up", "down", or None (both)
    severity: AlertSeverity = AlertSeverity.WARNING
    cooldown_seconds: float = 0.0

    _window: Deque[float] = field(default_factory=deque, init=False, repr=False)
    _last_alert_ts: float = field(default=0.0, init=False, repr=False)

    def __post_init__(self) -> None:
        self._window = deque(maxlen=self.window_size)

    def evaluate(self, value: float, ts: float) -> Optional[Alert]:
        self._window.append(value)

        if len(self._window) < self.window_size:
            return None

        if self.cooldown_seconds > 0 and (ts - self._last_alert_ts) < self.cooldown_seconds:
            return None

        y = np.array(self._window, dtype=np.float64)
        x = np.arange(len(y), dtype=np.float64)

        # OLS: slope and R^2
        x_mean = x.mean()
        y_mean = y.mean()
        ss_xy = np.sum((x - x_mean) * (y - y_mean))
        ss_xx = np.sum((x - x_mean) ** 2)
        ss_yy = np.sum((y - y_mean) ** 2)

        if ss_xx == 0 or ss_yy == 0:
            return None

        slope = ss_xy / ss_xx
        r_squared = (ss_xy ** 2) / (ss_xx * ss_yy)

        if abs(slope) <= self.slope_threshold:
            return None
        if r_squared < self.r_squared_min:
            return None

        # Direction filtering
        if self.direction == "up" and slope < 0:
            return None
        if self.direction == "down" and slope > 0:
            return None

        trend_dir = "increasing" if slope > 0 else "decreasing"
        self._last_alert_ts = ts

        return Alert(
            rule_name=self.name,
            rule_type=AlertRuleType.TREND,
            severity=self.severity,
            metric_name=self.metric_name,
            value=value,
            message=(
                f"{trend_dir} trend detected: slope={slope:.6f}, "
                f"R^2={r_squared:.4f} over last {self.window_size} observations"
            ),
            timestamp=ts,
            details={
                "slope": float(slope),
                "r_squared": float(r_squared),
                "window_size": self.window_size,
                "trend_direction": trend_dir,
            },
        )


# Union type for convenience
from typing import Union

AlertRule = Union[ThresholdRule, AnomalyRule, TrendRule]


# ---------------------------------------------------------------------------
# Alert engine
# ---------------------------------------------------------------------------


class AlertEngine:
    """Manages a collection of alert rules and processes metric updates.

    Usage::

        engine = AlertEngine()
        engine.add_rule(ThresholdRule(name="high_latency", metric_name="latency", upper=500))
        engine.add_rule(AnomalyRule(name="anomaly_latency", metric_name="latency"))

        # Feed observations
        alerts = engine.process("latency", 123.4)
        alerts = engine.process("latency", 999.9)  # may trigger

    Parameters
    ----------
    max_history : int
        Maximum number of alerts to retain in the history buffer.
    """

    def __init__(self, max_history: int = 10_000) -> None:
        self._rules: Dict[str, AlertRule] = {}
        self._metric_rules: Dict[str, List[str]] = {}  # metric_name -> rule names
        self._history: Deque[Alert] = deque(maxlen=max_history)
        self._callbacks: List[Callable[[Alert], None]] = []

    # -- rule management ---------------------------------------------------

    def add_rule(self, rule: AlertRule) -> None:
        """Register an alert rule."""
        if rule.name in self._rules:
            raise ValueError(f"Rule with name {rule.name!r} already exists.")
        self._rules[rule.name] = rule
        self._metric_rules.setdefault(rule.metric_name, []).append(rule.name)

    def remove_rule(self, rule_name: str) -> None:
        """Remove a rule by name."""
        rule = self._rules.pop(rule_name, None)
        if rule is None:
            raise KeyError(f"Rule {rule_name!r} not found.")
        metric_list = self._metric_rules.get(rule.metric_name, [])
        if rule_name in metric_list:
            metric_list.remove(rule_name)

    def get_rule(self, rule_name: str) -> AlertRule:
        if rule_name not in self._rules:
            raise KeyError(f"Rule {rule_name!r} not found.")
        return self._rules[rule_name]

    @property
    def rule_names(self) -> List[str]:
        return list(self._rules.keys())

    # -- callbacks ---------------------------------------------------------

    def add_callback(self, callback: Callable[[Alert], None]) -> None:
        """Register a callback that is invoked for every emitted alert."""
        self._callbacks.append(callback)

    # -- processing --------------------------------------------------------

    def process(
        self,
        metric_name: str,
        value: float,
        timestamp: Optional[float] = None,
    ) -> List[Alert]:
        """Process a single metric observation through all matching rules.

        Parameters
        ----------
        metric_name : str
            Name of the metric being observed.
        value : float
            The observed value.
        timestamp : float, optional
            Epoch timestamp.  Defaults to ``time.time()``.

        Returns
        -------
        list of Alert
            Alerts emitted (may be empty).
        """
        ts = timestamp if timestamp is not None else time.time()
        emitted: List[Alert] = []

        rule_names = self._metric_rules.get(metric_name, [])
        for rn in rule_names:
            rule = self._rules.get(rn)
            if rule is None:
                continue
            alert = rule.evaluate(value, ts)
            if alert is not None:
                emitted.append(alert)
                self._history.append(alert)
                for cb in self._callbacks:
                    try:
                        cb(alert)
                    except Exception:
                        logger.exception("Alert callback failed for rule %s", rn)

        return emitted

    def process_batch(
        self,
        metric_name: str,
        values: Sequence[float],
        timestamps: Optional[Sequence[float]] = None,
    ) -> List[Alert]:
        """Process a batch of observations."""
        all_alerts: List[Alert] = []
        for i, v in enumerate(values):
            ts = timestamps[i] if timestamps is not None else None
            all_alerts.extend(self.process(metric_name, v, ts))
        return all_alerts

    # -- history -----------------------------------------------------------

    @property
    def history(self) -> List[Alert]:
        """Return a copy of the alert history."""
        return list(self._history)

    def history_by_severity(self, min_severity: AlertSeverity = AlertSeverity.INFO) -> List[Alert]:
        """Return alerts with severity >= *min_severity*."""
        return [a for a in self._history if a.severity >= min_severity]

    def history_by_metric(self, metric_name: str) -> List[Alert]:
        return [a for a in self._history if a.metric_name == metric_name]

    def clear_history(self) -> None:
        self._history.clear()
