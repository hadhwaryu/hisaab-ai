# Hisab AI

**Good times. Fair splits. No awkward reminders.**

Admin-first social expense management for Telegram. Record a bill for any friend, rotate who fronts the next bill, track repayments and celebrate group spending insights. Friends can join later without losing history.

> Design-stage project: this kit contains specifications, not a working application. All public examples are synthetic.

## Experience
```mermaid
flowchart LR
 A[Create group] --> B[Add friends without accounts]
 B --> C[Choose payer]
 C --> D[Record bill]
 D --> E[Confirm split]
 E --> F[Notify group]
 F --> G[Track repayments]
 G --> H[Reports and next outing]
```

## Architecture
```mermaid
flowchart TD
 T[Telegram bot] --> API[FastAPI modular monolith]
 M[React Mini App] --> API
 API --> E[Expense and settlement engine]
 API --> R[Rotation and analytics]
 API -. optional .-> AI[Small model adapter]
 E --> DB[(PostgreSQL)]
 R --> DB
 DB --> W[Durable job worker]
 W --> T
```

## Planned stack
Python, FastAPI, aiogram, SQLAlchemy, Alembic, PostgreSQL, React, TypeScript, Vite, Tailwind, Recharts, Docker Compose, pytest and Playwright. Optional Ollama and Whisper adapters. No Kafka, Redis, Kubernetes or Temporal required for MVP.

## Start building
Open this folder in Codex and submit `CODEX_START.md`. Read `AGENTS.md` first. Follow the ordered milestones in `docs/implementation.md`. Do not publish private configuration. Once implemented, document verified setup commands here; do not claim unimplemented commands work.

## Documentation
- [Product requirements](docs/product.md)
- [Architecture and flows](docs/architecture.md)
- [Data model and financial rules](docs/data.md)
- [API and bot contracts](docs/api.md)
- [UI specification](docs/ui.md)
- [Security and operations](docs/security.md)
- [Implementation and acceptance tests](docs/implementation.md)

## Status
Specification ready; code, deployment, Telegram credentials and live pilot remain pending. License selection pending owner approval.

## v3 group-first experience
- [Authoritative group-first rules and message lifecycle](docs/group-first.md)
- [Worked examples and pilot scenarios](docs/examples.md)
- [Interactive browser prototype](prototype/index.html) — open locally; synthetic data only.

```mermaid
flowchart LR
 A[Admin or activated friend] --> B[Confirm expense]
 B --> C[(Ledger)]
 C --> D[Group post with checkmarks]
 C --> E[Mini App]
 E --> F[Report or confirm payment]
 F --> C
 C --> G[Consolidated group reminders]
```

## V3 — single-package pilot
The included `private/` directory contains the actual ten-member roster, named worked examples and a personalized interactive prototype. Open `private/prototype/index.html` locally. The public-safe prototype and examples remain available for future publication. All demo amounts and payment statuses are invented. Never commit the private directory.

## Additional visual guides
- [End-to-end flow and UI examples](docs/visual-guide.md)
