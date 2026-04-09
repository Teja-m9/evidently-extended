"use client";

import { useState } from "react";
import Sidebar from "@/components/layout/Sidebar";
import Navbar from "@/components/layout/Navbar";

// --- Mock Data ---

const features = [
  "user_age",
  "session_duration",
  "purchase_amount",
  "page_views",
  "days_since_last_login",
  "cart_value",
  "click_through_rate",
  "bounce_rate",
  "avg_response_time",
  "feature_usage_count",
];

const methods = ["PSI", "MMD", "CUSUM", "Wasserstein"] as const;

interface DriftResultRow {
  feature: string;
  psi: number;
  mmd: number;
  cusum: number;
  wasserstein: number;
  status: "drifted" | "warning" | "stable";
}

const driftResults: DriftResultRow[] = [
  { feature: "user_age", psi: 0.87, mmd: 0.72, cusum: 12.4, wasserstein: 0.65, status: "drifted" },
  { feature: "session_duration", psi: 0.34, mmd: 0.28, cusum: 6.1, wasserstein: 0.31, status: "warning" },
  { feature: "purchase_amount", psi: 0.08, mmd: 0.05, cusum: 1.2, wasserstein: 0.04, status: "stable" },
  { feature: "page_views", psi: 0.52, mmd: 0.41, cusum: 8.7, wasserstein: 0.44, status: "drifted" },
  { feature: "days_since_last_login", psi: 0.11, mmd: 0.09, cusum: 2.1, wasserstein: 0.08, status: "stable" },
  { feature: "cart_value", psi: 0.29, mmd: 0.22, cusum: 5.3, wasserstein: 0.26, status: "warning" },
  { feature: "click_through_rate", psi: 0.61, mmd: 0.48, cusum: 9.9, wasserstein: 0.51, status: "drifted" },
  { feature: "bounce_rate", psi: 0.15, mmd: 0.11, cusum: 2.8, wasserstein: 0.12, status: "stable" },
  { feature: "avg_response_time", psi: 0.05, mmd: 0.03, cusum: 0.8, wasserstein: 0.02, status: "stable" },
  { feature: "feature_usage_count", psi: 0.41, mmd: 0.35, cusum: 7.2, wasserstein: 0.38, status: "warning" },
];

// Distribution bins for reference vs current
const distributionBins = Array.from({ length: 20 }, (_, i) => {
  const x = i * 5;
  const refHeight = Math.exp(-((i - 10) ** 2) / 18) * 100;
  const curHeight = Math.exp(-((i - 12) ** 2) / 22) * 85 + Math.random() * 10;
  return { bin: `${x}-${x + 5}`, reference: Math.round(refHeight), current: Math.round(curHeight) };
});

const timelineData = [
  { date: "Mar 10", score: 0.08 },
  { date: "Mar 13", score: 0.09 },
  { date: "Mar 16", score: 0.11 },
  { date: "Mar 19", score: 0.10 },
  { date: "Mar 22", score: 0.14 },
  { date: "Mar 25", score: 0.19 },
  { date: "Mar 28", score: 0.22 },
  { date: "Mar 31", score: 0.31 },
  { date: "Apr 03", score: 0.45 },
  { date: "Apr 06", score: 0.62 },
  { date: "Apr 09", score: 0.87 },
];

// --- Helpers ---

const statusBadge: Record<string, { bg: string; text: string; label: string }> = {
  drifted: { bg: "bg-red-400/10", text: "text-red-400", label: "DRIFTED" },
  warning: { bg: "bg-orange-400/10", text: "text-orange-400", label: "WARNING" },
  stable: { bg: "bg-green-400/10", text: "text-green-400", label: "STABLE" },
};

