"use client";

import { useState } from "react";
import Sidebar from "@/components/layout/Sidebar";
import Navbar from "@/components/layout/Navbar";

// --- Mock Data ---

const llmMetrics = [
  {
    id: "hallucination",
    label: "Hallucination Score",
    value: 0.08,
    threshold: 0.1,
    trend: "up",
    trendValue: "+0.03",
    color: "orange",
    description: "Factual inconsistency rate across responses",
  },
  {
    id: "prompt-drift",
    label: "Prompt Drift",
    value: 0.12,
    threshold: 0.2,
    trend: "stable",
    trendValue: "+0.01",
    color: "green",
    description: "Distribution shift in prompt embeddings",
  },
  {
    id: "rag-relevance",
    label: "RAG Relevance",
    value: 0.74,
    threshold: 0.75,
    trend: "down",
    trendValue: "-0.06",
    color: "orange",
    description: "Retrieved context relevance to queries",
  },
  {
    id: "response-quality",
    label: "Response Quality",
    value: 0.91,
    threshold: 0.85,
    trend: "stable",
    trendValue: "+0.00",
    color: "green",
    description: "Overall coherence and helpfulness score",
  },
];

interface EvalTimelinePoint {
  time: string;
  hallucination: number;
  promptDrift: number;
  ragRelevance: number;
  quality: number;
}

const evalTimeline: EvalTimelinePoint[] = [
  { time: "00:00", hallucination: 0.04, promptDrift: 0.08, ragRelevance: 0.82, quality: 0.93 },
  { time: "02:00", hallucination: 0.05, promptDrift: 0.09, ragRelevance: 0.81, quality: 0.92 },
  { time: "04:00", hallucination: 0.04, promptDrift: 0.09, ragRelevance: 0.80, quality: 0.92 },
  { time: "06:00", hallucination: 0.06, promptDrift: 0.10, ragRelevance: 0.79, quality: 0.91 },
  { time: "08:00", hallucination: 0.05, promptDrift: 0.10, ragRelevance: 0.78, quality: 0.91 },
  { time: "10:00", hallucination: 0.07, promptDrift: 0.11, ragRelevance: 0.76, quality: 0.91 },
  { time: "12:00", hallucination: 0.08, promptDrift: 0.11, ragRelevance: 0.75, quality: 0.90 },
  { time: "14:00", hallucination: 0.08, promptDrift: 0.12, ragRelevance: 0.74, quality: 0.91 },
];

interface EvalDetail {
  id: string;
  prompt: string;
  response: string;
  model: string;
  timestamp: string;
  scores: {
    hallucination: number;
    relevance: number;
    coherence: number;
    toxicity: number;
    faithfulness: number;
  };
  status: "pass" | "warning" | "fail";
}

const evalDetails: EvalDetail[] = [
  {
    id: "eval-001",
    prompt: "What is the refund policy for subscription plans?",
    response: "Our refund policy allows cancellation within 30 days for a full refund. After 30 days, prorated refunds are available for annual plans...",
    model: "gpt-4-turbo",
    timestamp: "2026-04-09T14:22:00Z",
    scores: { hallucination: 0.02, relevance: 0.95, coherence: 0.97, toxicity: 0.00, faithfulness: 0.94 },
    status: "pass",
  },
  {
    id: "eval-002",
    prompt: "Explain the technical architecture of our data pipeline",
    response: "The data pipeline uses Apache Kafka for streaming ingestion, processes through Spark clusters, and stores results in a Delta Lake format...",
    model: "gpt-4-turbo",
    timestamp: "2026-04-09T14:18:00Z",
    scores: { hallucination: 0.15, relevance: 0.72, coherence: 0.88, toxicity: 0.00, faithfulness: 0.68 },
    status: "warning",
  },
  {
    id: "eval-003",
    prompt: "What were Q3 2025 revenue numbers?",
    response: "Q3 2025 revenue was $142M, up 23% year-over-year. The growth was primarily driven by enterprise expansion and new product launches...",
    model: "gpt-4-turbo",
    timestamp: "2026-04-09T14:10:00Z",
    scores: { hallucination: 0.42, relevance: 0.81, coherence: 0.91, toxicity: 0.00, faithfulness: 0.35 },
    status: "fail",
  },
  {
    id: "eval-004",
    prompt: "How do I reset my account password?",
    response: "To reset your password, go to Settings > Security > Change Password. Enter your current password, then your new password twice to confirm...",
    model: "gpt-4-turbo",
    timestamp: "2026-04-09T13:55:00Z",
    scores: { hallucination: 0.01, relevance: 0.98, coherence: 0.99, toxicity: 0.00, faithfulness: 0.97 },
    status: "pass",
  },
  {
    id: "eval-005",
    prompt: "Compare our product with Competitor X features",
    response: "Our product offers real-time monitoring while Competitor X uses batch processing. We support 100+ metrics compared to their 40...",
    model: "gpt-4-turbo",
    timestamp: "2026-04-09T13:42:00Z",
    scores: { hallucination: 0.22, relevance: 0.85, coherence: 0.90, toxicity: 0.01, faithfulness: 0.71 },
    status: "warning",
  },
];

