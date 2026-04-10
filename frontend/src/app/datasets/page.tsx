"use client";

import { useState } from "react";
import Sidebar from "@/components/layout/Sidebar";
import Navbar from "@/components/layout/Navbar";

interface SchemaCol { name: string; dtype: string }
interface DatasetItem {
  id: string; name: string; rows: number; columns: number; size: string;
  createdAt: string; type: "reference" | "current" | "training"; project: string;
  status: "ready" | "processing" | "error"; schema: SchemaCol[];
  preview: Record<string, string | number>[];
}

const initialDatasets: DatasetItem[] = [
  { id: "ds-001", name: "churn_reference_q1", rows: 50000, columns: 24, size: "12.4 MB", createdAt: "2026-03-01T08:00:00Z", type: "reference", project: "churn-prediction", status: "ready",
    schema: [{ name: "user_id", dtype: "int64" }, { name: "age", dtype: "float64" }, { name: "tenure_months", dtype: "int64" }, { name: "monthly_charges", dtype: "float64" }, { name: "total_charges", dtype: "float64" }, { name: "churn", dtype: "bool" }],
    preview: [{ user_id: 1001, age: 34, tenure_months: 24, monthly_charges: 79.5, total_charges: 1908.0, churn: 0 }, { user_id: 1002, age: 56, tenure_months: 8, monthly_charges: 42.3, total_charges: 338.4, churn: 1 }, { user_id: 1003, age: 28, tenure_months: 36, monthly_charges: 95.1, total_charges: 3423.6, churn: 0 }, { user_id: 1004, age: 45, tenure_months: 12, monthly_charges: 61.0, total_charges: 732.0, churn: 0 }, { user_id: 1005, age: 62, tenure_months: 3, monthly_charges: 29.9, total_charges: 89.7, churn: 1 }] },
  { id: "ds-002", name: "churn_current_apr09", rows: 12482, columns: 24, size: "3.1 MB", createdAt: "2026-04-09T06:00:00Z", type: "current", project: "churn-prediction", status: "ready",
    schema: [{ name: "user_id", dtype: "int64" }, { name: "age", dtype: "float64" }, { name: "tenure_months", dtype: "int64" }, { name: "monthly_charges", dtype: "float64" }, { name: "total_charges", dtype: "float64" }, { name: "churn", dtype: "bool" }],
    preview: [{ user_id: 2001, age: 29, tenure_months: 18, monthly_charges: 85.2, total_charges: 1533.6, churn: 0 }, { user_id: 2002, age: 41, tenure_months: 6, monthly_charges: 55.0, total_charges: 330.0, churn: 1 }, { user_id: 2003, age: 37, tenure_months: 30, monthly_charges: 102.4, total_charges: 3072.0, churn: 0 }] },
  { id: "ds-003", name: "fraud_transactions_ref", rows: 200000, columns: 15, size: "45.8 MB", createdAt: "2026-02-15T12:00:00Z", type: "reference", project: "fraud-detection", status: "ready",
    schema: [{ name: "tx_id", dtype: "string" }, { name: "amount", dtype: "float64" }, { name: "merchant_id", dtype: "string" }, { name: "is_fraud", dtype: "bool" }],
    preview: [{ tx_id: "TX-001", amount: 42.5, merchant_id: "M-100", is_fraud: 0 }, { tx_id: "TX-002", amount: 1250.0, merchant_id: "M-204", is_fraud: 1 }] },
  { id: "ds-004", name: "support_bot_prompts_v2", rows: 8470, columns: 5, size: "18.2 MB", createdAt: "2026-04-08T14:00:00Z", type: "current", project: "support-bot", status: "ready",
    schema: [{ name: "prompt", dtype: "string" }, { name: "response", dtype: "string" }, { name: "context", dtype: "string" }, { name: "latency_ms", dtype: "int64" }, { name: "score", dtype: "float64" }],
    preview: [{ prompt: "How do I reset password?", response: "Go to Settings > Security...", context: "docs/auth.md", latency_ms: 1200, score: 0.92 }] },
  { id: "ds-005", name: "recommendations_training", rows: 1500000, columns: 18, size: "320 MB", createdAt: "2026-03-20T00:00:00Z", type: "training", project: "recommendations", status: "ready",
    schema: [{ name: "user_id", dtype: "int64" }, { name: "item_id", dtype: "int64" }, { name: "rating", dtype: "float64" }, { name: "timestamp", dtype: "datetime" }],
    preview: [{ user_id: 5001, item_id: 300, rating: 4.5, timestamp: "2026-03-19" }, { user_id: 5002, item_id: 142, rating: 3.0, timestamp: "2026-03-18" }] },
  { id: "ds-006", name: "fraud_batch_apr09", rows: 89341, columns: 15, size: "20.1 MB", createdAt: "2026-04-09T12:00:00Z", type: "current", project: "fraud-detection", status: "processing",
    schema: [{ name: "tx_id", dtype: "string" }, { name: "amount", dtype: "float64" }, { name: "merchant_id", dtype: "string" }, { name: "is_fraud", dtype: "bool" }],
    preview: [] },
  { id: "ds-007", name: "kb_embeddings_broken", rows: 0, columns: 3, size: "0 MB", createdAt: "2026-04-07T10:00:00Z", type: "reference", project: "knowledge-base", status: "error",
    schema: [{ name: "doc_id", dtype: "string" }, { name: "embedding", dtype: "vector" }, { name: "text", dtype: "string" }],
    preview: [] },
];