export default function DriftPage() {
  const [selectedFeature, setSelectedFeature] = useState("user_age");
  const [selectedMethod, setSelectedMethod] = useState<(typeof methods)[number]>("PSI");

  const maxTimeline = Math.max(...timelineData.map((d) => d.score));
  const maxDist = Math.max(
    ...distributionBins.map((b) => Math.max(b.reference, b.current))
  );

  const driftedCount = driftResults.filter((r) => r.status === "drifted").length;
  const warningCount = driftResults.filter((r) => r.status === "warning").length;
  const stableCount = driftResults.filter((r) => r.status === "stable").length;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#e5e5e5]">
      <Navbar />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-6 lg:p-8 overflow-auto">
          {/* Header */}
          <div className="mb-8">
            <div className="font-mono text-sm text-neutral-500 mb-2">
              ~/drift $ detect --method all
              <span className="animate-pulse text-green-400">_</span>
            </div>
            <h1
              className="text-3xl md:text-4xl font-black tracking-tighter"
              style={{ fontFamily: "Space Grotesk, sans-serif" }}
            >
              Drift Detection
            </h1>
          </div>

          {/* Summary bar */}
          <div className="grid grid-cols-3 gap-4 mb-8">
            <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-4 text-center">
              <div className="font-mono text-2xl font-black text-red-400" style={{ fontFamily: "Space Grotesk, sans-serif" }}>
                {driftedCount}
              </div>
              <div className="font-mono text-xs text-neutral-500">Drifted</div>
            </div>
            <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-4 text-center">
              <div className="font-mono text-2xl font-black text-orange-400" style={{ fontFamily: "Space Grotesk, sans-serif" }}>
                {warningCount}
              </div>
              <div className="font-mono text-xs text-neutral-500">Warning</div>
            </div>
            <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-4 text-center">
              <div className="font-mono text-2xl font-black text-green-400" style={{ fontFamily: "Space Grotesk, sans-serif" }}>
                {stableCount}
              </div>
              <div className="font-mono text-xs text-neutral-500">Stable</div>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap gap-4 mb-8">
            <div className="flex flex-col gap-1">
              <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider">
                Feature
              </label>
              <select
                value={selectedFeature}
                onChange={(e) => setSelectedFeature(e.target.value)}
                className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none transition-colors"
              >
                {features.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider">
                Method
              </label>
              <div className="flex gap-1">
                {methods.map((m) => (
                  <button
                    key={m}
                    onClick={() => setSelectedMethod(m)}
                    className={`px-3 py-2 font-mono text-sm rounded border transition-colors ${
                      selectedMethod === m
                        ? "bg-green-400/10 border-green-400 text-green-400"
                        : "bg-neutral-900 border-neutral-700 text-neutral-400 hover:border-neutral-500"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Distribution Comparison */}
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-6 mb-8">
            <div className="mb-6">
              <div className="font-mono text-xs text-neutral-500 uppercase tracking-wider mb-1">
                Distribution Comparison
              </div>
              <h2
                className="text-xl font-bold tracking-tight"
                style={{ fontFamily: "Space Grotesk, sans-serif" }}
              >
                {selectedFeature}{" "}
                <span className="text-neutral-500 text-base font-normal">
                  / {selectedMethod}
                </span>
              </h2>
            </div>
            <div className="flex items-center gap-6 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded bg-blue-400/60" />
                <span className="font-mono text-xs text-neutral-400">Reference</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded bg-orange-400/60" />
                <span className="font-mono text-xs text-neutral-400">Current</span>
              </div>
            </div>
            {/* Overlapping bar chart */}
            <div className="flex items-end gap-[2px] h-48">
              {distributionBins.map((bin, i) => {
                const refH = (bin.reference / maxDist) * 100;
                const curH = (bin.current / maxDist) * 100;
                return (
                  <div key={i} className="flex-1 relative flex items-end justify-center" title={`${bin.bin}: ref=${bin.reference}, cur=${bin.current}`}>
                    <div
                      className="absolute bottom-0 w-full bg-blue-400/30 rounded-t"
                      style={{ height: `${refH}%` }}
                    />
                    <div
                      className="absolute bottom-0 w-full bg-orange-400/40 rounded-t"
                      style={{ height: `${curH}%` }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between mt-2">
              <span className="font-mono text-[10px] text-neutral-600">0</span>
              <span className="font-mono text-[10px] text-neutral-600">50</span>
              <span className="font-mono text-[10px] text-neutral-600">100</span>
            </div>
          </div>

          {/* Results Table */}
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg overflow-hidden mb-8">
            <div className="p-6 border-b border-neutral-800">
              <div className="font-mono text-xs text-neutral-500 uppercase tracking-wider mb-1">
                Feature Analysis
              </div>
              <h2
                className="text-xl font-bold tracking-tight"
                style={{ fontFamily: "Space Grotesk, sans-serif" }}
              >
                Drift Results
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-neutral-800">
                    <th className="text-left px-6 py-3 font-mono text-xs text-neutral-500 uppercase tracking-wider">
                      Feature
                    </th>
                    <th className="text-right px-4 py-3 font-mono text-xs text-neutral-500 uppercase tracking-wider">
                      PSI
                    </th>
                    <th className="text-right px-4 py-3 font-mono text-xs text-neutral-500 uppercase tracking-wider">
                      MMD
                    </th>
                    <th className="text-right px-4 py-3 font-mono text-xs text-neutral-500 uppercase tracking-wider">
                      CUSUM
                    </th>
                    <th className="text-right px-4 py-3 font-mono text-xs text-neutral-500 uppercase tracking-wider">
                      Wasserstein
                    </th>
                    <th className="text-center px-6 py-3 font-mono text-xs text-neutral-500 uppercase tracking-wider">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {driftResults.map((row) => {
                    const badge = statusBadge[row.status];
                    return (
                      <tr
                        key={row.feature}
                        className="border-b border-neutral-800/50 hover:bg-neutral-800/20 transition-colors cursor-pointer"
                      >
                        <td className="px-6 py-4 font-mono text-sm text-[#e5e5e5]">
                          {row.feature}
                        </td>
                        <td className={`px-4 py-4 font-mono text-sm text-right ${row.psi > 0.25 ? "text-red-400" : row.psi > 0.15 ? "text-orange-400" : "text-green-400"}`}>
                          {row.psi.toFixed(2)}
                        </td>
                        <td className={`px-4 py-4 font-mono text-sm text-right ${row.mmd > 0.2 ? "text-red-400" : row.mmd > 0.1 ? "text-orange-400" : "text-green-400"}`}>
                          {row.mmd.toFixed(2)}
                        </td>
                        <td className={`px-4 py-4 font-mono text-sm text-right ${row.cusum > 8 ? "text-red-400" : row.cusum > 4 ? "text-orange-400" : "text-green-400"}`}>
                          {row.cusum.toFixed(1)}
                        </td>
                        <td className={`px-4 py-4 font-mono text-sm text-right ${row.wasserstein > 0.3 ? "text-red-400" : row.wasserstein > 0.15 ? "text-orange-400" : "text-green-400"}`}>
                          {row.wasserstein.toFixed(2)}
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded font-mono text-[10px] font-bold ${badge.bg} ${badge.text}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Historical Timeline */}
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-6">
            <div className="mb-6">
              <div className="font-mono text-xs text-neutral-500 uppercase tracking-wider mb-1">
                Historical Trend
              </div>
              <h2
                className="text-xl font-bold tracking-tight"
                style={{ fontFamily: "Space Grotesk, sans-serif" }}
              >
                {selectedFeature} Drift Timeline
              </h2>
            </div>
            {/* Line-like chart with connected dots */}
            <div className="relative h-48">
              {/* Threshold line */}
              <div
                className="absolute left-0 right-0 border-t border-dashed border-orange-400/40"
                style={{ bottom: `${(0.25 / maxTimeline) * 100}%` }}
              >
                <span className="absolute right-0 -top-4 font-mono text-[10px] text-orange-400">
                  threshold
                </span>
              </div>
              {/* SVG line chart */}
              <svg className="w-full h-full" viewBox={`0 0 ${timelineData.length * 100} 200`} preserveAspectRatio="none">
                {/* Line */}
                <polyline
                  fill="none"
                  stroke="#4ade80"
                  strokeWidth="2"
                  points={timelineData
                    .map((d, i) => {
                      const x = i * (100) + 50;
                      const y = 200 - (d.score / maxTimeline) * 180 - 10;
                      return `${x},${y}`;
                    })
                    .join(" ")}
                />
                {/* Dots */}
                {timelineData.map((d, i) => {
                  const x = i * 100 + 50;
                  const y = 200 - (d.score / maxTimeline) * 180 - 10;
                  const color =
                    d.score > 0.4 ? "#f87171" : d.score > 0.25 ? "#fb923c" : "#4ade80";
                  return (
                    <circle
                      key={i}
                      cx={x}
                      cy={y}
                      r="5"
                      fill={color}
                    />
                  );
                })}
              </svg>
            </div>
            {/* X-axis labels */}
            <div className="flex justify-between mt-2">
              {timelineData.map((d) => (
                <span key={d.date} className="font-mono text-[10px] text-neutral-600">
                  {d.date}
                </span>
              ))}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
