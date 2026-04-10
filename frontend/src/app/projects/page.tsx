"use client";

import { useState } from "react";
import Sidebar from "@/components/layout/Sidebar";
import Navbar from "@/components/layout/Navbar";

// --- Mock Data ---

interface ProjectItem {
  id: string;
  name: string;
  description: string;
  models: number;
  features: number;
  lastActivity: string;
  status: "active" | "paused" | "archived";
  driftStatus: "healthy" | "warning" | "critical";
  owner: string;
  tags: string[];
  metrics: {
    predictionsToday: number;
    avgLatency: string;
    driftScore: number;
  };
}

const mockProjects: ProjectItem[] = [
  {
    id: "proj-001",
    name: "churn-prediction",
    description: "Customer churn prediction model using gradient boosting. Tracks user engagement patterns and subscription behavior to identify at-risk accounts.",
    models: 3,
    features: 24,
    lastActivity: "2026-04-09T14:23:00Z",
    status: "active",
    driftStatus: "critical",
    owner: "ml-team",
    tags: ["production", "classification", "xgboost"],
    metrics: { predictionsToday: 12482, avgLatency: "45ms", driftScore: 0.87 },
  },
  {
    id: "proj-002",
    name: "fraud-detection",
    description: "Real-time fraud detection system for payment transactions. Uses ensemble of models with streaming feature pipeline.",
    models: 2,
    features: 15,
    lastActivity: "2026-04-09T14:10:00Z",
    status: "active",
    driftStatus: "healthy",
    owner: "security-team",
    tags: ["production", "real-time", "ensemble"],
    metrics: { predictionsToday: 89341, avgLatency: "12ms", driftScore: 0.05 },
  },
  {
    id: "proj-003",
    name: "support-bot",
    description: "LLM-powered customer support chatbot using GPT-4 with RAG. Handles Tier 1 support inquiries across product documentation.",
    models: 1,
    features: 0,
    lastActivity: "2026-04-09T13:45:00Z",
    status: "active",
    driftStatus: "warning",
    owner: "ai-team",
    tags: ["production", "llm", "rag", "gpt-4"],
    metrics: { predictionsToday: 1847, avgLatency: "1.2s", driftScore: 0.12 },
  },
  {
    id: "proj-004",
    name: "knowledge-base",
    description: "Internal knowledge base Q&A system with RAG pipeline. Indexes engineering documentation, runbooks, and post-mortems.",
    models: 1,
    features: 0,
    lastActivity: "2026-04-09T09:30:00Z",
    status: "active",
    driftStatus: "warning",
    owner: "platform-team",
    tags: ["internal", "llm", "rag"],
    metrics: { predictionsToday: 423, avgLatency: "890ms", driftScore: 0.18 },
  },
  {
    id: "proj-005",
    name: "recommendations",
    description: "Product recommendation engine using collaborative filtering and content-based features. Serves homepage and checkout page widgets.",
    models: 2,
    features: 18,
    lastActivity: "2026-04-09T10:00:00Z",
    status: "active",
    driftStatus: "healthy",
    owner: "ml-team",
    tags: ["production", "ranking", "collaborative-filtering"],
    metrics: { predictionsToday: 234891, avgLatency: "8ms", driftScore: 0.09 },
  },
  {
    id: "proj-006",
    name: "pricing-optimizer",
    description: "Dynamic pricing optimization model for e-commerce catalog. Adjusts prices based on demand, competition, and inventory signals.",
    models: 1,
    features: 12,
    lastActivity: "2026-04-06T16:00:00Z",
    status: "paused",
    driftStatus: "healthy",
    owner: "data-science",
    tags: ["staging", "regression", "pricing"],
    metrics: { predictionsToday: 0, avgLatency: "--", driftScore: 0.03 },
  },
  {
    id: "proj-007",
    name: "legacy-classifier-v1",
    description: "Deprecated email classification model. Replaced by support-bot LLM pipeline. Kept for historical comparison.",
    models: 1,
    features: 8,
    lastActivity: "2026-02-15T12:00:00Z",
    status: "archived",
    driftStatus: "healthy",
    owner: "ml-team",
    tags: ["archived", "classification", "legacy"],
    metrics: { predictionsToday: 0, avgLatency: "--", driftScore: 0.0 },
  },
];

