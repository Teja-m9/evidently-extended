# Architecture Overview

## System Layers

```
┌─────────────────────────────────────────────────────────────┐
│                    React Frontend (Next.js)                  │
│   Custom dashboards · Real-time charts · Alerts · LLM panel │
├─────────────────────────────────────────────────────────────┤
│                    FastAPI Backend                           │
│   REST + WebSocket APIs · Auth · Jobs · Plugin registry     │
├─────────────────────────────────────────────────────────────┤
│              Core Engine (Evidently base + extensions)       │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────────┐ │
│  │  Drift   │  │ LLM/GenAI│  │ Real-time│  │Performance │ │
│  │Detection │  │ Monitor  │  │  Engine  │  │  & Scale   │ │
│  │PSI, MMD  │  │Halluc.   │  │Kafka/    │  │DuckDB/     │ │
│  │CUSUM,    │  │Prompt    │  │Redis     │  │Polars      │ │
│  │Wasserst. │  │drift,RAG │  │Streaming │  │Async       │ │
│  └──────────┘  └──────────┘  └──────────┘  └────────────┘ │
├─────────────────────────────────────────────────────────────┤
│                   Data & Storage Layer                       │
│  ┌──────────────┐  ┌────────────┐  ┌─────────────────────┐ │
│  │Time-series DB│  │Object Store│  │  Metadata Store     │ │
│  │InfluxDB/     │  │S3 / MinIO  │  │  PostgreSQL         │ │
│  │TimescaleDB   │  │Snapshots   │  │  Model Registry     │ │
│  └──────────────┘  └────────────┘  └─────────────────────┘ │
├─────────────────────────────────────────────────────────────┤
│                  Integrations & Ingest                       │
│  ML Platforms  │  Alerting     │  LLM Providers │ Observ.  │
│  MLflow        │  PagerDuty    │  OpenAI        │ Promethe │
│  SageMaker     │  Slack        │  Anthropic     │ Grafana  │
└─────────────────────────────────────────────────────────────┘
```

## Components

### Frontend (React + Next.js 14)
- **App Router** with server and client components
- **Recharts** for data visualization
- **WebSocket** for real-time metric streaming
- **TanStack Query** for server state management
- **Tailwind CSS** with brutalist design system

### Backend (FastAPI)
- **Async** request handling with uvicorn
- **SQLAlchemy 2.0** async ORM with PostgreSQL
- **JWT** authentication with refresh tokens
- **WebSocket** endpoint for live data push
- **Background tasks** for scheduled monitoring jobs
- **Plugin registry** for custom metric extensions

### Core Engine
- **Drift Detection**: PSI, MMD, CUSUM, Wasserstein distance
- **LLM Monitoring**: Hallucination scoring, prompt drift, RAG evaluation
- **Real-time**: Streaming statistics, online algorithms, live alerts
- **Performance**: Caching, async batch processing, optimized computation

### Data Layer
- **PostgreSQL**: Metadata, users, projects, configurations
- **Redis**: Caching, real-time pub/sub, session storage
- **MinIO/S3**: Report snapshots, model artifacts
- **Prometheus**: Metrics collection for observability

## Data Flow

1. Data ingested via REST API or streaming connectors
2. Core engine processes metrics using configured detectors
3. Results stored in PostgreSQL, cached in Redis
4. WebSocket pushes real-time updates to connected dashboards
5. Alert engine evaluates rules and triggers notifications
6. Reports generated on-demand or on schedule

## Extension Points

- Custom drift detectors via plugin registry
- Custom LLM evaluators
- Custom alert channels
- Custom dashboard widgets
