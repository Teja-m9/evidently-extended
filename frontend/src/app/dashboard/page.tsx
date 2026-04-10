"use client";

import { useState } from "react";
import Sidebar from "@/components/layout/Sidebar";
import Navbar from "@/components/layout/Navbar";
import MetricCard from "@/components/dashboard/MetricCard";
import DriftChart from "@/components/dashboard/DriftChart";
import AlertsFeed from "@/components/dashboard/AlertsFeed";
import type { Alert, Report, MetricData } from "@/types";

// --- Mock Data ---

const metrics: MetricData[] = [
  {
    id: "total-models",
    label: "Total Models",
    value: 12,
    change: +2,
    changeLabel: "vs last week",
    color: "blue",
  },
  {
    id: "active-drifts",
    label: "Active Drifts",
    value: 3,
    change: -1,
    changeLabel: "vs yesterday",
    color: "orange",
  },
  {
    id: "llm-evals",
    label: "LLM Evaluations",
    value: 1847,
    change: +312,
    changeLabel: "today",
    color: "green",
  },
  {
    id: "open-alerts",
    label: "Open Alerts",
    value: 7,
    change: +3,
    changeLabel: "new today",
    color: "red",
  },
];

const driftScores = [
  { date: "Mar 31", score: 0.12 },
  { date: "Apr 01", score: 0.14 },
  { date: "Apr 02", score: 0.11 },
  { date: "Apr 03", score: 0.23 },
  { date: "Apr 04", score: 0.31 },
  { date: "Apr 05", score: 0.29 },
  { date: "Apr 06", score: 0.45 },
  { date: "Apr 07", score: 0.38 },
  { date: "Apr 08", score: 0.52 },
  { date: "Apr 09", score: 0.47 },
];

const mockAlerts: Alert[] = [
  {
    id: "a1",
    severity: "critical",
    title: "Feature drift detected: user_age",
    description: "PSI score 0.87 exceeds threshold 0.25 for model churn_predictor_v3",
    timestamp: "2026-04-09T14:23:00Z",
    status: "open",
    project: "churn-prediction",
  },
  {
    id: "a2",
    severity: "warning",
    title: "LLM hallucination rate increasing",
    description: "Hallucination score rose from 0.03 to 0.11 in the last 4 hours",
    timestamp: "2026-04-09T13:45:00Z",
    status: "open",
    project: "support-bot",
  },
  {
    id: "a3",
    severity: "critical",
    title: "Model latency spike",
    description: "P99 latency exceeded 2s threshold on fraud_detector_v2",
    timestamp: "2026-04-09T12:10:00Z",
    status: "acknowledged",
    project: "fraud-detection",
  },
  {
    id: "a4",
    severity: "info",
    title: "Scheduled retraining complete",
    description: "recommendation_engine_v5 retraining finished successfully",
    timestamp: "2026-04-09T10:00:00Z",
    status: "resolved",
    project: "recommendations",
  },
  {
    id: "a5",
    severity: "warning",
    title: "RAG relevance below threshold",
    description: "Average relevance score dropped to 0.62 (threshold: 0.75)",
    timestamp: "2026-04-09T09:30:00Z",
    status: "open",
    project: "knowledge-base",
  },
];

const mockReports: Report[] = [
  {
    id: "r1",
    name: "Weekly Drift Report - Churn Model",
    createdAt: "2026-04-09T08:00:00Z",
    status: "completed",
    metrics: { drifted: 3, stable: 21, total: 24 },
    project: "churn-prediction",
  },
  {
    id: "r2",
    name: "LLM Evaluation Summary - Support Bot",
    createdAt: "2026-04-08T18:00:00Z",
    status: "completed",
    metrics: { drifted: 1, stable: 8, total: 9 },
    project: "support-bot",
  },
  {
    id: "r3",
    name: "Monthly Performance Report - Fraud Detection",
    createdAt: "2026-04-07T12:00:00Z",
    status: "completed",
    metrics: { drifted: 0, stable: 15, total: 15 },
    project: "fraud-detection",
  },
  {
    id: "r4",
    name: "Daily Monitoring Digest",
    createdAt: "2026-04-09T06:00:00Z",
    status: "running",
    metrics: { drifted: 2, stable: 40, total: 42 },
    project: "all",
  },
  {
    id: "r5",
    name: "RAG Quality Baseline Report",
    createdAt: "2026-04-06T14:00:00Z",
    status: "completed",
    metrics: { drifted: 0, stable: 6, total: 6 },
    project: "knowledge-base",
  },
];

