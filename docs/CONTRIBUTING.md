# Contributing and Parallel Workflow

1. Create a feature branch from `main`:
   - `feat/ai-...` (Founder 1)
   - `feat/api-...` (Founder 2)
   - `feat/ui-...` (Founder 3)
   - `fix/...`, `test/...`, `docs/...`, `chore/...`
2. Read `AGENTS.md`, the closest nested `AGENTS.md`, and relevant contracts listed in `docs/AGENT_REFERENCE_INDEX.md`.
3. Keep changes within your ownership area (`docs/TEAM-OWNERSHIP.md`) unless coordinated via PR:
   - Founder 2 publishes and owns canonical DB/OpenAPI contracts (`docs/DATABASE_SCHEMA.md`, `docs/API_CONTRACTS.md`).
   - Founder 1 publishes and owns AI schemas (`contracts/ai-*.schema.json`, `docs/AI_ARCHITECTURE.md`).
   - Founder 3 builds UI screens against mocked responses matching agreed contracts until backend endpoints land, then integrates over `/api/v1`.
4. Add/update tests for every feature or document why not.
5. Run lint, typecheck, tests, and build before opening a PR (`backend`: `uv run ruff check .`, `uv run ruff format --check .`, `uv run mypy app`, `uv run pytest`; `frontend`: `npm run lint`, `npm run typecheck`, `npm run build`).
6. Update contracts and docs when behavior changes.
7. Open a small PR (merge working code daily) with summary, test evidence, and API/UI examples.
8. Obtain at least one other founder's review (`docs/CODE_REVIEW_CHECKLIST.md`) and merge only after CI passes (no direct pushes to `main`).

Commit convention:
`feat(scope): ...`, `fix(scope): ...`, `test(scope): ...`, `docs(scope): ...`, `chore(scope): ...`.

Do not commit `.env`, secrets, private evidence, uploaded reports, or real customer data.
