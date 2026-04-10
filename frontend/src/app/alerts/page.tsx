"use client";

import { useState } from "react";
import Sidebar from "@/components/layout/Sidebar";
import Navbar from "@/components/layout/Navbar";

// --- Mock Data ---

interface AlertItem {
  id: string;
  severity: "critical" | "warning" | "info";
  title: string;
  description: string;
  timestamp: string;
  status: "open" | "acknowledged" | "resolved";
  project: string;
  source: string;
}

const mockAlerts: AlertItem[] = [
  {
    id: "a001",
    severity: "critical",
    title: "Feature drift detected: user_age",
    description: "PSI score 0.87 exceeds threshold 0.25 for model churn_predictor_v3. Immediate investigation recommended.",
    timestamp: "2026-04-09T14:23:00Z",
    status: "open",
    project: "churn-prediction",
    source: "drift-engine",
  },
  {
    id: "a002",
    severity: "critical",
    title: "Model latency spike detected",
    description: "P99 latency exceeded 2000ms threshold on fraud_detector_v2. Current P99: 3,412ms.",
    timestamp: "2026-04-09T14:10:00Z",
    status: "open",
    project: "fraud-detection",
    source: "performance-monitor",
  },
  {
    id: "a003",
    severity: "warning",
    title: "LLM hallucination rate increasing",
    description: "Hallucination score rose from 0.03 to 0.11 in the last 4 hours on support-bot. Approaching threshold of 0.15.",
    timestamp: "2026-04-09T13:45:00Z",
    status: "acknowledged",
    project: "support-bot",
    source: "llm-evaluator",
  },
  {
    id: "a004",
    severity: "warning",
    title: "RAG relevance below threshold",
    description: "Average relevance score dropped to 0.62 (threshold: 0.75) in knowledge-base project.",
    timestamp: "2026-04-09T13:30:00Z",
    status: "open",
    project: "knowledge-base",
    source: "llm-evaluator",
  },
  {
    id: "a005",
    severity: "warning",
    title: "Feature drift warning: cart_value",
    description: "PSI score 0.29 approaching threshold 0.25 for model recommendation_v5. Monitor closely.",
    timestamp: "2026-04-09T12:15:00Z",
    status: "open",
    project: "recommendations",
    source: "drift-engine",
  },
  {
    id: "a006",
    severity: "critical",
    title: "Data quality anomaly detected",
    description: "Missing values in session_duration increased from 0.1% to 12.3% in the last batch.",
    timestamp: "2026-04-09T11:50:00Z",
    status: "acknowledged",
    project: "churn-prediction",
    source: "data-quality",
  },
  {
    id: "a007",
    severity: "info",
    title: "Scheduled retraining complete",
    description: "recommendation_engine_v5 retraining finished successfully. New model accuracy: 94.2%.",
    timestamp: "2026-04-09T10:00:00Z",
    status: "resolved",
    project: "recommendations",
    source: "training-pipeline",
  },
  {
    id: "a008",
    severity: "info",
    title: "Weekly drift report generated",
    description: "Churn prediction model weekly drift report is ready for review.",
    timestamp: "2026-04-09T08:00:00Z",
    status: "resolved",
    project: "churn-prediction",
    source: "report-generator",
  },
  {
    id: "a009",
    severity: "warning",
    title: "Prediction volume anomaly",
    description: "Prediction requests dropped 45% compared to the same time window yesterday.",
    timestamp: "2026-04-09T07:30:00Z",
    status: "resolved",
    project: "fraud-detection",
    source: "performance-monitor",
  },
  {
    id: "a010",
    severity: "info",
    title: "New baseline snapshot created",
    description: "Reference dataset updated for support-bot LLM evaluation pipeline.",
    timestamp: "2026-04-08T22:00:00Z",
    status: "resolved",
    project: "support-bot",
    source: "baseline-manager",
  },
];

interface AlertRule {
  id: string;
  name: string;
  condition: string;
  threshold: string;
  severity: "critical" | "warning" | "info";
  enabled: boolean;
  project: string;
}