// --- Color helpers ---

const colorMap: Record<string, string> = {
  blue: "text-blue-400",
  green: "text-green-400",
  orange: "text-orange-400",
  red: "text-red-400",
};

const severityStyles: Record<string, { bg: string; text: string; dot: string }> = {
  critical: { bg: "bg-red-400/10", text: "text-red-400", dot: "bg-red-400" },
  warning: { bg: "bg-orange-400/10", text: "text-orange-400", dot: "bg-orange-400" },
  info: { bg: "bg-blue-400/10", text: "text-blue-400", dot: "bg-blue-400" },
};

const statusStyles: Record<string, string> = {
  completed: "text-green-400",
  running: "text-orange-400 animate-pulse",
  failed: "text-red-400",
};

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function DashboardPage() {
  const [liveIndicator] = useState(true);
  const [timeRange, setTimeRange] = useState("7d");

  const filteredScores = timeRange === "7d" ? driftScores.slice(-7) : driftScores;
  const maxScore = Math.max(...filteredScores.map((d) => d.score));

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#e5e5e5]">
      <Navbar />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-6 lg:p-8 overflow-auto">
          {/* Header */}
          <div className="mb-8">
            <div className="font-mono text-sm text-neutral-500 mb-2">
              ~/dashboard $ monitor --live
              <span className="animate-pulse text-green-400">_</span>
            </div>
            <div className="flex items-center gap-3">
              <h1
                className="text-3xl md:text-4xl font-black tracking-tighter"
                style={{ fontFamily: "Space Grotesk, sans-serif" }}
              >
                Dashboard
              </h1>
              {liveIndicator && (
                <span className="flex items-center gap-1.5 px-2 py-0.5 bg-green-400/10 border border-green-400/20 rounded font-mono text-xs text-green-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                  LIVE
                </span>
              )}
            </div>
          </div>

          {/* Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {metrics.map((m) => (
              <div
                key={m.id}
                className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-6 hover:border-neutral-700 transition-colors"
              >
                <div className="font-mono text-xs text-neutral-500 uppercase tracking-wider mb-2">
                  {m.label}
                </div>
                <div className="flex items-end gap-3">
                  <span
                    className={`text-3xl font-black tracking-tighter ${colorMap[m.color] || "text-[#e5e5e5]"}`}
                    style={{ fontFamily: "Space Grotesk, sans-serif" }}
                  >
                    {typeof m.value === "number" ? m.value.toLocaleString() : m.value}
                  </span>
                  <span
                    className={`font-mono text-xs mb-1 ${
                      (m.change ?? 0) > 0
                        ? m.color === "red" || m.color === "orange"
                          ? "text-red-400"
                          : "text-green-400"
                        : "text-green-400"
                    }`}
                  >
                    {(m.change ?? 0) > 0 ? "+" : ""}
                    {m.change} {m.changeLabel}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Drift Chart */}
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-6 mb-8">
            <div className="flex items-center justify-between mb-6">
              <div>
                <div className="font-mono text-xs text-neutral-500 uppercase tracking-wider mb-1">
                  Drift Score Timeline
                </div>
                <h2
                  className="text-xl font-bold tracking-tight"
                  style={{ fontFamily: "Space Grotesk, sans-serif" }}
                >
                  Recent Drift Activity
                </h2>
              </div>
              <div className="flex gap-2">
                {["7d", "14d", "30d"].map((range) => (
                  <button
                    key={range}
                    onClick={() => setTimeRange(range)}
                    className={`px-3 py-1 font-mono text-xs border rounded transition-colors ${timeRange === range ? "bg-green-400/10 border-green-400 text-green-400" : "border-neutral-700 text-neutral-400 hover:border-neutral-500 hover:text-[#e5e5e5]"}`}
                  >
                    {range}
                  </button>
                ))}
              </div>
            </div>
            {/* Simple bar chart visualization */}
            <div className="flex items-end gap-2 h-48">
              {filteredScores.map((d) => {
                const height = (d.score / maxScore) * 100;
                const color =
                  d.score > 0.4
                    ? "bg-red-400"
                    : d.score > 0.25
                    ? "bg-orange-400"
                    : "bg-green-400";
                return (
                  <div
                    key={d.date}
                    className="flex-1 flex flex-col items-center gap-2"
                  >
                    <span className="font-mono text-xs text-neutral-500">
                      {d.score.toFixed(2)}
                    </span>
                    <div className="w-full flex justify-center">
                      <div
                        className={`w-full max-w-[40px] ${color} rounded-t opacity-80 hover:opacity-100 transition-opacity`}
                        style={{ height: `${height}%` }}
                      />
                    </div>
                    <span className="font-mono text-[10px] text-neutral-600">
                      {d.date}
                    </span>
                  </div>
                );
              })}
            </div>
            {/* Threshold line label */}
            <div className="flex items-center gap-2 mt-4">
              <div className="h-px flex-1 border-t border-dashed border-orange-400/40" />
              <span className="font-mono text-[10px] text-orange-400">THRESHOLD 0.25</span>
              <div className="h-px flex-1 border-t border-dashed border-orange-400/40" />
            </div>
          </div>

          {/* Two-column: Alerts + Reports */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Alerts Feed */}
            <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <div className="font-mono text-xs text-neutral-500 uppercase tracking-wider mb-1">
                    Live Feed
                  </div>
                  <h2
                    className="text-xl font-bold tracking-tight"
                    style={{ fontFamily: "Space Grotesk, sans-serif" }}
                  >
                    Recent Alerts
                  </h2>
                </div>
                <a
                  href="/alerts"
                  className="font-mono text-xs text-green-400 hover:text-green-300 transition-colors"
                >
                  View all &rarr;
                </a>
              </div>
              <div className="space-y-3">
                {mockAlerts.map((alert) => {
                  const sev = severityStyles[alert.severity] || severityStyles.info;
                  return (
                    <div
                      key={alert.id}
                      className={`flex items-start gap-3 p-3 rounded-lg ${sev.bg} border border-neutral-800`}
                    >
                      <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${sev.dot}`} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`font-mono text-xs font-bold uppercase ${sev.text}`}>
                            {alert.severity}
                          </span>
                          <span className="font-mono text-[10px] text-neutral-600">
                            {formatTime(alert.timestamp)}
                          </span>
                        </div>
                        <div className="font-mono text-sm text-[#e5e5e5] truncate">
                          {alert.title}
                        </div>
                        <div className="font-mono text-xs text-neutral-500 mt-1 truncate">
                          {alert.description}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent Reports */}
            <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <div className="font-mono text-xs text-neutral-500 uppercase tracking-wider mb-1">
                    Generated Reports
                  </div>
                  <h2
                    className="text-xl font-bold tracking-tight"
                    style={{ fontFamily: "Space Grotesk, sans-serif" }}
                  >
                    Recent Reports
                  </h2>
                </div>
                <a
                  href="/reports"
                  className="font-mono text-xs text-green-400 hover:text-green-300 transition-colors"
                >
                  View all &rarr;
                </a>
              </div>
              <div className="space-y-3">
                {mockReports.map((report) => (
                  <div
                    key={report.id}
                    className="flex items-start gap-4 p-3 rounded-lg bg-neutral-800/30 border border-neutral-800 hover:border-neutral-700 transition-colors cursor-pointer"
                  >
                    <div className="shrink-0 mt-1">
                      <svg className="w-5 h-5 text-neutral-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                      </svg>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-sm text-[#e5e5e5] truncate mb-1">
                        {report.name}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[10px] text-neutral-600">
                          {formatDate(report.createdAt)}
                        </span>
                        <span className={`font-mono text-[10px] uppercase ${statusStyles[report.status]}`}>
                          {report.status}
                        </span>
                        <span className="font-mono text-[10px] text-neutral-600">
                          {report.metrics.drifted}/{report.metrics.total} drifted
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