const typeColors: Record<string, { bg: string; text: string }> = {
  reference: { bg: "bg-blue-400/10", text: "text-blue-400" },
  current: { bg: "bg-green-400/10", text: "text-green-400" },
  training: { bg: "bg-orange-400/10", text: "text-orange-400" },
};
const statusColors: Record<string, { bg: string; text: string }> = {
  ready: { bg: "bg-green-400/10", text: "text-green-400" },
  processing: { bg: "bg-orange-400/10", text: "text-orange-400" },
  error: { bg: "bg-red-400/10", text: "text-red-400" },
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function DatasetsPage() {
  const [datasets, setDatasets] = useState(initialDatasets);
  const [filterType, setFilterType] = useState<"all" | "reference" | "current" | "training">("all");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<"reference" | "current" | "training">("reference");
  const [newProject, setNewProject] = useState("churn-prediction");

  const filtered = datasets.filter((d) => {
    if (filterType !== "all" && d.type !== filterType) return false;
    if (search && !d.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const totalRows = datasets.reduce((s, d) => s + d.rows, 0);

  const handleUpload = () => {
    if (!newName.trim()) return;
    const nd: DatasetItem = {
      id: `ds-${Date.now()}`, name: newName.trim(), rows: 0, columns: 0, size: "0 MB",
      createdAt: new Date().toISOString(), type: newType, project: newProject, status: "processing",
      schema: [], preview: [],
    };
    setDatasets((prev) => [nd, ...prev]);
    setNewName(""); setShowUpload(false);
    setTimeout(() => {
      setDatasets((prev) => prev.map((d) => d.id === nd.id ? { ...d, status: "ready" as const, rows: 1000, columns: 5, size: "2.1 MB" } : d));
    }, 3000);
  };

  const handleDelete = (id: string) => {
    setDatasets((prev) => prev.filter((d) => d.id !== id));
    if (expanded === id) setExpanded(null);
    if (previewing === id) setPreviewing(null);
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#e5e5e5]">
      <Navbar />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-6 lg:p-8 overflow-auto">
          <div className="mb-8 flex items-start justify-between">
            <div>
              <div className="font-mono text-sm text-neutral-500 mb-2">~/datasets $ ls --all<span className="animate-pulse text-green-400">_</span></div>
              <h1 className="text-3xl md:text-4xl font-black tracking-tighter" style={{ fontFamily: "Space Grotesk, sans-serif" }}>Datasets</h1>
            </div>
            <button onClick={() => setShowUpload(!showUpload)} className="px-5 py-2.5 font-mono text-sm bg-green-400 text-black font-bold rounded hover:bg-green-300 transition-colors">+ Upload Dataset</button>
          </div>

          {/* Stats */}
          <div className="flex gap-6 mb-6 font-mono text-sm">
            <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-green-400" /><span className="text-neutral-400">{datasets.length} datasets</span></div>
            <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-blue-400" /><span className="text-neutral-400">{totalRows.toLocaleString()} total rows</span></div>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap gap-3 mb-6 items-center">
            <div className="flex gap-1">
              {(["all", "reference", "current", "training"] as const).map((t) => (
                <button key={t} onClick={() => setFilterType(t)} className={`px-3 py-1.5 font-mono text-xs rounded border transition-colors ${filterType === t ? "bg-green-400/10 border-green-400 text-green-400" : "bg-neutral-900 border-neutral-700 text-neutral-400 hover:border-neutral-500"}`}>{t.toUpperCase()}</button>
              ))}
            </div>
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search datasets..." className="bg-neutral-900 border border-neutral-700 rounded px-3 py-1.5 font-mono text-xs text-[#e5e5e5] focus:border-green-400 focus:outline-none w-64" />
          </div>

          {/* Upload Form */}
          {showUpload && (
            <div className="bg-neutral-900/50 border border-green-400/30 rounded-lg p-6 mb-8">
              <h3 className="text-lg font-bold tracking-tight mb-4" style={{ fontFamily: "Space Grotesk, sans-serif" }}>Upload Dataset</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <div className="flex flex-col gap-1">
                  <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider">Name</label>
                  <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g., my_dataset_v1" className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none" />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider">Type</label>
                  <select value={newType} onChange={(e) => setNewType(e.target.value as any)} className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none">
                    <option value="reference">Reference</option><option value="current">Current</option><option value="training">Training</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider">Project</label>
                  <select value={newProject} onChange={(e) => setNewProject(e.target.value)} className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none">
                    <option>churn-prediction</option><option>fraud-detection</option><option>support-bot</option><option>knowledge-base</option><option>recommendations</option>
                  </select>
                </div>
              </div>
              <div className="border-2 border-dashed border-neutral-700 rounded-lg p-8 mb-4 text-center hover:border-green-400/50 transition-colors cursor-pointer">
                <div className="font-mono text-sm text-neutral-500">Drop CSV, Parquet, or JSON file here</div>
                <div className="font-mono text-xs text-neutral-600 mt-1">or click to browse</div>
              </div>
              <div className="flex gap-3">
                <button onClick={handleUpload} className="px-4 py-2 font-mono text-xs bg-green-400 text-black font-bold rounded hover:bg-green-300 transition-colors">Upload & Process</button>
                <button onClick={() => setShowUpload(false)} className="px-4 py-2 font-mono text-xs border border-neutral-700 rounded text-neutral-400 hover:border-neutral-500 transition-colors">Cancel</button>
              </div>
            </div>
          )}

          {/* Dataset Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filtered.map((ds) => {
              const tc = typeColors[ds.type]; const sc = statusColors[ds.status];
              const isExpanded = expanded === ds.id; const isPreviewing = previewing === ds.id;
              return (
                <div key={ds.id} className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-6 hover:border-neutral-700 transition-colors">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${tc.bg} ${tc.text}`}>{ds.type.toUpperCase()}</span>
                      <span className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${sc.bg} ${sc.text}`}>{ds.status === "processing" && <span className="animate-pulse">&#9679; </span>}{ds.status.toUpperCase()}</span>
                    </div>
                    <button onClick={() => handleDelete(ds.id)} className="font-mono text-[10px] text-neutral-600 hover:text-red-400 transition-colors px-2 py-1 border border-neutral-800 rounded hover:border-red-400/50">DELETE</button>
                  </div>
                  <h3 className="font-mono text-sm text-[#e5e5e5] font-bold mb-2">{ds.name}</h3>
                  <div className="grid grid-cols-4 gap-2 mb-3">
                    <div><div className="font-mono text-[10px] text-neutral-600">Rows</div><div className="font-mono text-xs text-[#e5e5e5]">{ds.rows.toLocaleString()}</div></div>
                    <div><div className="font-mono text-[10px] text-neutral-600">Columns</div><div className="font-mono text-xs text-[#e5e5e5]">{ds.columns}</div></div>
                    <div><div className="font-mono text-[10px] text-neutral-600">Size</div><div className="font-mono text-xs text-[#e5e5e5]">{ds.size}</div></div>
                    <div><div className="font-mono text-[10px] text-neutral-600">Created</div><div className="font-mono text-xs text-[#e5e5e5]">{formatDate(ds.createdAt)}</div></div>
                  </div>
                  <div className="font-mono text-[10px] text-neutral-700 mb-3 px-1.5 py-0.5 bg-neutral-800/50 rounded inline-block">{ds.project}</div>
                  <div className="flex gap-2 pt-3 border-t border-neutral-800">
                    <button onClick={() => setExpanded(isExpanded ? null : ds.id)} className={`px-3 py-1 font-mono text-[10px] border rounded transition-colors ${isExpanded ? "border-green-400 text-green-400" : "border-neutral-700 text-neutral-400 hover:border-neutral-500"}`}>SCHEMA</button>
                    {ds.preview.length > 0 && <button onClick={() => setPreviewing(isPreviewing ? null : ds.id)} className={`px-3 py-1 font-mono text-[10px] border rounded transition-colors ${isPreviewing ? "border-blue-400 text-blue-400" : "border-neutral-700 text-neutral-400 hover:border-neutral-500"}`}>PREVIEW</button>}
                  </div>
                  {isExpanded && ds.schema.length > 0 && (
                    <div className="mt-4 border border-neutral-800 rounded overflow-hidden">
                      <table className="w-full">
                        <thead><tr className="bg-neutral-800/50"><th className="text-left px-3 py-2 font-mono text-[10px] text-neutral-500">Column</th><th className="text-left px-3 py-2 font-mono text-[10px] text-neutral-500">Type</th></tr></thead>
                        <tbody>{ds.schema.map((c) => (<tr key={c.name} className="border-t border-neutral-800/50"><td className="px-3 py-1.5 font-mono text-xs text-[#e5e5e5]">{c.name}</td><td className="px-3 py-1.5 font-mono text-xs text-neutral-400">{c.dtype}</td></tr>))}</tbody>
                      </table>
                    </div>
                  )}
                  {isPreviewing && ds.preview.length > 0 && (
                    <div className="mt-4 border border-neutral-800 rounded overflow-x-auto">
                      <table className="w-full">
                        <thead><tr className="bg-neutral-800/50">{Object.keys(ds.preview[0]).map((k) => (<th key={k} className="text-left px-3 py-2 font-mono text-[10px] text-neutral-500 whitespace-nowrap">{k}</th>))}</tr></thead>
                        <tbody>{ds.preview.slice(0, 5).map((row, i) => (<tr key={i} className="border-t border-neutral-800/50">{Object.values(row).map((v, j) => (<td key={j} className="px-3 py-1.5 font-mono text-[10px] text-neutral-300 whitespace-nowrap">{String(v)}</td>))}</tr>))}</tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {filtered.length === 0 && <div className="text-center py-16 font-mono text-sm text-neutral-600">No datasets match your filters</div>}
        </main>
      </div>
    </div>
  );
}
