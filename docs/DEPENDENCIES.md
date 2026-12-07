# Dependency and Runtime Policy

Canonical runtime, package-management, and lockfile policy. The initial version baseline lives in `backend/pyproject.toml` and `frontend/package.json`; treat those as pinned team baselines, not permission for agents to upgrade packages arbitrarily.

## Runtime
- **Python:** `3.12.x` (`.python-version`)
- **Node.js:** `22.12.0+` (`.nvmrc`)
- **PostgreSQL:** `17` (`docker-compose.yml`, `supabase/config.toml`)
- **Package Managers:** `uv` (backend) and `npm` (frontend)

## Locking & Reproducible Installs
- **Backend:** Use `uv lock` to generate and commit `backend/uv.lock`, then `uv sync --locked --extra dev` in clean environments and CI. (Until `backend/uv.lock` is generated and committed on a machine with `uv`, CI falls back to `uv sync --extra dev`.)
- **Frontend:** Use `npm install` to generate and commit `frontend/package-lock.json`, then `npm ci` in clean environments and CI. (If `frontend/package-lock.json` is not yet committed, CI should fail or fall back explicitly only per `.github/workflows/frontend-ci.yml`.)
- **Google ADK / GenAI:** Do **not** pin `google-genai` separately in `backend/pyproject.toml`; let `google-adk` resolve its compatible SDK dependency.
- Do not add dependencies (such as `shadcn/ui`, `Recharts`, `Leaflet`, `Vitest`, `Playwright`, or `slowapi`) to docs or code without updating `package.json` / `pyproject.toml`, regenerating lockfiles, and recording the reason in `docs/DECISIONS.md`.

## Security
- Review transitive dependency advisories before release.
- Never install packages suggested by an AI agent without verifying package identity, publisher, maintenance, and necessity.
- Avoid duplicate libraries solving the same problem.