const alertRules: AlertRule[] = [
  {
    id: "rule-01",
    name: "Feature Drift Threshold",
    condition: "PSI score exceeds threshold",
    threshold: "> 0.25",
    severity: "critical",
    enabled: true,
    project: "all",
  },
  {
    id: "rule-02",
    name: "Latency Spike",
    condition: "P99 latency exceeds limit",
    threshold: "> 2000ms",
    severity: "critical",
    enabled: true,
    project: "all",
  },
  {
    id: "rule-03",
    name: "Hallucination Rate",
    condition: "Hallucination score exceeds limit",
    threshold: "> 0.15",
    severity: "warning",
    enabled: true,
    project: "support-bot",
  },
  {
    id: "rule-04",
    name: "RAG Relevance Drop",
    condition: "Average relevance below minimum",
    threshold: "< 0.75",
    severity: "warning",
    enabled: true,
    project: "knowledge-base",
  },
  {
    id: "rule-05",
    name: "Data Quality Check",
    condition: "Missing value rate exceeds limit",
    threshold: "> 5%",
    severity: "critical",
    enabled: false,
    project: "all",
  },
  {
    id: "rule-06",
    name: "Prediction Volume Anomaly",
    condition: "Volume deviates from baseline",
    threshold: "> 40% change",
    severity: "warning",
    enabled: true,
    project: "all",
  },
];

// --- Helpers ---

type SeverityKey = "critical" | "warning" | "info";
type StatusKey = "open" | "acknowledged" | "resolved";

const severityStyles: Record<SeverityKey, { bg: string; text: string; dot: string; border: string }> = {
  critical: { bg: "bg-red-400/10", text: "text-red-400", dot: "bg-red-400", border: "border-red-400/30" },
  warning: { bg: "bg-orange-400/10", text: "text-orange-400", dot: "bg-orange-400", border: "border-orange-400/30" },
  info: { bg: "bg-blue-400/10", text: "text-blue-400", dot: "bg-blue-400", border: "border-blue-400/30" },
};

const statusLabels: Record<StatusKey, { text: string; color: string }> = {
  open: { text: "OPEN", color: "text-red-400" },
  acknowledged: { text: "ACK", color: "text-orange-400" },
  resolved: { text: "RESOLVED", color: "text-green-400" },
};

