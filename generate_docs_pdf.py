"""Generate comprehensive project documentation PDF for Observo."""

from fpdf import FPDF
import os
import datetime


class DocsPDF(FPDF):
    """Custom PDF with headers and footers."""

    def header(self):
        if self.page_no() == 1:
            return
        self.set_font("Helvetica", "I", 8)
        self.set_text_color(120, 120, 120)
        self.cell(0, 10, "Observo - Project Documentation", align="L")
        self.cell(0, 10, f"Page {self.page_no()}/{{nb}}", align="R")
        self.ln(12)
        self.set_draw_color(200, 200, 200)
        self.line(10, 18, 200, 18)
        self.ln(2)

    def footer(self):
        self.set_y(-15)
        self.set_font("Helvetica", "I", 7)
        self.set_text_color(150, 150, 150)
        self.cell(0, 10, f"Generated on {datetime.datetime.now().strftime('%B %d, %Y')} | Apache 2.0 License", align="C")

    def chapter_title(self, num, title):
        self.set_font("Helvetica", "B", 18)
        self.set_text_color(20, 80, 60)
        self.cell(0, 12, f"{num}. {title}", ln=True)
        self.set_draw_color(93, 202, 165)
        self.set_line_width(0.8)
        self.line(10, self.get_y(), 200, self.get_y())
        self.ln(6)

    def section_title(self, title):
        self.set_font("Helvetica", "B", 13)
        self.set_text_color(40, 40, 40)
        self.cell(0, 8, title, ln=True)
        self.ln(2)

    def subsection_title(self, title):
        self.set_font("Helvetica", "B", 11)
        self.set_text_color(60, 60, 60)
        self.cell(0, 7, title, ln=True)
        self.ln(1)

    def body_text(self, text):
        self.set_font("Helvetica", "", 10)
        self.set_text_color(50, 50, 50)
        safe = text.encode("latin-1", errors="replace").decode("latin-1")
        self.multi_cell(0, 5.5, safe)
        self.ln(2)

    def code_block(self, code, max_lines=50):
        self.set_font("Courier", "", 7.5)
        self.set_fill_color(245, 245, 245)
        self.set_text_color(30, 30, 30)
        lines = code.split("\n")[:max_lines]
        for line in lines:
            safe = line.replace("\t", "    ")[:120]
            safe = safe.encode("latin-1", errors="replace").decode("latin-1")
            self.cell(0, 4, f"  {safe}", ln=True, fill=True)
        if len(code.split("\n")) > max_lines:
            self.set_font("Courier", "I", 7.5)
            self.set_text_color(120, 120, 120)
            self.cell(0, 4, f"  ... ({len(code.split(chr(10))) - max_lines} more lines)", ln=True, fill=True)
        self.ln(3)

    def bullet(self, text):
        self.set_font("Helvetica", "", 10)
        self.set_text_color(50, 50, 50)
        safe = text.encode("latin-1", errors="replace").decode("latin-1")
        self.set_x(10)
        self.multi_cell(190, 5.5, f"  - {safe}")

    def table_row(self, cols, widths, bold=False, fill=False):
        style = "B" if bold else ""
        self.set_font("Helvetica", style, 9)
        if fill:
            self.set_fill_color(235, 245, 240)
        self.set_text_color(40, 40, 40)
        self.set_x(10)
        for col, w in zip(cols, widths):
            safe = str(col).encode("latin-1", errors="replace").decode("latin-1")
            max_chars = int(w / 2.2)
            self.cell(w, 7, safe[:max_chars], border=1, fill=fill)
        self.ln()
        self.set_x(10)


def read_file(path):
    """Read a file and return its contents."""
    try:
        with open(path, "r", encoding="utf-8", errors="replace") as f:
            return f.read()
    except Exception:
        return "(file not readable)"