// --- Helpers ---

const colorMap: Record<string, string> = {
  green: "text-green-400",
  orange: "text-orange-400",
  red: "text-red-400",
  blue: "text-blue-400",
};

const statusConfig: Record<string, { bg: string; text: string; label: string; border: string }> = {
  pass: { bg: "bg-green-400/10", text: "text-green-400", label: "PASS", border: "border-green-400/30" },
  warning: { bg: "bg-orange-400/10", text: "text-orange-400", label: "WARNING", border: "border-orange-400/30" },
  fail: { bg: "bg-red-400/10", text: "text-red-400", label: "FAIL", border: "border-red-400/30" },
};

function scoreColor(score: number, inverse = false): string {
  const v = inverse ? score : 1 - score;
  if (v > 0.85) return "text-green-400";
  if (v > 0.7) return "text-orange-400";
  return "text-red-400";
}

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
}

export default function LLMPage() {
  const [selectedEval, setSelectedEval] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#e5e5e5]">
      <Navbar />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-6 lg:p-8 overflow-auto">
          {/* Header */}
          <div className="mb-8">
            <div className="font-mono text-sm text-neutral-500 mb-2">
              ~/llm $ evaluate --comprehensive
              <span className="animate-pulse text-green-400">_</span>
            </div>
            <h1
              className="text-3xl md:text-4xl font-black tracking-tighter"
              style={{ fontFamily: "Space Grotesk, sans-serif" }}
            >
              LLM Monitoring
            </h1>
          </div>

          {/* Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {llmMetrics.map((m) => {
              const isAboveThreshold =
                m.id === "rag-relevance" || m.id === "response-quality"
                  ? m.value < m.threshold
                  : m.value > m.threshold;
              return (
                <div
                  key={m.id}
                  className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-6 hover:border-neutral-700 transition-colors"
                >
                  <div className="font-mono text-xs text-neutral-500 uppercase tracking-wider mb-3">
                    {m.label}
                  </div>
                  <div className="flex items-end gap-2 mb-2">
                    <span
                      className={`text-3xl font-black tracking-tighter ${colorMap[m.color]}`}
                      style={{ fontFamily: "Space Grotesk, sans-serif" }}
                    >
                      {m.value.toFixed(2)}
                    </span>
                    <span className={`font-mono text-xs mb-1 ${m.trend === "down" ? "text-red-400" : m.trend === "up" && m.color === "orange" ? "text-orange-400" : "text-green-400"}`}>
                      {m.trendValue}
                    </span>
                  </div>
                  {/* Threshold bar */}
                  <div className="relative h-1.5 bg-neutral-800 rounded-full overflow-hidden mb-2">
                    <div
                      className={`absolute left-0 top-0 h-full rounded-full ${
                        isAboveThreshold ? "bg-orange-400" : "bg-green-400"
                      }`}
                      style={{
                        width: `${Math.min(
                          (m.id === "rag-relevance" || m.id === "response-quality" ? m.value : m.value) * 100,
                          100
                        )}%`,
                      }}
                    />
                  </div>
                  <div className="font-mono text-[10px] text-neutral-600">
                    threshold: {m.threshold} | {m.description}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Evaluation Timeline */}
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-6 mb-8">
            <div className="mb-6">
              <div className="font-mono text-xs text-neutral-500 uppercase tracking-wider mb-1">
                Today&apos;s Metrics
              </div>
              <h2
                className="text-xl font-bold tracking-tight"
                style={{ fontFamily: "Space Grotesk, sans-serif" }}
              >
                Evaluation Timeline
              </h2>
            </div>
            <div className="flex items-center gap-6 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-3 h-1 rounded bg-red-400" />
                <span className="font-mono text-xs text-neutral-400">Hallucination</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-1 rounded bg-blue-400" />
                <span className="font-mono text-xs text-neutral-400">Prompt Drift</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-1 rounded bg-green-400" />
                <span className="font-mono text-xs text-neutral-400">RAG Relevance</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-1 rounded bg-orange-400" />
                <span className="font-mono text-xs text-neutral-400">Quality</span>
              </div>
            </div>
            {/* Multi-line chart */}
            <div className="relative h-48">
              <svg className="w-full h-full" viewBox={`0 0 ${evalTimeline.length * 120} 200`} preserveAspectRatio="none">
                {/* Hallucination line (scale 0-0.5 -> 0-200) */}
                <polyline
                  fill="none"
                  stroke="#f87171"
                  strokeWidth="2"
                  points={evalTimeline
                    .map((d, i) => `${i * 120 + 60},${200 - (d.hallucination / 0.5) * 180 - 10}`)
                    .join(" ")}
                />
                {/* Prompt Drift line (scale 0-0.5 -> 0-200) */}
                <polyline
                  fill="none"
                  stroke="#60a5fa"
                  strokeWidth="2"
                  points={evalTimeline
                    .map((d, i) => `${i * 120 + 60},${200 - (d.promptDrift / 0.5) * 180 - 10}`)
                    .join(" ")}
                />
                {/* RAG Relevance line (scale 0-1 -> 0-200) */}
                <polyline
                  fill="none"
                  stroke="#4ade80"
                  strokeWidth="2"
                  points={evalTimeline
                    .map((d, i) => `${i * 120 + 60},${200 - d.ragRelevance * 180 - 10}`)
                    .join(" ")}
                />
                {/* Quality line (scale 0-1 -> 0-200) */}
                <polyline
                  fill="none"
                  stroke="#fb923c"
                  strokeWidth="2"
                  points={evalTimeline
                    .map((d, i) => `${i * 120 + 60},${200 - d.quality * 180 - 10}`)
                    .join(" ")}
                />
              </svg>
            </div>
            <div className="flex justify-between mt-2">
              {evalTimeline.map((d) => (
                <span key={d.time} className="font-mono text-[10px] text-neutral-600">
                  {d.time}
                </span>
              ))}
            </div>
          </div>

          {/* Individual Evaluation Cards */}
          <div className="mb-6">
            <div className="font-mono text-xs text-neutral-500 uppercase tracking-wider mb-1">
              Recent Evaluations
            </div>
            <h2
              className="text-xl font-bold tracking-tight mb-6"
              style={{ fontFamily: "Space Grotesk, sans-serif" }}
            >
              Evaluation Details
            </h2>
          </div>
          <div className="space-y-4">
            {evalDetails.map((ev) => {
              const cfg = statusConfig[ev.status];
              const isExpanded = selectedEval === ev.id;
              return (
                <div
                  key={ev.id}
                  className={`bg-neutral-900/50 border rounded-lg overflow-hidden transition-colors cursor-pointer ${cfg.border} ${
                    isExpanded ? "border-opacity-100" : "border-neutral-800"
                  }`}
                  onClick={() => setSelectedEval(isExpanded ? null : ev.id)}
                >
                  {/* Header row */}
                  <div className="flex items-center gap-4 p-4">
                    <span
                      className={`inline-block px-2 py-0.5 rounded font-mono text-[10px] font-bold ${cfg.bg} ${cfg.text}`}
                    >
                      {cfg.label}
                    </span>
                    <span className="font-mono text-sm text-[#e5e5e5] flex-1 truncate">
                      {ev.prompt}
                    </span>
                    <span className="font-mono text-xs text-neutral-600 shrink-0">
                      {ev.model}
                    </span>
                    <span className="font-mono text-xs text-neutral-600 shrink-0">
                      {formatTime(ev.timestamp)}
                    </span>
                    <svg
                      className={`w-4 h-4 text-neutral-500 transition-transform ${
                        isExpanded ? "rotate-180" : ""
                      }`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                  {/* Expanded detail */}
                  {isExpanded && (
                    <div className="px-4 pb-4 border-t border-neutral-800">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
                        {/* Response preview */}
                        <div>
                          <div className="font-mono text-xs text-neutral-500 uppercase tracking-wider mb-2">
                            Response
                          </div>
                          <div className="bg-neutral-800/50 rounded p-3 font-mono text-sm text-neutral-300 leading-relaxed">
                            {ev.response}
                          </div>
                        </div>
                        {/* Scores */}
                        <div>
                          <div className="font-mono text-xs text-neutral-500 uppercase tracking-wider mb-2">
                            Scores
                          </div>
                          <div className="space-y-3">
                            {Object.entries(ev.scores).map(([key, val]) => {
                              const isInverse = key === "hallucination" || key === "toxicity";
                              const pct = isInverse ? val * 100 : val * 100;
                              const barColor = isInverse
                                ? val > 0.2
                                  ? "bg-red-400"
                                  : val > 0.1
                                  ? "bg-orange-400"
                                  : "bg-green-400"
                                : val > 0.85
                                ? "bg-green-400"
                                : val > 0.7
                                ? "bg-orange-400"
                                : "bg-red-400";
                              return (
                                <div key={key}>
                                  <div className="flex items-center justify-between mb-1">
                                    <span className="font-mono text-xs text-neutral-400 capitalize">
                                      {key.replace(/_/g, " ")}
                                    </span>
                                    <span className={`font-mono text-xs font-bold ${scoreColor(val, !isInverse)}`}>
                                      {val.toFixed(2)}
                                    </span>
                                  </div>
                                  <div className="h-1.5 bg-neutral-800 rounded-full overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${barColor}`}
                                      style={{ width: `${Math.min(pct, 100)}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </main>
      </div>
    </div>
  );
}
