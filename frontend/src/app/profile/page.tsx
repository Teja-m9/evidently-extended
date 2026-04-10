"use client";

import { useState } from "react";

export default function ProfilePage() {
  const [name, setName] = useState("Siva Rama Teja");
  const [email, setEmail] = useState("teja@observo.dev");
  const [role, setRole] = useState("Admin");
  const [bio, setBio] = useState("ML Engineer focused on model monitoring and LLM evaluation pipelines.");
  const [toast, setToast] = useState("");
  const [activeTab, setActiveTab] = useState<"profile" | "security" | "activity">("profile");

  // Security
  const [currentPass, setCurrentPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [twoFA, setTwoFA] = useState(false);
  const [sessions] = useState([
    { id: "s1", device: "Chrome on Windows", ip: "192.168.1.105", lastActive: "Active now", current: true },
    { id: "s2", device: "VS Code Extension", ip: "192.168.1.105", lastActive: "2 hours ago", current: false },
    { id: "s3", device: "Mobile App (iOS)", ip: "10.0.0.42", lastActive: "1 day ago", current: false },
  ]);

  // Activity
  const [activities] = useState([
    { id: "act1", action: "Ran drift analysis", target: "churn-prediction", time: "5 minutes ago", type: "drift" },
    { id: "act2", action: "Acknowledged alert", target: "Model latency spike", time: "32 minutes ago", type: "alert" },
    { id: "act3", action: "Generated report", target: "Weekly Drift Report", time: "1 hour ago", type: "report" },
    { id: "act4", action: "Created project", target: "pricing-optimizer", time: "3 hours ago", type: "project" },
    { id: "act5", action: "Uploaded dataset", target: "fraud_batch_apr09", time: "5 hours ago", type: "dataset" },
    { id: "act6", action: "Updated alert rule", target: "Hallucination Rate", time: "1 day ago", type: "alert" },
    { id: "act7", action: "Evaluated LLM response", target: "support-bot", time: "1 day ago", type: "llm" },
    { id: "act8", action: "Revoked API key", target: "old-staging-key", time: "2 days ago", type: "security" },
  ]);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(""), 3000); };

  const handleSaveProfile = () => { showToast("Profile updated!"); };
  const handleChangePassword = () => {
    if (!currentPass || !newPass) return;
    if (newPass !== confirmPass) { showToast("Passwords don't match!"); return; }
    setCurrentPass(""); setNewPass(""); setConfirmPass("");
    showToast("Password changed!");
  };

  const typeColors: Record<string, string> = {
    drift: "text-orange-400", alert: "text-red-400", report: "text-blue-400",
    project: "text-green-400", dataset: "text-blue-400", llm: "text-purple-400", security: "text-neutral-400",
  };

  const tabs = [
    { id: "profile" as const, label: "Profile" },
    { id: "security" as const, label: "Security" },
    { id: "activity" as const, label: "Activity Log" },
  ];

  return (
    <div>
      <div className="mb-8">
        <div className="font-mono text-sm text-neutral-500 mb-2">~/profile $ whoami<span className="animate-pulse text-green-400">_</span></div>
        <h1 className="text-3xl md:text-4xl font-black tracking-tighter" style={{ fontFamily: "Space Grotesk, sans-serif" }}>Profile</h1>
      </div>

      {/* Profile Header Card */}
      <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-6 mb-8 flex items-center gap-6">
        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-green-400 to-blue-400 flex items-center justify-center text-2xl font-black text-black" style={{ fontFamily: "Space Grotesk, sans-serif" }}>
          {name.split(" ").map(n => n[0]).join("").slice(0, 2)}
        </div>
        <div>
          <h2 className="text-xl font-bold" style={{ fontFamily: "Space Grotesk, sans-serif" }}>{name}</h2>
          <div className="font-mono text-sm text-neutral-400">{email}</div>
          <div className="flex items-center gap-3 mt-2">
            <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-green-400/10 text-green-400">{role.toUpperCase()}</span>
            <span className="font-mono text-[10px] text-neutral-600">Joined Mar 2026</span>
            <span className="font-mono text-[10px] text-neutral-600">12 projects</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-8 border-b border-neutral-800 pb-px">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setActiveTab(t.id)} className={`px-4 py-2.5 font-mono text-xs rounded-t border-b-2 transition-colors ${activeTab === t.id ? "border-green-400 text-green-400 bg-neutral-900/50" : "border-transparent text-neutral-500 hover:text-neutral-300"}`}>{t.label}</button>
        ))}
      </div>

      {/* Profile Tab */}
      {activeTab === "profile" && (
        <div className="max-w-2xl space-y-6">
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider block mb-1">Full Name</label>
                <input value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none" />
              </div>
              <div>
                <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider block mb-1">Email</label>
                <input value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none" />
              </div>
            </div>
            <div>
              <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider block mb-1">Role</label>
              <select value={role} onChange={(e) => setRole(e.target.value)} className="bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none">
                <option>Admin</option><option>Editor</option><option>Viewer</option>
              </select>
            </div>
            <div>
              <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider block mb-1">Bio</label>
              <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} className="w-full bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none resize-none" />
            </div>
          </div>
          <button onClick={handleSaveProfile} className="px-5 py-2.5 font-mono text-sm bg-green-400 text-black font-bold rounded hover:bg-green-300 transition-colors">Save Profile</button>
        </div>
      )}

      {/* Security Tab */}
      {activeTab === "security" && (
        <div className="max-w-2xl space-y-6">
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-6 space-y-5">
            <h3 className="font-mono text-sm text-[#e5e5e5] font-bold">Change Password</h3>
            <div className="space-y-3">
              <input type="password" value={currentPass} onChange={(e) => setCurrentPass(e.target.value)} placeholder="Current password" className="w-full bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none" />
              <input type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} placeholder="New password" className="w-full bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none" />
              <input type="password" value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)} placeholder="Confirm new password" className="w-full bg-neutral-900 border border-neutral-700 rounded px-3 py-2 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none" />
            </div>
            <button onClick={handleChangePassword} className="px-4 py-2 font-mono text-xs bg-green-400 text-black font-bold rounded hover:bg-green-300 transition-colors">Update Password</button>
          </div>

          <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="font-mono text-sm text-[#e5e5e5] font-bold">Two-Factor Authentication</div>
                <div className="font-mono text-xs text-neutral-500">Add an extra layer of security</div>
              </div>
              <button onClick={() => setTwoFA(!twoFA)} className={`relative w-10 h-5 rounded-full transition-colors ${twoFA ? "bg-green-400" : "bg-neutral-700"}`}>
                <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-transform ${twoFA ? "left-5" : "left-0.5"}`} />
              </button>
            </div>
            {twoFA && <div className="font-mono text-xs text-green-400 bg-green-400/10 border border-green-400/20 rounded p-3">2FA is enabled. Use your authenticator app for login verification.</div>}
          </div>

          <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-6">
            <h3 className="font-mono text-sm text-[#e5e5e5] font-bold mb-4">Active Sessions</h3>
            <div className="space-y-3">
              {sessions.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-2 border-b border-neutral-800 last:border-0">
                  <div>
                    <div className="font-mono text-sm text-[#e5e5e5]">{s.device} {s.current && <span className="text-green-400 text-[10px]">(current)</span>}</div>
                    <div className="font-mono text-[10px] text-neutral-600">{s.ip} &middot; {s.lastActive}</div>
                  </div>
                  {!s.current && <button className="px-3 py-1 font-mono text-[10px] border border-neutral-700 rounded text-neutral-400 hover:border-red-400 hover:text-red-400 transition-colors">REVOKE</button>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Activity Tab */}
      {activeTab === "activity" && (
        <div className="max-w-3xl">
          <div className="space-y-2">
            {activities.map((a) => (
              <div key={a.id} className="flex items-center gap-4 bg-neutral-900/50 border border-neutral-800 rounded-lg px-5 py-3">
                <div className={`w-2 h-2 rounded-full shrink-0 ${typeColors[a.type]?.replace("text-", "bg-") || "bg-neutral-500"}`} />
                <div className="flex-1 min-w-0">
                  <span className="font-mono text-sm text-[#e5e5e5]">{a.action}</span>
                  <span className={`font-mono text-sm ml-1 ${typeColors[a.type] || "text-neutral-400"}`}>{a.target}</span>
                </div>
                <span className="font-mono text-[10px] text-neutral-600 shrink-0">{a.time}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {toast && <div className="fixed bottom-6 right-6 bg-green-400 text-black px-5 py-3 rounded font-mono text-sm font-bold animate-pulse z-50">{toast}</div>}
    </div>
  );
}
