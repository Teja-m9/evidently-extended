"use client";

import { useState } from "react";
import Sidebar from "@/components/layout/Sidebar";
import Navbar from "@/components/layout/Navbar";

// --- Mock Data ---

interface ReportItem {
  id: string;
  name: string;
  type: "drift" | "llm" | "performance" | "data-quality" | "comprehensive";
  createdAt: string;
  status: "completed" | "running" | "failed" | "scheduled";
  project: string;
  metrics: {
    total: number;
    passed: number;
    warnings: number;
    failed: number;
  };
  duration: string;
  size: string;
}

const mockReports: ReportItem[] = [
  {
    id: "rpt-001",
    name: "Weekly Drift Report - Churn Model",
    type: "drift",
    createdAt: "2026-04-09T08:00:00Z",
    status: "completed",
    project: "churn-prediction",
    metrics: { total: 24, passed: 21, warnings: 2, failed: 1 },
    duration: "2m 14s",
    size: "4.2 MB",
  },
  {
    id: "rpt-002",
    name: "LLM Evaluation Summary - Support Bot",
    type: "llm",
    createdAt: "2026-04-09T06:00:00Z",
    status: "completed",
    project: "support-bot",
    metrics: { total: 847, passed: 801, warnings: 38, failed: 8 },
    duration: "5m 32s",
    size: "12.8 MB",
  },
  {
    id: "rpt-003",
    name: "Daily Monitoring Digest",
    type: "comprehensive",
    createdAt: "2026-04-09T14:30:00Z",
    status: "running",
    project: "all",
    metrics: { total: 42, passed: 38, warnings: 3, failed: 1 },
    duration: "~3m",
    size: "~8 MB",
  },
  {
    id: "rpt-004",
    name: "Monthly Performance - Fraud Detection",
    type: "performance",
    createdAt: "2026-04-08T00:00:00Z",
    status: "completed",
    project: "fraud-detection",
    metrics: { total: 15, passed: 15, warnings: 0, failed: 0 },
    duration: "1m 45s",
    size: "3.1 MB",
  },
  {
    id: "rpt-005",
    name: "Data Quality Audit - Q1 2026",
    type: "data-quality",
    createdAt: "2026-04-07T10:00:00Z",
    status: "completed",
    project: "churn-prediction",
    metrics: { total: 36, passed: 30, warnings: 4, failed: 2 },
    duration: "8m 12s",
    size: "22.4 MB",
  },
  {
    id: "rpt-006",
    name: "RAG Quality Baseline Report",
    type: "llm",
    createdAt: "2026-04-06T14:00:00Z",
    status: "completed",
    project: "knowledge-base",
    metrics: { total: 6, passed: 5, warnings: 1, failed: 0 },
    duration: "1m 03s",
    size: "1.8 MB",
  },
  {
    id: "rpt-007",
    name: "Recommendation Engine Drift Report",
    type: "drift",
    createdAt: "2026-04-05T08:00:00Z",
    status: "completed",
    project: "recommendations",
    metrics: { total: 18, passed: 14, warnings: 3, failed: 1 },
    duration: "1m 58s",
    size: "3.7 MB",
  },
  {
    id: "rpt-008",
    name: "Failed: Ad-hoc Analysis Batch #42",
    type: "comprehensive",
    createdAt: "2026-04-04T16:00:00Z",
    status: "failed",
    project: "fraud-detection",
    metrics: { total: 0, passed: 0, warnings: 0, failed: 0 },
    duration: "0m 22s",
    size: "0 MB",
  },
  {
    id: "rpt-009",
    name: "Scheduled: Weekly Full Audit",
    type: "comprehensive",
    createdAt: "2026-04-10T08:00:00Z",
    status: "scheduled",
    project: "all",
    metrics: { total: 0, passed: 0, warnings: 0, failed: 0 },
    duration: "--",
    size: "--",
  },
];

// --- Helpers ---

