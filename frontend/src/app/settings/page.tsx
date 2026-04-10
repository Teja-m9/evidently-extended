"use client";

import { useState } from "react";
import Sidebar from "@/components/layout/Sidebar";
import Navbar from "@/components/layout/Navbar";

type Tab = "general" | "notifications" | "apikeys" | "integrations" | "appearance";

function Toast({ message }: { message: string }) {
  return (
    <div className="fixed bottom-6 right-6 bg-green-400 text-black px-5 py-3 rounded font-mono text-sm font-bold animate-pulse z-50">
      {message}
    </div>
  );
}

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<Tab>("general");
  const [toast, setToast] = useState("");

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(""), 3000); };

  // General
  const [projectName, setProjectName] = useState("Observo Workspace");
  const [defaultThreshold, setDefaultThreshold] = useState("0.25");
  const [timezone, setTimezone] = useState("UTC");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [retention, setRetention] = useState("90d");

  // Notifications
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [slackEnabled, setSlackEnabled] = useState(true);
  const [pagerdutyEnabled, setPagerdutyEnabled] = useState(false);
  const [inAppEnabled, setInAppEnabled] = useState(true);
  const [emailSev, setEmailSev] = useState({ critical: true, warning: true, info: false });
  const [slackSev, setSlackSev] = useState({ critical: true, warning: true, info: true });
  const [cooldown, setCooldown] = useState("15");

  // API Keys
  interface ApiKey { id: string; name: string; key: string; created: string; lastUsed: string }
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([
    { id: "k1", name: "Production Backend", key: "sk-obs-prod-7f8a9b2c4d5e6f1a", created: "2026-03-15", lastUsed: "2026-04-09" },
    { id: "k2", name: "CI/CD Pipeline", key: "sk-obs-cicd-3e4f5a6b7c8d9e0f", created: "2026-04-01", lastUsed: "2026-04-09" },
    { id: "k3", name: "Development", key: "sk-obs-dev-1a2b3c4d5e6f7a8b", created: "2026-04-05", lastUsed: "2026-04-08" },
  ]);
  const [newKeyName, setNewKeyName] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Integrations
  const [slackConnected, setSlackConnected] = useState(true);
  const [pagerdutyConnected, setPagerdutyConnected] = useState(false);
  const [prometheusConnected, setPrometheusConnected] = useState(true);
  const [grafanaConnected, setGrafanaConnected] = useState(true);
  const [mlflowConnected, setMlflowConnected] = useState(false);

  // Appearance
  const [theme, setTheme] = useState("dark");
  const [fontSize, setFontSize] = useState(14);
  const [compactMode, setCompactMode] = useState(false);
  const [lineNumbers, setLineNumbers] = useState(true);

  const tabs: { id: Tab; label: string }[] = [
    { id: "general", label: "General" }, { id: "notifications", label: "Notifications" },
    { id: "apikeys", label: "API Keys" }, { id: "integrations", label: "Integrations" },
    { id: "appearance", label: "Appearance" },
  ];

  const generateKey = () => {
    if (!newKeyName.trim()) return;
    const chars = "abcdef0123456789";
    const rand = Array.from({ length: 16 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
    const nk: ApiKey = { id: `k-${Date.now()}`, name: newKeyName.trim(), key: `sk-obs-${rand}`, created: new Date().toISOString().split("T")[0], lastUsed: "never" };
    setApiKeys((prev) => [nk, ...prev]);
    setNewKeyName("");
    showToast("API key generated!");
  };

  const copyKey = (key: string) => {
    navigator.clipboard.writeText(key);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const Toggle = ({ enabled, onChange }: { enabled: boolean; onChange: () => void }) => (
    <button onClick={onChange} className={`relative w-10 h-5 rounded-full transition-colors ${enabled ? "bg-green-400" : "bg-neutral-700"}`}>
      <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-transform ${enabled ? "left-5" : "left-0.5"}`} />
    </button>
  );

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#e5e5e5]">
      <Navbar />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-6 lg:p-8 overflow-auto">
          <div className="mb-8">
            <div className="font-mono text-sm text-neutral-500 mb-2">~/settings $ config --edit<span className="animate-pulse text-green-400">_</span></div>
            <h1 className="text-3xl md:text-4xl font-black tracking-tighter" style={{ fontFamily: "Space Grotesk, sans-serif" }}>Settings</h1>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 mb-8 border-b border-neutral-800 pb-px">
            {tabs.map((t) => (
              <button key={t.id} onClick={() => setActiveTab(t.id)} className={`px-4 py-2.5 font-mono text-xs rounded-t border-b-2 transition-colors ${activeTab === t.id ? "border-green-400 text-green-400 bg-neutral-900/50" : "border-transparent text-neutral-500 hover:text-neutral-300"}`}>{t.label}</button>
            ))}
          </div>

          {/* General */}
          {activeTab === "general" && (
            <div className="max-w-2xl space-y-6">
              <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-6 space-y-5">
                <div><label className="font-mono text-xs text-neutral-500 uppercase tracking-wider block mb-1">Workspace Name</label>
                  <input value={projectName} onChange={(e) => setProjectName(e.target.value)} className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none w-full" /></div>
                <div><label className="font-mono text-xs text-neutral-500 uppercase tracking-wider block mb-1">Default Drift Threshold</label>
                  <input type="number" step="0.01" value={defaultThreshold} onChange={(e) => setDefaultThreshold(e.target.value)} className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none w-32" /></div>
                <div><label className="font-mono text-xs text-neutral-500 uppercase tracking-wider block mb-1">Timezone</label>
                  <select value={timezone} onChange={(e) => setTimezone(e.target.value)} className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none">
                    <option>UTC</option><option>US/Eastern</option><option>US/Pacific</option><option>Europe/London</option><option>Asia/Tokyo</option><option>Asia/Kolkata</option></select></div>
                <div className="flex items-center justify-between"><div><div className="font-mono text-sm text-[#e5e5e5]">Auto-refresh Dashboard</div><div className="font-mono text-xs text-neutral-500">Automatically refresh metrics every 30 seconds</div></div>
                  <Toggle enabled={autoRefresh} onChange={() => setAutoRefresh(!autoRefresh)} /></div>
                <div><label className="font-mono text-xs text-neutral-500 uppercase tracking-wider block mb-1">Data Retention</label>
                  <select value={retention} onChange={(e) => setRetention(e.target.value)} className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none">
                    <option value="30d">30 days</option><option value="60d">60 days</option><option value="90d">90 days</option><option value="1yr">1 year</option></select></div>
              </div>
              <button onClick={() => showToast("Settings saved!")} className="px-5 py-2.5 font-mono text-sm bg-green-400 text-black font-bold rounded hover:bg-green-300 transition-colors">Save Changes</button>
            </div>
          )}

          {/* Notifications */}
          {activeTab === "notifications" && (
            <div className="max-w-2xl space-y-6">
              <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-6 space-y-5">
                {[{ label: "Email Alerts", enabled: emailEnabled, toggle: () => setEmailEnabled(!emailEnabled), sevState: emailSev, setSev: setEmailSev },
                  { label: "Slack Notifications", enabled: slackEnabled, toggle: () => setSlackEnabled(!slackEnabled), sevState: slackSev, setSev: setSlackSev },
                  { label: "PagerDuty", enabled: pagerdutyEnabled, toggle: () => setPagerdutyEnabled(!pagerdutyEnabled) },
                  { label: "In-App Notifications", enabled: inAppEnabled, toggle: () => setInAppEnabled(!inAppEnabled) },
                ].map((ch) => (
                  <div key={ch.label} className="pb-4 border-b border-neutral-800 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono text-sm text-[#e5e5e5]">{ch.label}</span>
                      <Toggle enabled={ch.enabled} onChange={ch.toggle} />
                    </div>
                    {ch.enabled && ch.sevState && ch.setSev && (
                      <div className="flex gap-4 ml-4 mt-2">
                        {(["critical", "warning", "info"] as const).map((s) => (
                          <label key={s} className="flex items-center gap-1.5 cursor-pointer">
                            <input type="checkbox" checked={(ch.sevState as any)[s]} onChange={() => ch.setSev!((prev: any) => ({ ...prev, [s]: !prev[s] }))}
                              className="w-3.5 h-3.5 rounded border-neutral-600 bg-neutral-800 text-green-400 focus:ring-green-400" />
                            <span className="font-mono text-[10px] text-neutral-400">{s}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                <div><label className="font-mono text-xs text-neutral-500 uppercase tracking-wider block mb-1">Alert Cooldown (minutes)</label>
                  <input type="number" value={cooldown} onChange={(e) => setCooldown(e.target.value)} className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none w-24" /></div>
              </div>
              <button onClick={() => showToast("Notification settings saved!")} className="px-5 py-2.5 font-mono text-sm bg-green-400 text-black font-bold rounded hover:bg-green-300 transition-colors">Save Changes</button>
            </div>
          )}

          {/* API Keys */}
          {activeTab === "apikeys" && (
            <div className="max-w-3xl space-y-6">
              <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-6">
                <h3 className="font-mono text-sm text-[#e5e5e5] font-bold mb-4">Generate New Key</h3>
                <div className="flex gap-3">
                  <input value={newKeyName} onChange={(e) => setNewKeyName(e.target.value)} placeholder="Key name (e.g., staging-backend)" className="flex-1 bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none" />
                  <button onClick={generateKey} className="px-5 py-2 font-mono text-xs bg-green-400 text-black font-bold rounded hover:bg-green-300 transition-colors whitespace-nowrap">Generate Key</button>
                </div>
              </div>
              <div className="space-y-3">
                {apiKeys.map((k) => (
                  <div key={k.id} className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-5 flex items-center gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="font-mono text-sm text-[#e5e5e5] font-bold">{k.name}</div>
                      <div className="font-mono text-xs text-neutral-500 mt-1">{k.key.slice(0, 10)}{"****"}{k.key.slice(-4)}</div>
                      <div className="flex gap-4 mt-1">
                        <span className="font-mono text-[10px] text-neutral-600">Created: {k.created}</span>
                        <span className="font-mono text-[10px] text-neutral-600">Last used: {k.lastUsed}</span>
                      </div>
                    </div>
                    <button onClick={() => copyKey(k.key)} className={`px-3 py-1.5 font-mono text-[10px] border rounded transition-colors ${copiedKey === k.key ? "border-green-400 text-green-400" : "border-neutral-700 text-neutral-400 hover:border-neutral-500"}`}>{copiedKey === k.key ? "COPIED!" : "COPY"}</button>
                    <button onClick={() => setApiKeys((prev) => prev.filter((x) => x.id !== k.id))} className="px-3 py-1.5 font-mono text-[10px] border border-neutral-700 rounded text-neutral-400 hover:border-red-400 hover:text-red-400 transition-colors">REVOKE</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Integrations */}
          {activeTab === "integrations" && (
            <div className="max-w-3xl grid grid-cols-1 md:grid-cols-2 gap-4">
              {[{ name: "Slack", desc: "Send alerts to Slack channels", connected: slackConnected, toggle: () => setSlackConnected(!slackConnected), color: "text-blue-400" },
                { name: "PagerDuty", desc: "Incident management integration", connected: pagerdutyConnected, toggle: () => setPagerdutyConnected(!pagerdutyConnected), color: "text-green-400" },
                { name: "Prometheus", desc: "Expose metrics for scraping", connected: prometheusConnected, toggle: () => setPrometheusConnected(!prometheusConnected), color: "text-orange-400" },
                { name: "Grafana", desc: "Dashboard visualization", connected: grafanaConnected, toggle: () => setGrafanaConnected(!grafanaConnected), color: "text-orange-400" },
                { name: "MLflow", desc: "Model registry integration", connected: mlflowConnected, toggle: () => setMlflowConnected(!mlflowConnected), color: "text-blue-400" },
              ].map((int) => (
                <div key={int.name} className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-6">
                  <div className="flex items-center justify-between mb-3">
                    <span className={`font-mono text-sm font-bold ${int.color}`}>{int.name}</span>
                    <Toggle enabled={int.connected} onChange={int.toggle} />
                  </div>
                  <p className="font-mono text-xs text-neutral-500 mb-3">{int.desc}</p>
                  <div className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-mono text-[10px] ${int.connected ? "bg-green-400/10 text-green-400" : "bg-neutral-800 text-neutral-600"}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${int.connected ? "bg-green-400" : "bg-neutral-600"}`} />
                    {int.connected ? "CONNECTED" : "DISCONNECTED"}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Appearance */}
          {activeTab === "appearance" && (
            <div className="max-w-2xl space-y-6">
              <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-6 space-y-5">
                <div><label className="font-mono text-xs text-neutral-500 uppercase tracking-wider block mb-2">Theme</label>
                  <div className="flex gap-2">
                    {["dark", "light", "system"].map((t) => (
                      <button key={t} onClick={() => setTheme(t)} className={`px-4 py-2 font-mono text-xs border rounded transition-colors ${theme === t ? "bg-green-400/10 border-green-400 text-green-400" : "border-neutral-700 text-neutral-400 hover:border-neutral-500"}`}>{t.toUpperCase()}</button>
                    ))}
                  </div>
                </div>
                <div><label className="font-mono text-xs text-neutral-500 uppercase tracking-wider block mb-2">Font Size: {fontSize}px</label>
                  <input type="range" min={10} max={20} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="w-full accent-green-400" /></div>
                <div className="flex items-center justify-between"><div><div className="font-mono text-sm text-[#e5e5e5]">Compact Mode</div><div className="font-mono text-xs text-neutral-500">Reduce padding and spacing</div></div>
                  <Toggle enabled={compactMode} onChange={() => setCompactMode(!compactMode)} /></div>
                <div className="flex items-center justify-between"><div><div className="font-mono text-sm text-[#e5e5e5]">Show Line Numbers</div><div className="font-mono text-xs text-neutral-500">Display line numbers in code blocks</div></div>
                  <Toggle enabled={lineNumbers} onChange={() => setLineNumbers(!lineNumbers)} /></div>
              </div>
              <button onClick={() => showToast("Appearance saved!")} className="px-5 py-2.5 font-mono text-sm bg-green-400 text-black font-bold rounded hover:bg-green-300 transition-colors">Save Changes</button>
            </div>
          )}
        </main>
      </div>
      {toast && <Toast message={toast} />}
    </div>
  );
}
