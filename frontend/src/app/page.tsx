import Link from "next/link";

const features = [
  {
    num: "01",
    title: "Drift Detection",
    description:
      "Statistical tests (PSI, MMD, Wasserstein, CUSUM) detect distribution shifts across every feature in real time. Catch silent model degradation before it costs you.",
    icon: (
      <svg className="w-8 h-8 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
      </svg>
    ),
  },
  {
    num: "02",
    title: "LLM Monitoring",
    description:
      "Evaluate hallucinations, prompt drift, RAG relevance, and response quality. Purpose-built metrics for generative AI in production.",
    icon: (
      <svg className="w-8 h-8 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714a2.25 2.25 0 00.659 1.591L19 14.5M14.25 3.104c.251.023.501.05.75.082M19 14.5l-2.47 2.47a2.25 2.25 0 01-1.59.659H9.06a2.25 2.25 0 01-1.591-.659L5 14.5m14 0V17a2.25 2.25 0 01-2.25 2.25H7.25A2.25 2.25 0 015 17v-2.5" />
      </svg>
    ),
  },
  {
    num: "03",
    title: "Real-time Engine",
    description:
      "WebSocket-powered streaming dashboard with sub-second metric updates. No polling, no stale data. See drift the moment it happens.",
    icon: (
      <svg className="w-8 h-8 text-orange-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
      </svg>
    ),
  },
  {
    num: "04",
    title: "Performance at Scale",
    description:
      "Optimized computation engine handles millions of predictions. Background workers, caching, and incremental processing keep latency flat.",
    icon: (
      <svg className="w-8 h-8 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
      </svg>
    ),
  },
];

const architectureLayers = [
  {
    label: "Presentation",
    color: "border-blue-400",
    accent: "text-blue-400",
    items: ["Next.js 14 App Router", "Real-time WebSocket Dashboard", "Brutalist Terminal UI"],
  },
  {
    label: "API Gateway",
    color: "border-green-400",
    accent: "text-green-400",
    items: ["FastAPI Async Endpoints", "JWT Auth + RBAC", "Rate Limiting & CORS"],
  },
  {
    label: "Processing",
    color: "border-orange-400",
    accent: "text-orange-400",
    items: ["Drift Detection Engine", "LLM Evaluation Pipeline", "Background Workers (Celery)"],
  },
  {
    label: "Storage",
    color: "border-red-400",
    accent: "text-red-400",
    items: ["PostgreSQL + TimescaleDB", "Redis Cache Layer", "S3 Report Storage"],
  },
];

const stats = [
  { value: "100+", label: "Metrics", color: "text-green-400" },
  { value: "Real-time", label: "Streaming", color: "text-blue-400" },
  { value: "Open Source", label: "MIT License", color: "text-orange-400" },
  { value: "Production", label: "Ready", color: "text-red-400" },
];