const statusConfig: Record<string, { bg: string; text: string; label: string; icon: string }> = {
  completed: { bg: "bg-green-400/10", text: "text-green-400", label: "COMPLETED", icon: "check" },
  running: { bg: "bg-orange-400/10", text: "text-orange-400", label: "RUNNING", icon: "spinner" },
  failed: { bg: "bg-red-400/10", text: "text-red-400", label: "FAILED", icon: "x" },
  scheduled: { bg: "bg-blue-400/10", text: "text-blue-400", label: "SCHEDULED", icon: "clock" },
};

const typeColors: Record<string, string> = {
  drift: "text-orange-400",
  llm: "text-blue-400",
  performance: "text-green-400",
  "data-quality": "text-red-400",
  comprehensive: "text-neutral-300",
};

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
}

export default function ReportsPage() {
  const [reports, setReports] = useState(mockReports);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [reportName, setReportName] = useState("");
  const [reportType, setReportType] = useState<ReportItem["type"]>("drift");
  const [reportProject, setReportProject] = useState("all");
  const [reportFormat, setReportFormat] = useState("html");

  const handleGenerate = () => {
    if (!reportName.trim()) return;
    const nr: ReportItem = {
      id: `rpt-${Date.now()}`, name: reportName, type: reportType,
      createdAt: new Date().toISOString(), status: "running", project: reportProject,
      metrics: { total: 0, passed: 0, warnings: 0, failed: 0 }, duration: "~1m", size: "~1 MB",
    };
    setReports((prev) => [nr, ...prev]);
    setReportName(""); setShowCreateModal(false);
    setTimeout(() => {
      setReports((prev) => prev.map((r) => r.id === nr.id ? { ...r, status: "completed" as const, metrics: { total: 20, passed: 17, warnings: 2, failed: 1 }, duration: "1m 12s", size: "3.4 MB" } : r));
    }, 4000);
  };

  const completedCount = reports.filter((r) => r.status === "completed").length;
  const runningCount = reports.filter((r) => r.status === "running").length;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#e5e5e5]">
      <Navbar />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-6 lg:p-8 overflow-auto">
          {/* Header */}
          <div className="mb-8 flex items-start justify-between">
            <div>
              <div className="font-mono text-sm text-neutral-500 mb-2">
                ~/reports $ generate --format html
                <span className="animate-pulse text-green-400">_</span>
              </div>
              <h1
                className="text-3xl md:text-4xl font-black tracking-tighter"
                style={{ fontFamily: "Space Grotesk, sans-serif" }}
              >
                Reports
              </h1>
            </div>
            <button
              onClick={() => setShowCreateModal(!showCreateModal)}
              className="px-5 py-2.5 font-mono text-sm bg-green-400 text-black font-bold rounded hover:bg-green-300 transition-colors"
            >
              + New Report
            </button>
          </div>

          {/* Quick stats */}
          <div className="flex gap-6 mb-8 font-mono text-sm">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-400" />
              <span className="text-neutral-400">{completedCount} completed</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-orange-400 animate-pulse" />
              <span className="text-neutral-400">{runningCount} running</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-neutral-600" />
              <span className="text-neutral-400">{reports.length} total</span>
            </div>
          </div>

          {/* Create Report Modal */}
          {showCreateModal && (
            <div className="bg-neutral-900/50 border border-green-400/30 rounded-lg p-6 mb-8">
              <h3
                className="text-lg font-bold tracking-tight mb-4"
                style={{ fontFamily: "Space Grotesk, sans-serif" }}
              >
                Create New Report
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div className="flex flex-col gap-1">
                  <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider">
                    Report Name
                  </label>
                  <input
                    type="text" value={reportName} onChange={(e) => setReportName(e.target.value)}
                    placeholder="e.g., Weekly Drift Report"
                    className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider">
                    Type
                  </label>
                  <select value={reportType} onChange={(e) => setReportType(e.target.value as ReportItem["type"])} className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none">
                    <option value="drift">Drift Analysis</option>
                    <option value="llm">LLM Evaluation</option>
                    <option value="performance">Performance</option>
                    <option value="data-quality">Data Quality</option>
                    <option value="comprehensive">Comprehensive</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider">
                    Project
                  </label>
                  <select value={reportProject} onChange={(e) => setReportProject(e.target.value)} className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none">
                    <option value="all">All Projects</option>
                    <option value="churn-prediction">churn-prediction</option>
                    <option value="fraud-detection">fraud-detection</option>
                    <option value="support-bot">support-bot</option>
                    <option value="knowledge-base">knowledge-base</option>
                    <option value="recommendations">recommendations</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider">
                    Format
                  </label>
                  <select value={reportFormat} onChange={(e) => setReportFormat(e.target.value)} className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none">
                    <option value="html">HTML</option>
                    <option value="json">JSON</option>
                    <option value="pdf">PDF</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-3">
                <button onClick={handleGenerate} className="px-4 py-2 font-mono text-xs bg-green-400 text-black font-bold rounded hover:bg-green-300 transition-colors">
                  Generate Report
                </button>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 font-mono text-xs border border-neutral-700 rounded text-neutral-400 hover:border-neutral-500 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Reports Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {reports.map((report) => {
              const status = statusConfig[report.status];
              const totalChecks = report.metrics.total;
              const passRate = totalChecks > 0 ? ((report.metrics.passed / totalChecks) * 100).toFixed(0) : "--";
              return (
                <div
                  key={report.id}
                  className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-6 hover:border-neutral-700 transition-colors cursor-pointer group"
                >
                  {/* Header */}
                  <div className="flex items-start justify-between mb-4">
                    <span className={`inline-block px-2 py-0.5 rounded font-mono text-[10px] font-bold ${status.bg} ${status.text}`}>
                      {status.label}
                    </span>
                    <span className={`font-mono text-[10px] ${typeColors[report.type]}`}>
                      {report.type.toUpperCase()}
                    </span>
                  </div>

                  {/* Name */}
                  <h3 className="font-mono text-sm text-[#e5e5e5] mb-3 group-hover:text-green-400 transition-colors leading-snug">
                    {report.name}
                  </h3>

                  {/* Meta */}
                  <div className="flex items-center gap-3 mb-4">
                    <span className="font-mono text-[10px] text-neutral-600">
                      {formatDate(report.createdAt)}
                    </span>
                    <span className="font-mono text-[10px] text-neutral-600">
                      {formatTime(report.createdAt)}
                    </span>
                    <span className="font-mono text-[10px] text-neutral-700 px-1.5 py-0.5 bg-neutral-800/50 rounded">
                      {report.project}
                    </span>
                  </div>

                  {/* Metrics summary */}
                  {totalChecks > 0 && (
                    <div className="mb-4">
                      <div className="flex items-center gap-1 h-2 rounded-full overflow-hidden bg-neutral-800">
                        {report.metrics.passed > 0 && (
                          <div
                            className="h-full bg-green-400 rounded-l"
                            style={{ width: `${(report.metrics.passed / totalChecks) * 100}%` }}
                          />
                        )}
                        {report.metrics.warnings > 0 && (
                          <div
                            className="h-full bg-orange-400"
                            style={{ width: `${(report.metrics.warnings / totalChecks) * 100}%` }}
                          />
                        )}
                        {report.metrics.failed > 0 && (
                          <div
                            className="h-full bg-red-400 rounded-r"
                            style={{ width: `${(report.metrics.failed / totalChecks) * 100}%` }}
                          />
                        )}
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <div className="flex gap-3">
                          <span className="font-mono text-[10px] text-green-400">
                            {report.metrics.passed} passed
                          </span>
                          <span className="font-mono text-[10px] text-orange-400">
                            {report.metrics.warnings} warn
                          </span>
                          <span className="font-mono text-[10px] text-red-400">
                            {report.metrics.failed} fail
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-neutral-500">
                          {passRate}%
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Footer */}
                  <div className="flex items-center justify-between pt-3 border-t border-neutral-800">
                    <span className="font-mono text-[10px] text-neutral-600">
                      {report.duration}
                    </span>
                    <span className="font-mono text-[10px] text-neutral-600">
                      {report.size}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </main>
      </div>
    </div>
  );
}
