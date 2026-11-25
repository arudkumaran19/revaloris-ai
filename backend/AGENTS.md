# Backend Instructions

Read root `AGENTS.md` and `docs/API_CONTRACTS.md`, `docs/DATABASE_SCHEMA.md`, `docs/MATCHING_SPEC.md`, and `docs/SECURITY_THREAT_MODEL.md`.

- **Founder 2** owns `api/`, `core/`, `database/`, `models/`, `schemas/`, `services/`, `security/` (server-side authentication, RBAC, and organisation/resource ownership enforcement), and `backend/alembic/`.
- **Founder 1** owns `app/ai/`; coordinate via documented service/tool contracts (`docs/AI_ARCHITECTURE.md`).
- **Founder 3** owns `backend/tests/security/`; coordinate security test scenarios with Founder 2.
- Keep route handlers thin. Put business logic in `services/`.
- Validate request and response data with Pydantic.
- Enforce authentication, `users.platform_role`, organisation membership, role, and resource ownership server-side in `security/` and `services/`.
- Never trust IDs supplied by the browser without ownership checks.
- Use transactions for multi-step state changes and enforce valid state transitions (`docs/API_CONTRACTS.md`).
- Use `Decimal`/`Numeric` for money, scores, and measured quantities.
- Add tests for successful, invalid, cross-tenant, and role-denied cases.
- Do not let an AI agent directly write ORM records or import database sessions into `app/ai/`.
- Run `uv run ruff check .`, `uv run ruff format --check .`, `uv run mypy app`, and `uv run pytest`.