const quickStart = `# Install the package
pip install observo

# Initialize a new project
observo init my-ml-project

# Start monitoring
observo monitor --config config.yaml --live

# Open the dashboard
observo dashboard --port 3000`;

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#e5e5e5]">
      {/* Nav */}
      <nav className="border-b border-neutral-800 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2 font-mono text-sm">
            <span className="text-green-400">$</span>
            <span className="font-bold tracking-tight" style={{ fontFamily: "Space Grotesk, sans-serif" }}>
              observo
            </span>
          </div>
          <div className="hidden md:flex items-center gap-8 font-mono text-sm text-neutral-400">
            <Link href="/dashboard" className="hover:text-green-400 transition-colors">dashboard</Link>
            <Link href="/drift" className="hover:text-green-400 transition-colors">drift</Link>
            <Link href="/llm" className="hover:text-green-400 transition-colors">llm</Link>
            <a href="https://github.com/Teja-m9/observo" target="_blank" rel="noopener noreferrer" className="hover:text-green-400 transition-colors">github</a>
            <Link href="/login" className="hover:text-green-400 transition-colors">login</Link>
            <Link href="/signup" className="px-4 py-1.5 bg-green-400 text-black font-bold rounded hover:bg-green-300 transition-colors">sign up</Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative px-6 pt-24 pb-32 overflow-hidden">
        <div className="absolute inset-0 opacity-5">
          <div className="absolute inset-0" style={{
            backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 24px, rgba(255,255,255,0.03) 24px, rgba(255,255,255,0.03) 25px), repeating-linear-gradient(90deg, transparent, transparent 24px, rgba(255,255,255,0.03) 24px, rgba(255,255,255,0.03) 25px)",
          }} />
        </div>
        <div className="max-w-7xl mx-auto relative">
          <div className="max-w-4xl">
            <div className="font-mono text-sm text-neutral-500 mb-6">
              ~/home $ cat README.md
            </div>
            <h1
              className="text-6xl md:text-8xl font-black tracking-tighter leading-none mb-8"
              style={{ fontFamily: "Space Grotesk, sans-serif" }}
            >
              Observo<span className="text-green-400">_</span>
            </h1>
            <p className="text-xl md:text-2xl text-neutral-400 font-mono mb-4 max-w-2xl">
              ML &amp; LLM Monitoring. <span className="text-green-400">Simplified.</span>
            </p>
            <p className="text-base text-neutral-500 font-mono mb-12 max-w-2xl leading-relaxed">
              Open-source platform for drift detection, LLM evaluation, and real-time model monitoring.
              Built for production. Open source.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 bg-green-400 text-black px-8 py-3 font-mono font-bold text-sm hover:bg-green-300 transition-colors"
              >
                <span>Get Started Free</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 border border-neutral-700 px-8 py-3 font-mono text-sm hover:border-green-400 hover:text-green-400 transition-colors"
              >
                <span>Sign In</span>
              </Link>
              <a
                href="https://github.com/Teja-m9/observo"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 border border-neutral-700 px-8 py-3 font-mono text-sm hover:border-neutral-500 transition-colors"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path fillRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" clipRule="evenodd" />
                </svg>
                <span>View on GitHub</span>
              </a>
            </div>
          </div>

          {/* Terminal animation block */}
          <div className="mt-16 bg-neutral-900/50 border border-neutral-800 rounded-lg overflow-hidden max-w-2xl">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-neutral-800">
              <div className="w-3 h-3 rounded-full bg-red-500/80" />
              <div className="w-3 h-3 rounded-full bg-yellow-500/80" />
              <div className="w-3 h-3 rounded-full bg-green-500/80" />
              <span className="ml-2 text-xs font-mono text-neutral-500">terminal</span>
            </div>
            <div className="p-6 font-mono text-sm leading-relaxed">
              <div className="text-neutral-500">$ observo monitor --status</div>
              <div className="mt-2 text-green-400">{">"} Models tracked: 12</div>
              <div className="text-green-400">{">"} Active drift alerts: 3</div>
              <div className="text-green-400">{">"} LLM evaluations today: 1,847</div>
              <div className="text-green-400">{">"} Uptime: 99.97%</div>
              <div className="mt-2 text-neutral-500">
                $ <span className="text-[#e5e5e5] animate-pulse">_</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="px-6 py-24 border-t border-neutral-800">
        <div className="max-w-7xl mx-auto">
          <div className="font-mono text-sm text-neutral-500 mb-4">
            ~/features $ ls -la
          </div>
          <h2
            className="text-4xl md:text-5xl font-black tracking-tighter mb-16"
            style={{ fontFamily: "Space Grotesk, sans-serif" }}
          >
            What&apos;s Inside<span className="text-green-400">_</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {features.map((f) => (
              <div
                key={f.num}
                className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-8 hover:border-neutral-700 transition-colors group"
              >
                <div className="flex items-start justify-between mb-6">
                  <span className="font-mono text-4xl font-black text-neutral-800 group-hover:text-neutral-700 transition-colors">
                    {f.num}
                  </span>
                  {f.icon}
                </div>
                <h3
                  className="text-xl font-bold mb-3 tracking-tight"
                  style={{ fontFamily: "Space Grotesk, sans-serif" }}
                >
                  {f.title}
                </h3>
                <p className="text-neutral-400 font-mono text-sm leading-relaxed">
                  {f.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture */}
      <section className="px-6 py-24 border-t border-neutral-800">
        <div className="max-w-7xl mx-auto">
          <div className="font-mono text-sm text-neutral-500 mb-4">
            ~/architecture $ cat layers.yaml
          </div>
          <h2
            className="text-4xl md:text-5xl font-black tracking-tighter mb-16"
            style={{ fontFamily: "Space Grotesk, sans-serif" }}
          >
            Architecture<span className="text-green-400">_</span>
          </h2>
          <div className="space-y-4">
            {architectureLayers.map((layer, i) => (
              <div
                key={layer.label}
                className={`bg-neutral-900/50 border-l-4 ${layer.color} border border-neutral-800 rounded-lg p-6`}
              >
                <div className="flex flex-col md:flex-row md:items-center gap-4">
                  <div className="md:w-48 shrink-0">
                    <span className="font-mono text-xs text-neutral-500">LAYER {String(i).padStart(2, "0")}</span>
                    <h3
                      className={`text-lg font-bold ${layer.accent}`}
                      style={{ fontFamily: "Space Grotesk, sans-serif" }}
                    >
                      {layer.label}
                    </h3>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {layer.items.map((item) => (
                      <span
                        key={item}
                        className="px-3 py-1 bg-neutral-800/50 border border-neutral-700 rounded font-mono text-sm text-neutral-300"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quick Start */}
      <section className="px-6 py-24 border-t border-neutral-800">
        <div className="max-w-7xl mx-auto">
          <div className="font-mono text-sm text-neutral-500 mb-4">
            ~/quickstart $ cat install.sh
          </div>
          <h2
            className="text-4xl md:text-5xl font-black tracking-tighter mb-16"
            style={{ fontFamily: "Space Grotesk, sans-serif" }}
          >
            Quick Start<span className="text-green-400">_</span>
          </h2>
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg overflow-hidden max-w-3xl">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-neutral-800">
              <div className="w-3 h-3 rounded-full bg-red-500/80" />
              <div className="w-3 h-3 rounded-full bg-yellow-500/80" />
              <div className="w-3 h-3 rounded-full bg-green-500/80" />
              <span className="ml-2 text-xs font-mono text-neutral-500">bash</span>
            </div>
            <pre className="p-6 font-mono text-sm leading-relaxed overflow-x-auto">
              {quickStart.split("\n").map((line, i) => (
                <div key={i} className={line.startsWith("#") ? "text-neutral-500" : "text-green-400"}>
                  {line}
                </div>
              ))}
            </pre>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="px-6 py-24 border-t border-neutral-800">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {stats.map((s) => (
              <div
                key={s.label}
                className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-8 text-center"
              >
                <div
                  className={`text-3xl md:text-4xl font-black tracking-tighter ${s.color}`}
                  style={{ fontFamily: "Space Grotesk, sans-serif" }}
                >
                  {s.value}
                </div>
                <div className="font-mono text-sm text-neutral-500 mt-2">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-neutral-800 px-6 py-16">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-12">
            <div>
              <div className="font-mono text-sm text-green-400 mb-4">$ observo</div>
              <p className="font-mono text-xs text-neutral-500 leading-relaxed">
                Open-source ML &amp; LLM monitoring platform.
              </p>
            </div>
            <div>
              <div className="font-mono text-xs text-neutral-500 mb-4 uppercase tracking-wider">Product</div>
              <div className="space-y-2">
                <Link href="/dashboard" className="block font-mono text-sm text-neutral-400 hover:text-green-400 transition-colors">Dashboard</Link>
                <Link href="/drift" className="block font-mono text-sm text-neutral-400 hover:text-green-400 transition-colors">Drift Detection</Link>
                <Link href="/llm" className="block font-mono text-sm text-neutral-400 hover:text-green-400 transition-colors">LLM Monitoring</Link>
                <Link href="/alerts" className="block font-mono text-sm text-neutral-400 hover:text-green-400 transition-colors">Alerts</Link>
              </div>
            </div>
            <div>
              <div className="font-mono text-xs text-neutral-500 mb-4 uppercase tracking-wider">Resources</div>
              <div className="space-y-2">
                <Link href="/datasets" className="block font-mono text-sm text-neutral-400 hover:text-green-400 transition-colors">Documentation</Link>
                <Link href="/settings" className="block font-mono text-sm text-neutral-400 hover:text-green-400 transition-colors">API Reference</Link>
                <Link href="/reports" className="block font-mono text-sm text-neutral-400 hover:text-green-400 transition-colors">Examples</Link>
                <Link href="/projects" className="block font-mono text-sm text-neutral-400 hover:text-green-400 transition-colors">Changelog</Link>
              </div>
            </div>
            <div>
              <div className="font-mono text-xs text-neutral-500 mb-4 uppercase tracking-wider">Community</div>
              <div className="space-y-2">
                <a href="https://github.com/Teja-m9/observo" target="_blank" rel="noopener noreferrer" className="block font-mono text-sm text-neutral-400 hover:text-green-400 transition-colors">GitHub</a>
                <a href="https://discord.gg" target="_blank" rel="noopener noreferrer" className="block font-mono text-sm text-neutral-400 hover:text-green-400 transition-colors">Discord</a>
                <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" className="block font-mono text-sm text-neutral-400 hover:text-green-400 transition-colors">Twitter</a>
                <Link href="/reports" className="block font-mono text-sm text-neutral-400 hover:text-green-400 transition-colors">Blog</Link>
              </div>
            </div>
          </div>
          <div className="mt-16 pt-8 border-t border-neutral-800 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="font-mono text-xs text-neutral-600">
              &copy; 2026 observo. MIT License.
            </div>
            <div className="font-mono text-xs text-neutral-600">
              Built with Next.js, FastAPI, and open-source tools
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
