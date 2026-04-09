# evidently_extended

**ML & LLM Monitoring Platform. Extended.**

An open-source, production-ready monitoring platform for machine learning models and LLM systems. Built on top of [Evidently AI](https://github.com/evidentlyai/evidently) concepts with a modern React dashboard, FastAPI backend, and extended capabilities for real-time monitoring, LLM evaluation, and enterprise-scale deployments.

---

## Features

### 01 — Drift Detection
- **PSI** (Population Stability Index) — quantify distribution shifts
- **MMD** (Maximum Mean Discrepancy) — kernel-based two-sample testing
- **CUSUM** (Cumulative Sum) — sequential change point detection
- **Wasserstein Distance** — optimal transport metric with significance testing

### 02 — LLM / GenAI Monitoring
- **Hallucination Scoring** — embedding similarity & entity consistency checks
- **Prompt Drift Detection** — track prompt distribution changes over time
- **RAG Evaluation** — context relevance, answer faithfulness, retrieval quality

### 03 — Real-time Engine
- **Streaming Statistics** — online mean, variance, quantiles via reservoir sampling
- **Live Alerts** — threshold, anomaly, and trend-based alerting with severity levels
- **WebSocket Push** — real-time dashboard updates without polling

### 04 — Performance & Scale
- **Async Processing** — non-blocking computation pipeline
- **Caching Layer** — Redis-backed result caching
- **Batch Processing** — efficient bulk metric computation

---

## Architecture

```
React Frontend ─── FastAPI Backend ─── Core Engine
      │                   │                 │
  Dashboards         REST/WS API      Drift Detection
  Charts             Auth/JWT         LLM Monitoring
  Alerts UI          Job Scheduler    Real-time Stats
  LLM Panel          Plugin Registry  Performance
      │                   │                 │
      └───────── Data & Storage Layer ──────┘
                         │
            PostgreSQL · Redis · S3/MinIO
```

See [docs/architecture.md](docs/architecture.md) for the full system design.

---

## Quick Start

### Using Docker Compose (recommended)

```bash
# Clone the repository
git clone https://github.com/yourusername/evidently-extended.git
cd evidently-extended

# Copy environment configuration
cp .env.example .env

# Start all services
docker compose up -d

# Frontend: http://localhost:3000
# Backend API: http://localhost:8000
# API Docs: http://localhost:8000/docs
```

### Manual Setup

**Backend:**
```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Get JWT token |
| GET | `/api/projects` | List projects |
| POST | `/api/projects` | Create project |
| POST | `/api/drift/analyze` | Run drift analysis |
| GET | `/api/drift/results/{id}` | Get drift results |
| POST | `/api/llm/evaluate` | Evaluate LLM response |
| POST | `/api/llm/hallucination` | Check hallucination |
| GET | `/api/alerts` | List alerts |
| POST | `/api/alerts/rules` | Create alert rule |
| POST | `/api/reports` | Generate report |
| WS | `/ws/metrics` | Real-time metrics stream |

Full API documentation available at `http://localhost:8000/docs` when running.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14, React 18, TypeScript, Tailwind CSS, Recharts |
| Backend | FastAPI, SQLAlchemy 2.0, Pydantic v2 |
| Database | PostgreSQL 16, Redis 7 |
| Storage | MinIO (S3-compatible) |
| Monitoring | Prometheus, Grafana |
| Infrastructure | Docker, Docker Compose |

---

## Configuration

All configuration is done through environment variables. See [.env.example](.env.example) for the complete list.

Key settings:
- `DATABASE_URL` — PostgreSQL connection string
- `REDIS_URL` — Redis connection string
- `JWT_SECRET` — Secret key for JWT tokens
- `CORS_ORIGINS` — Allowed frontend origins

---

## Extending

### Custom Drift Detector

```python
from backend.core.drift import BaseDriftDetector

class MyDetector(BaseDriftDetector):
    def detect(self, reference, current):
        # Your detection logic
        score = compute_my_metric(reference, current)
        return DriftResult(score=score, is_drift=score > self.threshold)
```

### Custom LLM Evaluator

```python
from backend.core.llm import BaseEvaluator

class MyEvaluator(BaseEvaluator):
    def evaluate(self, prompt, response, context=None):
        # Your evaluation logic
        return EvalResult(score=0.95, details={...})
```

Register your extension:
```python
from backend.services.plugin_registry import registry
registry.register("my_detector", MyDetector)
```

---

## Monitoring Stack (Optional)

Enable Prometheus + Grafana for infrastructure monitoring:

```bash
docker compose --profile monitoring up -d
# Grafana: http://localhost:3001 (admin/admin)
# Prometheus: http://localhost:9090
```

---

## Contributing

We welcome contributions! Please read our [Contributing Guide](CONTRIBUTING.md) for details on:
- Setting up the development environment
- Code style and conventions
- Submitting pull requests

---

## License

This project is licensed under the [Apache License 2.0](LICENSE).

---

## Acknowledgments

- [Evidently AI](https://github.com/evidentlyai/evidently) — the foundational ML monitoring library
- Built with FastAPI, Next.js, and the open-source ecosystem
