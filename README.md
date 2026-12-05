# REVALORIS Team Starter

A contract-first starter scaffold for a 3-founder, 15-day MVP.

## Ownership
Canonical ownership is defined in `docs/TEAM-OWNERSHIP.md`:
- **Founder 1:** `backend/app/ai/`, `knowledge/`, `contracts/ai-*.schema.json`, and AI tests.
- **Founder 2:** `backend/app/api/`, `core/`, `models/`, `schemas/`, `services/`, `database/`, `security/`, `backend/alembic/` (planned), `contracts/openapi.json` (planned export), and `contracts/match-response.schema.json`.
- **Founder 3:** `frontend/`, `.github/workflows/`, root config/deployment files, `backend/tests/security/`, and `supabase/` alignment.
- **Shared contracts:** `contracts/`. Change only through a coordinated team agreement.

## Prerequisites
- Python 3.12 (`uv` recommended for reproducible installs)
- Node.js 22.12+ (Vite 8 requirement) and npm 10+
- Docker Desktop / Docker Engine (for local PostgreSQL 17)
- Git

## First boot
1. Copy `.env.example` to `.env` and set a unique local-only `POSTGRES_PASSWORD`.
2. Copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL` to use the same local-only password.
3. Copy `frontend/.env.example` to `frontend/.env`; add hosted development Supabase values as needed.
4. Start local PostgreSQL 17: `docker compose up -d db` (host port `5433`, bound to localhost; `supabase/config.toml` on port `54322` is reserved for optional local Supabase CLI testing).
5. Backend (`uv`):
   ```bash
   cd backend
   uv sync --extra dev
   uv run uvicorn app.main:app --reload --port 8000
   ```
   *(If `uv` is not installed locally, use `python -m venv .venv`, install `pip install -e ".[dev]"`, and run `uvicorn app.main:app --reload --port 8000`.)*
6. Frontend:
   ```bash
   cd frontend
   npm install   # or `npm ci` once frontend/package-lock.json is committed
   npm run dev
   ```
7. Health check: `http://localhost:8000/health`
8. API docs: `http://localhost:8000/docs`
9. Frontend: `http://localhost:5173`

## Important integration rules
- Backend is the only business-data API. The browser uses Supabase Auth, but must not query private business tables directly.
- Never put `SUPABASE_SERVICE_ROLE_KEY` or `GOOGLE_API_KEY` in `VITE_*` frontend variables.
- Founder 2 owns OpenAPI, DB migrations (`backend/alembic/`), and server-side security (`backend/app/security/`).
- Founder 1 owns AI output JSON schemas and ADK read/compute tool contracts.
- Founder 3 consumes API types and implements UI, auth integration, CI, and security tests.
- All AI output is a draft until validated and confirmed by a user.
- Matching scores are computed deterministically by Python (`docs/MATCHING_SPEC.md`), not by Gemini.
- Do not use real laboratory reports or personal/business confidential data in demo fixtures.

## Before merging
Run backend lint/typecheck/tests (`uv run ruff check .`, `uv run ruff format --check .`, `uv run mypy app`, `uv run pytest`) and frontend lint/typecheck/build (`npm run lint`, `npm run typecheck`, `npm run build`). Backend tests require `TEST_DATABASE_URL`, `TEST_DATABASE_NAME`, and `TEST_DATABASE_MODE`. Local tests use a dedicated PostgreSQL database on `127.0.0.1:5434` with mode `local`; GitHub Actions runner-hosted tests use the service mapped to `127.0.0.1:5432` with mode `github-runner`. Both variables must name the same `_test` database. The harness rejects the Compose database port and never falls back to `.env` or redirects a supplied test URL. Commit lockfiles (`backend/uv.lock`, `frontend/package-lock.json`). Do not commit `.env`, credentials, uploaded reports, or real customer data.

## AI coding-agent references
Start with:
- `AGENTS.md`: repository-wide instructions.
- `backend/AGENTS.md`, `backend/app/ai/AGENTS.md`, `frontend/AGENTS.md`, `knowledge/AGENTS.md`, `contracts/AGENTS.md`: scoped instructions.
- `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`: tool-specific entrypoints.
- `docs/AGENT_REFERENCE_INDEX.md`: full index of canonical documents.
- `docs/AI_CODING_AGENT_GUIDE.md` and `docs/AGENT_TASK_PROMPTS.md`: safe workflow and prompts.
- `docs/PRODUCT_BRIEF.md`, `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE_SCHEMA.md`, `docs/API_CONTRACTS.md`, `docs/MATCHING_SPEC.md`, `docs/AI_ARCHITECTURE.md`, `docs/AI_SAFETY.md`, `docs/SECURITY_THREAT_MODEL.md`, `docs/TEAM-OWNERSHIP.md`, `docs/DEVELOPMENT_PLAN.md`: canonical project specifications.

## Reproducible installs
After dependency resolution:
- `backend/uv.lock` via `uv lock`
- `frontend/package-lock.json` via `npm install`

Then use `uv sync --locked --extra dev` and `npm ci` for clean installs (`docs/DEPENDENCIES.md`). Do not let coding agents change versions without an approved decision in `docs/DECISIONS.md`.