function formatTimestamp(iso: string) {
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const time = d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${date} ${time}`;
}

export default function AlertsPage() {
  const [alerts, setAlerts] = useState(mockAlerts);
  const [rules, setRules] = useState(alertRules);
  const [filterSeverity, setFilterSeverity] = useState<SeverityKey | "all">("all");
  const [filterStatus, setFilterStatus] = useState<StatusKey | "all">("all");
  const [showNewRule, setShowNewRule] = useState(false);
  const [newRuleName, setNewRuleName] = useState("");
  const [newRuleCondition, setNewRuleCondition] = useState("");
  const [newRuleThreshold, setNewRuleThreshold] = useState("");
  const [newRuleSeverity, setNewRuleSeverity] = useState<SeverityKey>("warning");
  const [newRuleProject, setNewRuleProject] = useState("all");

  const criticalCount = alerts.filter((a) => a.severity === "critical").length;
  const warningCount = alerts.filter((a) => a.severity === "warning").length;
  const infoCount = alerts.filter((a) => a.severity === "info").length;

  const handleAck = (id: string) => setAlerts((prev) => prev.map((a) => a.id === id ? { ...a, status: "acknowledged" as const } : a));
  const handleResolve = (id: string) => setAlerts((prev) => prev.map((a) => a.id === id ? { ...a, status: "resolved" as const } : a));
  const handleAddRule = () => {
    if (!newRuleName.trim()) return;
    setRules((prev) => [...prev, { id: `rule-${Date.now()}`, name: newRuleName, condition: newRuleCondition, threshold: newRuleThreshold, severity: newRuleSeverity, enabled: true, project: newRuleProject }]);
    setNewRuleName(""); setNewRuleCondition(""); setNewRuleThreshold(""); setShowNewRule(false);
  };
  const handleToggleRule = (id: string) => setRules((prev) => prev.map((r) => r.id === id ? { ...r, enabled: !r.enabled } : r));

  const filtered = alerts.filter((a) => {
    if (filterSeverity !== "all" && a.severity !== filterSeverity) return false;
    if (filterStatus !== "all" && a.status !== filterStatus) return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#e5e5e5]">
      <Navbar />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-6 lg:p-8 overflow-auto">
          {/* Header */}
          <div className="mb-8">
            <div className="font-mono text-sm text-neutral-500 mb-2">
              ~/alerts $ watch --all
              <span className="animate-pulse text-green-400">_</span>
            </div>
            <h1
              className="text-3xl md:text-4xl font-black tracking-tighter"
              style={{ fontFamily: "Space Grotesk, sans-serif" }}
            >
              Alerts
            </h1>
          </div>

          {/* Stats Bar */}
          <div className="grid grid-cols-3 gap-4 mb-8">
            <button
              onClick={() => setFilterSeverity(filterSeverity === "critical" ? "all" : "critical")}
              className={`bg-neutral-900/50 border rounded-lg p-4 text-center transition-colors ${
                filterSeverity === "critical" ? "border-red-400/50" : "border-neutral-800 hover:border-neutral-700"
              }`}
            >
              <div
                className="text-3xl font-black text-red-400"
                style={{ fontFamily: "Space Grotesk, sans-serif" }}
              >
                {criticalCount}
              </div>
              <div className="font-mono text-xs text-neutral-500">Critical</div>
            </button>
            <button
              onClick={() => setFilterSeverity(filterSeverity === "warning" ? "all" : "warning")}
              className={`bg-neutral-900/50 border rounded-lg p-4 text-center transition-colors ${
                filterSeverity === "warning" ? "border-orange-400/50" : "border-neutral-800 hover:border-neutral-700"
              }`}
            >
              <div
                className="text-3xl font-black text-orange-400"
                style={{ fontFamily: "Space Grotesk, sans-serif" }}
              >
                {warningCount}
              </div>
              <div className="font-mono text-xs text-neutral-500">Warning</div>
            </button>
            <button
              onClick={() => setFilterSeverity(filterSeverity === "info" ? "all" : "info")}
              className={`bg-neutral-900/50 border rounded-lg p-4 text-center transition-colors ${
                filterSeverity === "info" ? "border-blue-400/50" : "border-neutral-800 hover:border-neutral-700"
              }`}
            >
              <div
                className="text-3xl font-black text-blue-400"
                style={{ fontFamily: "Space Grotesk, sans-serif" }}
              >
                {infoCount}
              </div>
              <div className="font-mono text-xs text-neutral-500">Info</div>
            </button>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap gap-4 mb-6">
            <div className="flex flex-col gap-1">
              <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider">
                Status
              </label>
              <div className="flex gap-1">
                {(["all", "open", "acknowledged", "resolved"] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setFilterStatus(s)}
                    className={`px-3 py-1.5 font-mono text-xs rounded border transition-colors ${
                      filterStatus === s
                        ? "bg-green-400/10 border-green-400 text-green-400"
                        : "bg-neutral-900 border-neutral-700 text-neutral-400 hover:border-neutral-500"
                    }`}
                  >
                    {s.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-end ml-auto">
              <span className="font-mono text-xs text-neutral-600">
                {filtered.length} alert{filtered.length !== 1 ? "s" : ""} shown
              </span>
            </div>
          </div>

          {/* Alerts List */}
          <div className="space-y-3 mb-12">
            {filtered.map((alert) => {
              const sev = severityStyles[alert.severity];
              const stat = statusLabels[alert.status];
              return (
                <div
                  key={alert.id}
                  className={`bg-neutral-900/50 border ${sev.border} rounded-lg p-5 hover:bg-neutral-900/80 transition-colors`}
                >
                  <div className="flex items-start gap-4">
                    <div className={`w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${sev.dot} ${alert.status === "open" ? "animate-pulse" : ""}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-3 mb-2 flex-wrap">
                        <span className={`font-mono text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${sev.bg} ${sev.text}`}>
                          {alert.severity}
                        </span>
                        <span className={`font-mono text-[10px] font-bold ${stat.color}`}>
                          {stat.text}
                        </span>
                        <span className="font-mono text-[10px] text-neutral-600">
                          {formatTimestamp(alert.timestamp)}
                        </span>
                        <span className="font-mono text-[10px] text-neutral-700 px-1.5 py-0.5 bg-neutral-800/50 rounded">
                          {alert.project}
                        </span>
                        <span className="font-mono text-[10px] text-neutral-700 px-1.5 py-0.5 bg-neutral-800/50 rounded">
                          {alert.source}
                        </span>
                      </div>
                      <div className="font-mono text-sm text-[#e5e5e5] mb-1">
                        {alert.title}
                      </div>
                      <div className="font-mono text-xs text-neutral-500 leading-relaxed">
                        {alert.description}
                      </div>
                    </div>
                    {alert.status === "open" && (
                      <div className="flex gap-2 shrink-0">
                        <button onClick={() => handleAck(alert.id)} className="px-3 py-1 font-mono text-[10px] border border-neutral-700 rounded text-neutral-400 hover:border-orange-400 hover:text-orange-400 transition-colors">
                          ACK
                        </button>
                        <button onClick={() => handleResolve(alert.id)} className="px-3 py-1 font-mono text-[10px] border border-neutral-700 rounded text-neutral-400 hover:border-green-400 hover:text-green-400 transition-colors">
                          RESOLVE
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Alert Rules */}
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg overflow-hidden">
            <div className="p-6 border-b border-neutral-800 flex items-center justify-between">
              <div>
                <div className="font-mono text-xs text-neutral-500 uppercase tracking-wider mb-1">
                  Configuration
                </div>
                <h2
                  className="text-xl font-bold tracking-tight"
                  style={{ fontFamily: "Space Grotesk, sans-serif" }}
                >
                  Alert Rules
                </h2>
              </div>
              <button onClick={() => setShowNewRule(!showNewRule)} className="px-4 py-2 font-mono text-xs bg-green-400/10 border border-green-400/30 rounded text-green-400 hover:bg-green-400/20 transition-colors">
                + New Rule
              </button>
            </div>
            {showNewRule && (
              <div className="p-6 border-b border-neutral-800 bg-neutral-800/20">
                <div className="grid grid-cols-1 md:grid-cols-5 gap-3 mb-3">
                  <input value={newRuleName} onChange={(e) => setNewRuleName(e.target.value)} placeholder="Rule name" className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-xs text-[#e5e5e5] focus:border-green-400 focus:outline-none" />
                  <input value={newRuleCondition} onChange={(e) => setNewRuleCondition(e.target.value)} placeholder="Condition" className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-xs text-[#e5e5e5] focus:border-green-400 focus:outline-none" />
                  <input value={newRuleThreshold} onChange={(e) => setNewRuleThreshold(e.target.value)} placeholder="Threshold" className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-xs text-[#e5e5e5] focus:border-green-400 focus:outline-none" />
                  <select value={newRuleSeverity} onChange={(e) => setNewRuleSeverity(e.target.value as SeverityKey)} className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-xs text-[#e5e5e5] focus:border-green-400 focus:outline-none">
                    <option value="critical">Critical</option><option value="warning">Warning</option><option value="info">Info</option>
                  </select>
                  <select value={newRuleProject} onChange={(e) => setNewRuleProject(e.target.value)} className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-xs text-[#e5e5e5] focus:border-green-400 focus:outline-none">
                    <option value="all">All</option><option>churn-prediction</option><option>fraud-detection</option><option>support-bot</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <button onClick={handleAddRule} className="px-4 py-1.5 font-mono text-xs bg-green-400 text-black font-bold rounded hover:bg-green-300 transition-colors">Add Rule</button>
                  <button onClick={() => setShowNewRule(false)} className="px-4 py-1.5 font-mono text-xs border border-neutral-700 rounded text-neutral-400 hover:border-neutral-500 transition-colors">Cancel</button>
                </div>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-neutral-800">
                    <th className="text-left px-6 py-3 font-mono text-xs text-neutral-500 uppercase tracking-wider">
                      Rule
                    </th>
                    <th className="text-left px-4 py-3 font-mono text-xs text-neutral-500 uppercase tracking-wider">
                      Condition
                    </th>
                    <th className="text-left px-4 py-3 font-mono text-xs text-neutral-500 uppercase tracking-wider">
                      Threshold
                    </th>
                    <th className="text-center px-4 py-3 font-mono text-xs text-neutral-500 uppercase tracking-wider">
                      Severity
                    </th>
                    <th className="text-left px-4 py-3 font-mono text-xs text-neutral-500 uppercase tracking-wider">
                      Project
                    </th>
                    <th className="text-center px-6 py-3 font-mono text-xs text-neutral-500 uppercase tracking-wider">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rules.map((rule) => {
                    const sev = severityStyles[rule.severity];
                    return (
                      <tr
                        key={rule.id}
                        className="border-b border-neutral-800/50 hover:bg-neutral-800/20 transition-colors"
                      >
                        <td className="px-6 py-4 font-mono text-sm text-[#e5e5e5]">
                          {rule.name}
                        </td>
                        <td className="px-4 py-4 font-mono text-xs text-neutral-400">
                          {rule.condition}
                        </td>
                        <td className="px-4 py-4 font-mono text-xs text-[#e5e5e5]">
                          {rule.threshold}
                        </td>
                        <td className="px-4 py-4 text-center">
                          <span className={`inline-block px-2 py-0.5 rounded font-mono text-[10px] font-bold ${sev.bg} ${sev.text}`}>
                            {rule.severity.toUpperCase()}
                          </span>
                        </td>
                        <td className="px-4 py-4 font-mono text-xs text-neutral-500">
                          {rule.project}
                        </td>
                        <td className="px-6 py-4 text-center">
                          <button onClick={() => handleToggleRule(rule.id)} className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-mono text-[10px] cursor-pointer hover:opacity-80 transition-opacity ${
                            rule.enabled
                              ? "bg-green-400/10 text-green-400"
                              : "bg-neutral-800 text-neutral-600"
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${rule.enabled ? "bg-green-400" : "bg-neutral-600"}`} />
                            {rule.enabled ? "ACTIVE" : "DISABLED"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
