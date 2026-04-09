# Contributing to Evidently Extended

Thank you for your interest in contributing! This guide will help you get started.

## Getting Started

### Prerequisites

- Python 3.11+
- Node.js 20+
- Docker & Docker Compose
- Git

### Development Setup

```bash
# Clone the repository
git clone https://github.com/yourusername/evidently-extended.git
cd evidently-extended

# Start infrastructure services
docker compose up postgres redis -d

# Backend setup
cd backend
python -m venv .venv
source .venv/bin/activate  # or .venv\Scripts\activate on Windows
pip install -r requirements.txt
uvicorn main:app --reload

# Frontend setup (in another terminal)
cd frontend
npm install
npm run dev
```

## Project Structure

```
evidently-extended/
├── backend/           # FastAPI backend
│   ├── api/           # API routes and middleware
│   ├── core/          # Core monitoring engine
│   │   ├── drift/     # Drift detection algorithms
│   │   ├── llm/       # LLM monitoring modules
│   │   ├── realtime/  # Streaming & alerts engine
│   │   └── performance/ # Computation optimization
│   ├── models/        # Database models & schemas
│   └── services/      # Business logic services
├── frontend/          # Next.js frontend
│   └── src/
│       ├── app/       # Pages (App Router)
│       ├── components/ # React components
│       ├── hooks/     # Custom hooks
│       ├── lib/       # Utilities
│       └── types/     # TypeScript types
├── docs/              # Documentation
└── docker-compose.yml # Infrastructure
```

## How to Contribute

### Reporting Bugs

1. Check existing issues to avoid duplicates
2. Use the bug report template
3. Include reproduction steps, expected vs actual behavior

### Suggesting Features

1. Open a feature request issue
2. Describe the use case and proposed solution
3. Discuss with maintainers before implementing

### Submitting Code

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Write your code following the style guidelines below
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

## Code Style

### Python (Backend)
- Follow PEP 8
- Use type hints for all function signatures
- Write docstrings for public functions
- Use `async/await` for I/O operations

### TypeScript (Frontend)
- Use strict TypeScript (no `any`)
- Use functional components with hooks
- Follow the existing component patterns
- Use Tailwind CSS for styling

### Commit Messages

Use conventional commits:
```
feat: add new drift detection method
fix: resolve WebSocket reconnection issue
docs: update API documentation
test: add unit tests for CUSUM detector
refactor: simplify alert rule evaluation
```

## Testing

### Backend
```bash
cd backend
pytest tests/ -v
```

### Frontend
```bash
cd frontend
npm test
```

## Adding a Custom Metric

1. Create a new file in `backend/core/` under the appropriate module
2. Implement the metric class following existing patterns
3. Register it in the plugin registry
4. Add API endpoints if needed
5. Create frontend visualizations
6. Add tests and documentation

## Code of Conduct

- Be respectful and constructive
- Welcome newcomers
- Focus on the technical merits
- No harassment or discrimination

## License

By contributing, you agree that your contributions will be licensed under the Apache License 2.0.