// --- Helpers ---

const statusConfig: Record<string, { bg: string; text: string; label: string }> = {
  active: { bg: "bg-green-400/10", text: "text-green-400", label: "ACTIVE" },
  paused: { bg: "bg-orange-400/10", text: "text-orange-400", label: "PAUSED" },
  archived: { bg: "bg-neutral-800", text: "text-neutral-500", label: "ARCHIVED" },
};

const driftStatusConfig: Record<string, { bg: string; text: string; dot: string }> = {
  healthy: { bg: "bg-green-400/10", text: "text-green-400", dot: "bg-green-400" },
  warning: { bg: "bg-orange-400/10", text: "text-orange-400", dot: "bg-orange-400" },
  critical: { bg: "bg-red-400/10", text: "text-red-400", dot: "bg-red-400" },
};

function timeAgo(iso: string): string {
  const now = new Date("2026-04-09T15:00:00Z");
  const d = new Date(iso);
  const diffMs = now.getTime() - d.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  const diffMo = Math.floor(diffDay / 30);
  return `${diffMo}mo ago`;
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState(mockProjects);
  const [showCreate, setShowCreate] = useState(false);
  const [filterStatus, setFilterStatus] = useState<"all" | "active" | "paused" | "archived">("all");
  const [projName, setProjName] = useState("");
  const [projOwner, setProjOwner] = useState("");
  const [projDesc, setProjDesc] = useState("");
  const [projTags, setProjTags] = useState("");

  const handleCreateProject = () => {
    if (!projName.trim()) return;
    const np: ProjectItem = {
      id: `proj-${Date.now()}`, name: projName.trim(), description: projDesc, models: 0, features: 0,
      lastActivity: new Date().toISOString(), status: "active", driftStatus: "healthy", owner: projOwner || "you",
      tags: projTags.split(",").map((t) => t.trim()).filter(Boolean),
      metrics: { predictionsToday: 0, avgLatency: "--", driftScore: 0 },
    };
    setProjects((prev) => [np, ...prev]);
    setProjName(""); setProjOwner(""); setProjDesc(""); setProjTags(""); setShowCreate(false);
  };

  const filtered = projects.filter((p) => {
    if (filterStatus === "all") return true;
    return p.status === filterStatus;
  });

  const activeCount = projects.filter((p) => p.status === "active").length;
  const totalModels = projects.reduce((sum, p) => sum + p.models, 0);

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
                ~/projects $ ls -la
                <span className="animate-pulse text-green-400">_</span>
              </div>
              <h1
                className="text-3xl md:text-4xl font-black tracking-tighter"
                style={{ fontFamily: "Space Grotesk, sans-serif" }}
              >
                Projects
              </h1>
            </div>
            <button
              onClick={() => setShowCreate(!showCreate)}
              className="px-5 py-2.5 font-mono text-sm bg-green-400 text-black font-bold rounded hover:bg-green-300 transition-colors"
            >
              + New Project
            </button>
          </div>

          {/* Quick stats */}
          <div className="flex gap-6 mb-8 font-mono text-sm">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-400" />
              <span className="text-neutral-400">{activeCount} active projects</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-blue-400" />
              <span className="text-neutral-400">{totalModels} total models</span>
            </div>
          </div>

          {/* Filters */}
          <div className="flex gap-1 mb-8">
            {(["all", "active", "paused", "archived"] as const).map((s) => (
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

          {/* Create Project Form */}
          {showCreate && (
            <div className="bg-neutral-900/50 border border-green-400/30 rounded-lg p-6 mb-8">
              <h3
                className="text-lg font-bold tracking-tight mb-4"
                style={{ fontFamily: "Space Grotesk, sans-serif" }}
              >
                Create New Project
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div className="flex flex-col gap-1">
                  <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider">
                    Project Name
                  </label>
                  <input
                    type="text" value={projName} onChange={(e) => setProjName(e.target.value)}
                    placeholder="e.g., my-ml-project"
                    className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider">
                    Owner
                  </label>
                  <input
                    type="text" value={projOwner} onChange={(e) => setProjOwner(e.target.value)}
                    placeholder="e.g., ml-team"
                    className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1 md:col-span-2">
                  <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider">
                    Description
                  </label>
                  <textarea
                    value={projDesc} onChange={(e) => setProjDesc(e.target.value)}
                    placeholder="Describe what this project monitors..."
                    rows={3}
                    className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none resize-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider">
                    Tags (comma-separated)
                  </label>
                  <input
                    type="text" value={projTags} onChange={(e) => setProjTags(e.target.value)}
                    placeholder="e.g., production, classification"
                    className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex gap-3">
                <button onClick={handleCreateProject} className="px-4 py-2 font-mono text-xs bg-green-400 text-black font-bold rounded hover:bg-green-300 transition-colors">
                  Create Project
                </button>
                <button
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 font-mono text-xs border border-neutral-700 rounded text-neutral-400 hover:border-neutral-500 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Project Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filtered.map((project) => {
              const status = statusConfig[project.status];
              const drift = driftStatusConfig[project.driftStatus];
              return (
                <div
                  key={project.id}
                  className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-6 hover:border-neutral-700 transition-colors cursor-pointer group"
                >
                  {/* Top row */}
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <h3
                        className="text-lg font-bold tracking-tight group-hover:text-green-400 transition-colors"
                        style={{ fontFamily: "Space Grotesk, sans-serif" }}
                      >
                        {project.name}
                      </h3>
                      <span className={`inline-block px-2 py-0.5 rounded font-mono text-[10px] font-bold ${status.bg} ${status.text}`}>
                        {status.label}
                      </span>
                    </div>
                    <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded font-mono text-[10px] ${drift.bg} ${drift.text}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${drift.dot} ${project.driftStatus === "critical" ? "animate-pulse" : ""}`} />
                      {project.driftStatus.toUpperCase()}
                    </div>
                  </div>

                  {/* Description */}
                  <p className="font-mono text-xs text-neutral-500 leading-relaxed mb-4 line-clamp-2">
                    {project.description}
                  </p>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {project.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 bg-neutral-800/50 border border-neutral-700/50 rounded font-mono text-[10px] text-neutral-500"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  {/* Stats row */}
                  <div className="grid grid-cols-4 gap-3 mb-4">
                    <div>
                      <div className="font-mono text-xs text-neutral-600">Models</div>
                      <div className="font-mono text-sm text-[#e5e5e5] font-bold">{project.models}</div>
                    </div>
                    <div>
                      <div className="font-mono text-xs text-neutral-600">Features</div>
                      <div className="font-mono text-sm text-[#e5e5e5] font-bold">{project.features || "--"}</div>
                    </div>
                    <div>
                      <div className="font-mono text-xs text-neutral-600">Predictions</div>
                      <div className="font-mono text-sm text-[#e5e5e5] font-bold">
                        {project.metrics.predictionsToday > 0
                          ? project.metrics.predictionsToday.toLocaleString()
                          : "--"}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-xs text-neutral-600">Latency</div>
                      <div className="font-mono text-sm text-[#e5e5e5] font-bold">{project.metrics.avgLatency}</div>
                    </div>
                  </div>

                  {/* Drift score bar */}
                  {project.metrics.driftScore > 0 && (
                    <div className="mb-4">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-mono text-[10px] text-neutral-600">Drift Score</span>
                        <span className={`font-mono text-[10px] font-bold ${drift.text}`}>
                          {project.metrics.driftScore.toFixed(2)}
                        </span>
                      </div>
                      <div className="h-1.5 bg-neutral-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            project.metrics.driftScore > 0.4
                              ? "bg-red-400"
                              : project.metrics.driftScore > 0.15
                              ? "bg-orange-400"
                              : "bg-green-400"
                          }`}
                          style={{ width: `${Math.min(project.metrics.driftScore * 100, 100)}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Footer */}
                  <div className="flex items-center justify-between pt-3 border-t border-neutral-800">
                    <span className="font-mono text-[10px] text-neutral-600">
                      owner: {project.owner}
                    </span>
                    <span className="font-mono text-[10px] text-neutral-600">
                      {timeAgo(project.lastActivity)}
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