def main():
    base = os.path.dirname(os.path.abspath(__file__))
    pdf = DocsPDF()
    pdf.alias_nb_pages()
    pdf.set_auto_page_break(auto=True, margin=20)

    # =====================================================================
    # COVER PAGE
    # =====================================================================
    pdf.add_page()
    pdf.ln(40)
    pdf.set_font("Helvetica", "B", 36)
    pdf.set_text_color(20, 80, 60)
    pdf.cell(0, 15, "Observo", ln=True, align="C")
    pdf.ln(4)
    pdf.set_font("Helvetica", "", 16)
    pdf.set_text_color(80, 80, 80)
    pdf.cell(0, 10, "ML & LLM Monitoring Platform", ln=True, align="C")
    pdf.ln(2)
    pdf.set_font("Helvetica", "I", 12)
    pdf.set_text_color(93, 202, 165)
    pdf.cell(0, 8, "Complete Project Documentation", ln=True, align="C")
    pdf.ln(20)

    pdf.set_font("Helvetica", "", 10)
    pdf.set_text_color(100, 100, 100)
    info_lines = [
        f"Generated: {datetime.datetime.now().strftime('%B %d, %Y')}",
        "Repository: github.com/Teja-m9/observo",
        "License: Apache 2.0",
        "Tech Stack: FastAPI + Next.js 14 + PostgreSQL + Redis",
        "Total Files: 76 | Total Lines of Code: 16,143",
    ]
    for line in info_lines:
        pdf.cell(0, 7, line, ln=True, align="C")

    pdf.ln(20)
    pdf.set_draw_color(93, 202, 165)
    pdf.set_line_width(0.5)
    pdf.line(60, pdf.get_y(), 150, pdf.get_y())
    pdf.ln(10)

    pdf.set_font("Helvetica", "", 9)
    pdf.set_text_color(120, 120, 120)
    pdf.multi_cell(0, 5, (
        "An open-source, production-ready monitoring platform for machine learning models "
        "and LLM systems. Built on Observo concepts with a modern React dashboard, "
        "FastAPI backend, and extended capabilities for real-time monitoring, LLM evaluation, "
        "and enterprise-scale deployments."
    ), align="C")

    # =====================================================================
    # TABLE OF CONTENTS
    # =====================================================================
    pdf.add_page()
    pdf.set_font("Helvetica", "B", 22)
    pdf.set_text_color(20, 80, 60)
    pdf.cell(0, 12, "Table of Contents", ln=True)
    pdf.ln(8)

    toc = [
        ("1", "Project Overview"),
        ("2", "Architecture"),
        ("3", "Backend - FastAPI"),
        ("4", "Core Engine - Drift Detection"),
        ("5", "Core Engine - LLM Monitoring"),
        ("6", "Core Engine - Real-time & Alerts"),
        ("7", "Core Engine - Performance"),
        ("8", "Database Models"),
        ("9", "API Routes & Endpoints"),
        ("10", "Frontend - Next.js"),
        ("11", "Frontend - Components"),
        ("12", "Frontend - Pages"),
        ("13", "Infrastructure & Deployment"),
        ("14", "Open Source & Contributing"),
        ("15", "File Index"),
    ]
    for num, title in toc:
        pdf.set_font("Helvetica", "", 11)
        pdf.set_text_color(50, 50, 50)
        pdf.cell(15, 8, num + ".")
        pdf.cell(0, 8, title, ln=True)
    pdf.ln(4)

    # =====================================================================
    # 1. PROJECT OVERVIEW
    # =====================================================================
    pdf.add_page()
    pdf.chapter_title("1", "Project Overview")

    pdf.body_text(
        "Observo is a full-stack, open-source ML and LLM monitoring platform. "
        "It extends the concepts of Observo with a production-ready architecture featuring "
        "a FastAPI backend, Next.js frontend, and comprehensive monitoring capabilities."
    )

    pdf.section_title("Key Features")
    features = [
        "Drift Detection: PSI, MMD, CUSUM, Wasserstein, KS-test, KL-divergence, Jensen-Shannon, Chi-squared",
        "LLM Monitoring: Hallucination scoring, prompt drift detection, RAG evaluation (faithfulness, relevance, context)",
        "Real-time Engine: WebSocket streaming, online statistics (Welford's algorithm), reservoir sampling for quantiles",
        "Alert System: Threshold, anomaly (z-score), and trend-based (OLS slope) rules with cooldown and severity levels",
        "Performance: LRU caching with TTL, async batch processing, map-reduce for large datasets",
        "Plugin System: Dynamic plugin registry with module discovery and lifecycle management",
        "Job Scheduler: Asyncio-based background task scheduler for periodic monitoring",
        "Auth: JWT with access/refresh tokens, bcrypt password hashing, role-based access",
    ]
    for f in features:
        pdf.bullet(f)
    pdf.ln(4)

    pdf.section_title("Tech Stack")
    widths = [50, 140]
    pdf.table_row(["Layer", "Technologies"], widths, bold=True, fill=True)
    stack = [
        ["Frontend", "Next.js 14, React 18, TypeScript, Tailwind CSS, Recharts, TanStack Query"],
        ["Backend", "FastAPI, SQLAlchemy 2.0 (async), Pydantic v2, python-jose (JWT)"],
        ["Database", "PostgreSQL 16 (asyncpg), Redis 7"],
        ["Storage", "MinIO (S3-compatible), report snapshots"],
        ["Monitoring", "Prometheus, Grafana (optional profile)"],
        ["Infrastructure", "Docker, Docker Compose, multi-stage Dockerfiles"],
        ["Core Libs", "NumPy, SciPy, scikit-learn (statistics and drift algorithms)"],
    ]
    for row in stack:
        pdf.table_row(row, widths)
    pdf.ln(4)

    pdf.section_title("Project Statistics")
    widths2 = [80, 110]
    pdf.table_row(["Metric", "Value"], widths2, bold=True, fill=True)
    stats = [
        ["Total Files", "76"],
        ["Lines of Code", "16,143"],
        ["Backend Files (Python)", "34"],
        ["Frontend Files (TS/TSX)", "29"],
        ["Config & Infrastructure", "13"],
        ["Drift Detection Methods", "8 (PSI, MMD, CUSUM, Wasserstein, KS, KL, JS, Chi2)"],
        ["LLM Evaluation Modules", "3 (Hallucination, Prompt Drift, RAG)"],
        ["API Endpoints", "25+"],
        ["Database Models", "8 (User, Project, Report, DriftResult, LLMEvaluation, Alert, Plugin, JobSchedule)"],
        ["Frontend Pages", "7 (Landing, Dashboard, Drift, LLM, Alerts, Reports, Projects)"],
        ["React Components", "11 (Layout: 3, UI: 3, Dashboard: 3, Charts: 2)"],
    ]
    for row in stats:
        pdf.table_row(row, widths2)

    # =====================================================================
    # 2. ARCHITECTURE
    # =====================================================================
    pdf.add_page()
    pdf.chapter_title("2", "Architecture")

    pdf.body_text(
        "The platform follows a layered architecture with clear separation of concerns. "
        "Data flows from ingestion through the core engine to storage and presentation."
    )

    pdf.section_title("System Layers")
    layers = [
        ("Layer 1: Presentation", "React/Next.js frontend with real-time WebSocket dashboard, "
         "Recharts visualizations, and a brutalist terminal-inspired UI design."),
        ("Layer 2: API Gateway", "FastAPI backend with REST + WebSocket APIs, JWT authentication, "
         "CORS middleware, rate limiting, and request validation via Pydantic v2."),
        ("Layer 3: Core Engine", "Statistical and ML-based algorithms for drift detection (PSI, MMD, "
         "CUSUM, Wasserstein), LLM evaluation (hallucination, RAG, prompt drift), real-time streaming "
         "statistics, and an alert rules engine."),
        ("Layer 4: Data & Storage", "PostgreSQL for metadata and results, Redis for caching and "
         "pub/sub, MinIO (S3-compatible) for report snapshots and artifacts."),
        ("Layer 5: Integrations", "ML platforms (MLflow, SageMaker), alerting (PagerDuty, Slack), "
         "LLM providers (OpenAI, Anthropic), observability (Prometheus, Grafana)."),
    ]
    for title, desc in layers:
        pdf.subsection_title(title)
        pdf.body_text(desc)

    pdf.section_title("Data Flow")
    flow = [
        "1. Data ingested via REST API or streaming connectors",
        "2. Core engine processes metrics using configured detectors",
        "3. Results stored in PostgreSQL, cached in Redis",
        "4. WebSocket pushes real-time updates to connected dashboards",
        "5. Alert engine evaluates rules and triggers notifications",
        "6. Reports generated on-demand or on schedule via job scheduler",
    ]
    for step in flow:
        pdf.bullet(step)

    # =====================================================================
    # 3. BACKEND - FASTAPI
    # =====================================================================
    pdf.add_page()
    pdf.chapter_title("3", "Backend - FastAPI")

    pdf.section_title("Application Entry Point (main.py)")
    pdf.body_text(
        "The FastAPI application uses a factory pattern with async lifespan management. "
        "On startup it initializes the database, loads plugins, and starts the background "
        "job scheduler. On shutdown it gracefully stops all services."
    )
    code = read_file(os.path.join(base, "backend", "main.py"))
    pdf.code_block(code, max_lines=40)

    pdf.section_title("Configuration (config.py)")
    pdf.body_text(
        "All configuration is managed through pydantic-settings, loading from environment "
        "variables and .env files. Settings cover database, Redis, JWT, CORS, external APIs, "
        "WebSocket heartbeat, scheduler intervals, and plugin directories."
    )
    code = read_file(os.path.join(base, "backend", "config.py"))
    pdf.code_block(code, max_lines=40)

    pdf.section_title("Authentication Middleware")
    pdf.body_text(
        "JWT-based authentication with HTTPBearer security scheme. Supports access and refresh "
        "tokens, bcrypt password hashing via passlib, and dependency injection for protected routes."
    )
    code = read_file(os.path.join(base, "backend", "api", "middleware", "auth.py"))
    pdf.code_block(code, max_lines=40)

    # =====================================================================
    # 4. CORE ENGINE - DRIFT
    # =====================================================================
    pdf.add_page()
    pdf.chapter_title("4", "Core Engine - Drift Detection")

    pdf.body_text(
        "The drift detection module provides multiple statistical methods for identifying "
        "distribution shifts between reference and observed data."
    )

    pdf.section_title("4.1 Population Stability Index (PSI)")
    pdf.body_text(
        "PSI measures distribution shift using bucketing and log-ratio comparisons. "
        "Supports quantile, fixed-width, and custom bucket strategies. Values: "
        "<0.10 = no shift, 0.10-0.25 = moderate, >=0.25 = significant."
    )
    code = read_file(os.path.join(base, "backend", "core", "drift", "psi.py"))
    pdf.code_block(code, max_lines=45)

    pdf.add_page()
    pdf.section_title("4.2 Maximum Mean Discrepancy (MMD)")
    pdf.body_text(
        "Kernel-based two-sample test using RBF kernel with median heuristic bandwidth "
        "selection. Uses unbiased U-statistic estimator and permutation test for p-value."
    )
    code = read_file(os.path.join(base, "backend", "core", "drift", "mmd.py"))
    pdf.code_block(code, max_lines=45)

    pdf.add_page()
    pdf.section_title("4.3 CUSUM (Cumulative Sum)")
    pdf.body_text(
        "Sequential change-point detection using two-sided tabular CUSUM with automatic "
        "parameter estimation and optional streaming mode with reset-on-alarm."
    )
    code = read_file(os.path.join(base, "backend", "core", "drift", "cusum.py"))
    pdf.code_block(code, max_lines=45)

    pdf.add_page()
    pdf.section_title("4.4 Wasserstein Distance")
    pdf.body_text(
        "Optimal transport metric (Earth Mover's Distance) with permutation significance "
        "testing and effect size. Includes sliced Wasserstein for multi-dimensional data."
    )
    code = read_file(os.path.join(base, "backend", "core", "drift", "wasserstein.py"))
    pdf.code_block(code, max_lines=45)

    # =====================================================================
    # 5. CORE ENGINE - LLM
    # =====================================================================
    pdf.add_page()
    pdf.chapter_title("5", "Core Engine - LLM Monitoring")

    pdf.section_title("5.1 Hallucination Scorer")
    pdf.body_text(
        "Detects hallucinations using three strategies: (1) cosine embedding similarity "
        "between source and response, (2) regex-based entity extraction and verification, "
        "(3) sentence-level factual consistency via embedding alignment. Produces a weighted "
        "aggregate score [0,1] with severity classification."
    )
    code = read_file(os.path.join(base, "backend", "core", "llm", "hallucination.py"))
    pdf.code_block(code, max_lines=45)

    pdf.add_page()
    pdf.section_title("5.2 Prompt Drift Detector")
    pdf.body_text(
        "Tracks centroid shift via cosine distance on embeddings and token distribution "
        "drift via Jensen-Shannon divergence and chi-squared test. Reports top gained/lost tokens."
    )
    code = read_file(os.path.join(base, "backend", "core", "llm", "prompt_drift.py"))
    pdf.code_block(code, max_lines=45)

    pdf.add_page()
    pdf.section_title("5.3 RAG Evaluator")
    pdf.body_text(
        "Evaluates Retrieval-Augmented Generation quality: context relevance (query vs chunks), "
        "answer faithfulness (answer sentences vs context), and answer relevance (query vs answer). "
        "All embedding-based with per-sentence grounding analysis."
    )
    code = read_file(os.path.join(base, "backend", "core", "llm", "rag_eval.py"))
    pdf.code_block(code, max_lines=45)

    # =====================================================================
    # 6. REAL-TIME & ALERTS
    # =====================================================================
    pdf.add_page()
    pdf.chapter_title("6", "Core Engine - Real-time & Alerts")

    pdf.section_title("6.1 Streaming Statistics Engine")
    pdf.body_text(
        "Thread-safe streaming statistics using Welford's algorithm for online mean/variance, "
        "reservoir sampling for quantile estimation, EWMA tracking, and min/max/sum. "
        "MultiVariateStreamingStats wraps multiple named metrics."
    )
    code = read_file(os.path.join(base, "backend", "core", "realtime", "streaming.py"))
    pdf.code_block(code, max_lines=45)

    pdf.add_page()
    pdf.section_title("6.2 Alert Rules Engine")
    pdf.body_text(
        "Three rule types: ThresholdRule (upper/lower bounds with consecutive breach counting), "
        "AnomalyRule (z-score with Welford running stats and warmup period), "
        "TrendRule (OLS slope + R-squared over sliding window). All support cooldown and callbacks."
    )
    code = read_file(os.path.join(base, "backend", "core", "realtime", "alerts.py"))
    pdf.code_block(code, max_lines=45)

    # =====================================================================
    # 7. PERFORMANCE ENGINE
    # =====================================================================
    pdf.add_page()
    pdf.chapter_title("7", "Core Engine - Performance")

    pdf.body_text(
        "High-performance computation engine with LRU caching (per-entry TTL), "
        "synchronous and async batch processing, and a computation engine with "
        "decorator-based caching and timing/profiling statistics."
    )
    code = read_file(os.path.join(base, "backend", "core", "performance", "engine.py"))
    pdf.code_block(code, max_lines=50)

    # =====================================================================
    # 8. DATABASE MODELS
    # =====================================================================
    pdf.add_page()
    pdf.chapter_title("8", "Database Models")

    pdf.body_text(
        "SQLAlchemy 2.0 async ORM models with PostgreSQL. All models use UUID primary keys, "
        "timestamp mixins, JSONB columns for flexible data, and composite indexes for query performance."
    )

    pdf.section_title("Models Overview")
    widths3 = [35, 155]
    pdf.table_row(["Model", "Purpose & Key Fields"], widths3, bold=True, fill=True)
    models = [
        ["User", "email, username, hashed_password, is_active, is_superuser"],
        ["Project", "name, description, owner FK, config (JSONB), is_archived"],
        ["Report", "project FK, title, report_type, status, parameters (JSONB), result_payload (JSONB)"],
        ["DriftResult", "project FK, feature_name, drift_method, drift_score, is_drifted, threshold"],
        ["LLMEvaluation", "project FK, eval_type, prompt, response, context, score, passed, details (JSONB)"],
        ["Alert", "project FK, owner FK, name, metric, condition, threshold_value, severity, status"],
        ["Plugin", "name, version, plugin_type, module_path, entry_point, config (JSONB)"],
        ["JobSchedule", "project FK, name, job_type, cron_expression, interval_seconds, is_active"],
    ]
    for row in models:
        pdf.table_row(row, widths3)
    pdf.ln(4)

    pdf.section_title("Full Database Code")
    code = read_file(os.path.join(base, "backend", "models", "database.py"))
    pdf.code_block(code, max_lines=60)

    # =====================================================================
    # 9. API ROUTES
    # =====================================================================
    pdf.add_page()
    pdf.chapter_title("9", "API Routes & Endpoints")

    pdf.section_title("Endpoint Summary")
    widths4 = [25, 60, 105]
    pdf.table_row(["Method", "Endpoint", "Description"], widths4, bold=True, fill=True)
    endpoints = [
        ["POST", "/api/v1/auth/register", "Create a new user account"],
        ["POST", "/api/v1/auth/login", "Authenticate and get JWT tokens"],
        ["POST", "/api/v1/auth/refresh", "Refresh an expired access token"],
        ["GET", "/api/v1/auth/me", "Get current user profile"],
        ["POST", "/api/v1/projects", "Create a new monitoring project"],
        ["GET", "/api/v1/projects", "List projects (paginated, filterable)"],
        ["GET", "/api/v1/projects/{id}", "Get project details"],
        ["PATCH", "/api/v1/projects/{id}", "Update project"],
        ["DELETE", "/api/v1/projects/{id}", "Delete project"],
        ["POST", "/api/v1/drift/analyze", "Run drift analysis (KS, PSI, KL, Wasserstein, Chi2, JS)"],
        ["GET", "/api/v1/drift/results", "List drift results (paginated)"],
        ["GET", "/api/v1/drift/results/{id}", "Get single drift result"],
        ["POST", "/api/v1/drift/compare", "Compare two distributions (histogram + stats)"],
        ["POST", "/api/v1/llm/evaluate", "Evaluate LLM response"],
        ["POST", "/api/v1/llm/hallucination", "Run hallucination check"],
        ["POST", "/api/v1/llm/rag-eval", "RAG evaluation (faithfulness, relevance, context)"],
        ["POST", "/api/v1/llm/prompt-drift", "Detect prompt drift"],
        ["GET", "/api/v1/llm/evaluations", "List LLM evaluations"],
        ["POST", "/api/v1/reports", "Generate a report"],
        ["GET", "/api/v1/reports", "List reports"],
        ["POST", "/api/v1/reports/{id}/export", "Export report (JSON, HTML, PDF)"],
        ["POST", "/api/v1/alerts", "Create alert rule"],
        ["GET", "/api/v1/alerts", "List alerts"],
        ["POST", "/api/v1/alerts/{id}/ack", "Acknowledge an alert"],
        ["WS", "/ws/{channel}", "Real-time metric streaming (WebSocket)"],
    ]
    for row in endpoints:
        pdf.table_row(row, widths4)
    pdf.ln(4)

    pdf.section_title("Drift Detection API (Full Code)")
    code = read_file(os.path.join(base, "backend", "api", "routes", "drift.py"))
    pdf.code_block(code, max_lines=50)

    # =====================================================================
    # 10. FRONTEND - NEXT.JS
    # =====================================================================
    pdf.add_page()
    pdf.chapter_title("10", "Frontend - Next.js")

    pdf.body_text(
        "The frontend is built with Next.js 14 (App Router), React 18, TypeScript, and Tailwind CSS. "
        "It follows a 'New Brutalist' design aesthetic with dark theme, terminal-style headers, "
        "Space Grotesk + JetBrains Mono fonts, and high-contrast monochrome with color accents."
    )

    pdf.section_title("Design System")
    widths5 = [45, 145]
    pdf.table_row(["Element", "Specification"], widths5, bold=True, fill=True)
    design = [
        ["Background", "#0a0a0a (near black)"],
        ["Text", "#e5e5e5 (light gray), #a3a3a3 (secondary)"],
        ["Success/Green", "#5dcaa5 (green-400) - stable metrics, active states"],
        ["Warning/Orange", "#ef9f27 (orange-400) - moderate drift, warnings"],
        ["Error/Red", "#f0997b (red-400) - critical alerts, failures"],
        ["Info/Blue", "#85b7eb (blue-400) - informational badges"],
        ["Headings Font", "Space Grotesk (variable weight)"],
        ["Code/Data Font", "JetBrains Mono (monospace)"],
        ["Cards", "bg-neutral-900/50, border-neutral-800, rounded-lg"],
        ["Section Headers", "Terminal style: ~/path $ command --flags_"],
        ["Numbered Sections", "01, 02, 03... in large text"],
    ]
    for row in design:
        pdf.table_row(row, widths5)
    pdf.ln(4)

    pdf.section_title("Landing Page")
    pdf.body_text(
        "The landing page showcases the project with a hero section featuring the 'Observo' "
        "branding, terminal animation, feature cards (01-04), architecture layers, quick start terminal "
        "code block, and stats grid."
    )
    code = read_file(os.path.join(base, "frontend", "src", "app", "page.tsx"))
    pdf.code_block(code, max_lines=45)

    # =====================================================================
    # 11. FRONTEND - COMPONENTS
    # =====================================================================
    pdf.add_page()
    pdf.chapter_title("11", "Frontend - Components")

    pdf.section_title("Component Library")
    widths6 = [40, 150]
    pdf.table_row(["Component", "Description"], widths6, bold=True, fill=True)
    components = [
        ["Navbar", "Top bar: terminal breadcrumb, WS status, notifications, user dropdown"],
        ["Sidebar", "Collapsible nav: logo, 6 numbered items with icons, terminal prompt"],
        ["Footer", "Version, status indicator, external links"],
        ["Button", "4 variants (primary/secondary/danger/ghost), 3 sizes, loading state"],
        ["Card", "Dark bg, optional terminal-style header, status badge"],
        ["Badge", "5 variants (success/warning/error/info/neutral) with dot indicator"],
        ["MetricCard", "Large number, label, trend arrow, sparkline, change percentage"],
        ["DriftChart", "Line chart: drift score over time, threshold lines, severity regions"],
        ["AlertsFeed", "Scrollable list: severity badges, timestamps, acknowledge button"],
        ["TimeSeriesChart", "Reusable multi-line chart with configurable data keys"],
        ["DistributionChart", "Overlapping histograms for reference vs current distributions"],
    ]
    for row in components:
        pdf.table_row(row, widths6)

    # =====================================================================
    # 12. FRONTEND - PAGES
    # =====================================================================
    pdf.add_page()
    pdf.chapter_title("12", "Frontend - Pages")

    pages = [
        ("Landing Page (/)", "Hero with branding, terminal animation, 4 feature cards, "
         "architecture layers, quick start code block, stats grid, footer with links."),
        ("Dashboard (/dashboard)", "4 MetricCards (models, drifts, evaluations, alerts), "
         "drift score bar chart, two-column alerts feed + recent reports list. All with mock data."),
        ("Drift Detection (/drift)", "Summary bar (drifted/warning/stable), feature selector, "
         "method toggles (PSI/MMD/CUSUM/Wasserstein), distribution comparison chart, "
         "results table with color-coded scores, historical drift timeline."),
        ("LLM Monitor (/llm)", "4 metric cards (hallucination, prompt drift, RAG relevance, "
         "response quality) with threshold bars, multi-line timeline chart, expandable "
         "evaluation detail cards with score breakdowns and progress bars."),
        ("Alerts (/alerts)", "Clickable severity stat cards as filters, status filter buttons, "
         "10 alerts with severity badges and action buttons, alert rules configuration table."),
        ("Reports (/reports)", "New Report form, quick stats bar, 3-column grid of 9 report "
         "cards with status badges, type labels, pass/warn/fail progress bars."),
        ("Projects (/projects)", "New Project form, status filters, 2-column grid of project "
         "cards with drift health indicators, tag pills, 4-column stats, drift progress bars."),
    ]
    for title, desc in pages:
        pdf.subsection_title(title)
        pdf.body_text(desc)

    # =====================================================================
    # 13. INFRASTRUCTURE
    # =====================================================================
    pdf.add_page()
    pdf.chapter_title("13", "Infrastructure & Deployment")

    pdf.section_title("Docker Compose Services")
    widths7 = [35, 25, 130]
    pdf.table_row(["Service", "Port", "Details"], widths7, bold=True, fill=True)
    services = [
        ["PostgreSQL", "5432", "v16-alpine, health checks, persistent volume"],
        ["Redis", "6379", "v7-alpine, health checks, persistent volume"],
        ["Backend", "8000", "FastAPI with hot-reload, depends on postgres + redis"],
        ["Frontend", "3000", "Next.js with API proxy to backend"],
        ["MinIO", "9000/9001", "S3-compatible object storage"],
        ["Prometheus", "9090", "Metrics scraping (monitoring profile)"],
        ["Grafana", "3001", "Dashboard visualization (monitoring profile)"],
    ]
    for row in services:
        pdf.table_row(row, widths7)
    pdf.ln(4)

    pdf.section_title("Docker Compose Configuration")
    code = read_file(os.path.join(base, "docker-compose.yml"))
    pdf.code_block(code, max_lines=45)

    pdf.add_page()
    pdf.section_title("Backend Dockerfile")
    code = read_file(os.path.join(base, "Dockerfile.backend"))
    pdf.code_block(code, max_lines=30)

    pdf.section_title("Frontend Dockerfile")
    code = read_file(os.path.join(base, "Dockerfile.frontend"))
    pdf.code_block(code, max_lines=30)

    pdf.section_title("Environment Configuration")
    code = read_file(os.path.join(base, ".env.example"))
    pdf.code_block(code, max_lines=40)

    # =====================================================================
    # 14. OPEN SOURCE
    # =====================================================================
    pdf.add_page()
    pdf.chapter_title("14", "Open Source & Contributing")

    pdf.section_title("License")
    pdf.body_text("Apache License 2.0 - permissive open-source license allowing commercial use, "
                  "modification, distribution, and patent use.")

    pdf.section_title("Contributing Guidelines")
    pdf.body_text("The project includes a comprehensive CONTRIBUTING.md with:")
    contributing_items = [
        "Development setup instructions (Python 3.11+, Node.js 20+, Docker)",
        "Project structure documentation",
        "Code style guides for Python (PEP 8, type hints) and TypeScript (strict, functional components)",
        "Conventional commit message format (feat/fix/docs/test/refactor)",
        "Instructions for adding custom metrics and drift detectors",
        "Plugin development guide",
        "Testing instructions (pytest for backend, npm test for frontend)",
        "Code of conduct",
    ]
    for item in contributing_items:
        pdf.bullet(item)
    pdf.ln(4)

    pdf.section_title("Extension Points")
    pdf.body_text("The platform is designed to be extended via:")
    ext = [
        "Custom drift detectors - implement detect() method, register via plugin registry",
        "Custom LLM evaluators - implement evaluate() method with prompt/response/context inputs",
        "Custom alert channels - add notification integrations (Slack, PagerDuty, email)",
        "Custom dashboard widgets - add React components to the frontend",
        "Plugin modules - place in plugin directory, auto-discovered on startup",
    ]
    for e in ext:
        pdf.bullet(e)

    # =====================================================================
    # 15. FILE INDEX
    # =====================================================================
    pdf.add_page()
    pdf.chapter_title("15", "Complete File Index")

    pdf.body_text("All 76 files in the repository:")

    pdf.section_title("Root Files (7)")
    root_files = [
        ".env.example - Environment configuration template",
        ".gitignore - Git ignore patterns",
        "CONTRIBUTING.md - Contributing guidelines",
        "Dockerfile.backend - Backend Docker image",
        "Dockerfile.frontend - Frontend multi-stage Docker image",
        "LICENSE - Apache 2.0 license",
        "README.md - Project documentation",
        "docker-compose.yml - Full infrastructure stack",
    ]
    for f in root_files:
        pdf.bullet(f)
    pdf.ln(2)

    pdf.section_title("Backend - Core Engine (15 files)")
    core_files = [
        "core/__init__.py - Package exports",
        "core/drift/__init__.py - Drift module exports",
        "core/drift/psi.py - Population Stability Index (251 lines)",
        "core/drift/mmd.py - Maximum Mean Discrepancy",
        "core/drift/cusum.py - CUSUM change detection",
        "core/drift/wasserstein.py - Wasserstein distance",
        "core/llm/__init__.py - LLM module exports",
        "core/llm/hallucination.py - Hallucination scorer",
        "core/llm/prompt_drift.py - Prompt drift detector",
        "core/llm/rag_eval.py - RAG evaluator",
        "core/realtime/__init__.py - Realtime module exports",
        "core/realtime/streaming.py - Streaming statistics (Welford, reservoir sampling)",
        "core/realtime/alerts.py - Alert rules engine",
        "core/performance/__init__.py - Performance module exports",
        "core/performance/engine.py - Compute engine with caching",
    ]
    for f in core_files:
        pdf.bullet(f)
    pdf.ln(2)

    pdf.section_title("Backend - API & Services (19 files)")
    api_files = [
        "main.py - FastAPI application entry point",
        "config.py - Pydantic settings",
        "api/__init__.py, api/routes/__init__.py - Package exports",
        "api/middleware/__init__.py, api/middleware/auth.py - JWT auth middleware",
        "api/routes/auth.py - Authentication endpoints",
        "api/routes/projects.py - Project CRUD",
        "api/routes/drift.py - Drift analysis endpoints",
        "api/routes/llm.py - LLM evaluation endpoints",
        "api/routes/reports.py - Report generation and export",
        "api/routes/alerts.py - Alert management",
        "api/routes/websocket.py - WebSocket real-time streaming",
        "models/__init__.py, models/database.py - SQLAlchemy ORM models",
        "models/schemas.py - Pydantic request/response schemas",
        "services/__init__.py - Service exports",
        "services/job_scheduler.py - Background job scheduler",
        "services/plugin_registry.py - Plugin system",
        "tests/__init__.py, tests/test_drift.py - Test suite",
    ]
    for f in api_files:
        pdf.bullet(f)
    pdf.ln(2)

    pdf.section_title("Frontend (29 files)")
    fe_files = [
        "package.json, tsconfig.json, next.config.js, tailwind.config.js, postcss.config.js - Config",
        "src/app/globals.css - Global styles, theme, animations",
        "src/app/layout.tsx - Root layout with sidebar and navbar",
        "src/app/page.tsx - Landing page",
        "src/app/dashboard/page.tsx - Monitoring dashboard",
        "src/app/drift/page.tsx - Drift detection page",
        "src/app/llm/page.tsx - LLM monitoring page",
        "src/app/alerts/page.tsx - Alerts management",
        "src/app/reports/page.tsx - Reports page",
        "src/app/projects/page.tsx - Projects page",
        "src/components/layout/ - Navbar, Sidebar, Footer",
        "src/components/ui/ - Button, Card, Badge",
        "src/components/dashboard/ - MetricCard, DriftChart, AlertsFeed",
        "src/components/charts/ - TimeSeriesChart, DistributionChart",
        "src/hooks/useApi.ts - React Query hooks for all API domains",
        "src/hooks/useWebSocket.ts - Socket.IO real-time hook",
        "src/lib/api.ts - API client with JWT token management",
        "src/types/index.ts - TypeScript type definitions",
    ]
    for f in fe_files:
        pdf.bullet(f)

    # =====================================================================
    # OUTPUT
    # =====================================================================
    output_path = os.path.join(base, "Observo_Documentation.pdf")
    pdf.output(output_path)
    print(f"PDF generated: {output_path}")
    print(f"Pages: {pdf.page_no()}")


if __name__ == "__main__":
    main()
