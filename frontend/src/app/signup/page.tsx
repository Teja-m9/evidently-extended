"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";

export default function SignupPage() {
  const { signup, loginWithGoogle, isAuthenticated } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  if (isAuthenticated) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password !== confirm) { setError("Passwords don't match"); return; }
    if (!name.trim()) { setError("Name is required"); return; }
    setLoading(true);
    const result = await signup(name, email, password);
    if (!result.success) { setError(result.error || "Signup failed"); setLoading(false); }
  };

  const handleGoogle = async () => {
    setGoogleLoading(true);
    await loginWithGoogle();
    setGoogleLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#e5e5e5] flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <Link href="/" className="inline-block">
            <h1 className="text-4xl font-black tracking-tighter" style={{ fontFamily: "Space Grotesk, sans-serif" }}>
              Observo<span className="text-green-400">_</span>
            </h1>
          </Link>
          <p className="font-mono text-sm text-neutral-500 mt-2">Start monitoring in minutes</p>
        </div>

        <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-8">
          <div className="mb-6">
            <h2 className="text-xl font-bold tracking-tight" style={{ fontFamily: "Space Grotesk, sans-serif" }}>Create your account</h2>
            <p className="font-mono text-xs text-neutral-500 mt-1">Free tier includes 3 projects & 100K predictions/month</p>
          </div>

          <button onClick={handleGoogle} disabled={googleLoading}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 border border-neutral-700 rounded font-mono text-sm text-[#e5e5e5] hover:bg-neutral-800 hover:border-neutral-600 transition-colors disabled:opacity-50 mb-6">
            {googleLoading ? (
              <span className="animate-pulse">Connecting to Google...</span>
            ) : (
              <>
                <svg className="w-5 h-5" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
                <span>Sign up with Google</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-4 mb-6">
            <div className="flex-1 h-px bg-neutral-800" />
            <span className="font-mono text-[10px] text-neutral-600 uppercase">or sign up with email</span>
            <div className="flex-1 h-px bg-neutral-800" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="bg-red-400/10 border border-red-400/30 rounded px-4 py-2.5 font-mono text-xs text-red-400">{error}</div>
            )}
            <div>
              <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider block mb-1">Full Name</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} required placeholder="John Doe"
                className="w-full bg-neutral-900 border border-neutral-700 rounded px-3 py-2.5 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none" />
            </div>
            <div>
              <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider block mb-1">Work Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@company.com"
                className="w-full bg-neutral-900 border border-neutral-700 rounded px-3 py-2.5 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none" />
            </div>
            <div>
              <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider block mb-1">Password</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="Min 6 characters"
                className="w-full bg-neutral-900 border border-neutral-700 rounded px-3 py-2.5 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none" />
            </div>
            <div>
              <label className="font-mono text-xs text-neutral-500 uppercase tracking-wider block mb-1">Confirm Password</label>
              <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required placeholder="••••••••"
                className="w-full bg-neutral-900 border border-neutral-700 rounded px-3 py-2.5 font-mono text-sm text-[#e5e5e5] focus:border-green-400 focus:outline-none" />
            </div>
            <button type="submit" disabled={loading}
              className="w-full py-3 font-mono text-sm bg-green-400 text-black font-bold rounded hover:bg-green-300 transition-colors disabled:opacity-50">
              {loading ? "Creating account..." : "Create Account"}
            </button>
          </form>

          <p className="font-mono text-[10px] text-neutral-600 mt-4 text-center leading-relaxed">
            By creating an account you agree to our Terms of Service and Privacy Policy.
          </p>
        </div>

        <div className="text-center mt-6">
          <p className="font-mono text-xs text-neutral-600">
            Already have an account?{" "}
            <Link href="/login" className="text-green-400 hover:text-green-300 transition-colors">Sign in</Link>
          </p>
          <Link href="/" className="inline-block mt-4 font-mono text-xs text-neutral-600 hover:text-neutral-400 transition-colors">
            &larr; Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
