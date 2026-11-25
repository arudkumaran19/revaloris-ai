# Testing Strategy

Canonical testing plan maintained by **Founder 3** with Founders 1 and 2.

## Backend Unit Tests (`backend/tests/unit/`)
- Attribute validation (`source_type` vs `verification_status`) and unit normalization (`docs/MATCHING_SPEC.md`).
- Hard eligibility gates (`INELIGIBLE` / `PROVISIONAL` / `ELIGIBLE`).
- Each matching dimension (`P, Q, V, L, E, S`) and weighted score (`0.30P + 0.25Q + 0.15V + 0.10L + 0.15E + 0.05S`).
- Functional-unit Circular Value Calculator (`C_a` and net savings).
- Business, listing, enquiry, sample, lab verification, and exchange state transitions (`docs/API_CONTRACTS.md`).
- Impact metric definitions (unverified AI matches excluded from verified totals).
- AI schema validation (`contracts/ai-extraction.schema.json`, `contracts/ai-application.schema.json`), grounded `source_ids` check, and prompt-injection/malformed-output handling.

## Backend Integration Tests (`backend/tests/integration/`)
- Business registration and admin verification (`PENDING_VERIFICATION` vs `ACTIVE`).
- Material passport create/update/publish and evidence upload/signed URL authorization.
- Buyer requirement creation and deterministic match generation.
- Enquiry -> sample -> lab assignment & result -> agreement -> completed exchange -> supported impact record.
- Analytics aggregation.

## Security Tests (`backend/tests/security/`, Founder 3)
- Cross-tenant access attempts (Supplier A vs B, Buyer A vs B).
- Role privilege escalation (non-admin calling `/admin/*`).
- Unassigned or unapproved lab access.
- `PENDING_VERIFICATION` / `SUSPENDED` business restrictions.
- Prompt injection attempting to reveal secrets or bypass read-only ADK tools.
- Malicious MIME / oversized uploads and rate-limit (`429`) checks.

## Frontend Tests (`frontend/`)
Target coverage once a frontend test runner (`Vitest` + React Testing Library, and optionally `Playwright` for E2E) is approved in `docs/DECISIONS.md` and added to `frontend/package.json`:
- Form validation and explicit units.
- Loading, empty, error, and `401`/`403` states.
- Role-specific navigation and distinct UX trust labels (`docs/UX_FLOWS.md`).
- `PROVISIONAL` match and `ESTIMATE` value presentation.
- Enquiry state transitions.

## E2E Happy Path
Supplier creates rice husk draft (or AI extraction confirmed by user) -> Admin approves business -> Supplier publishes -> Buyer (approved) creates biomass requirement -> match appears as `PROVISIONAL` pending lab tests -> Buyer enquires -> requests sample -> Admin/workflow assigns lab -> Lab acknowledges receipt & submits report -> attribute becomes `LAB_VERIFIED` -> parties record agreement -> exchange marked `COMPLETED` -> impact dashboard updates only from supported record.

## Release Gates
- Backend lint, format check, `mypy`, and `pytest` pass (`uv run ruff check .`, `uv run ruff format --check .`, `uv run mypy app`, `uv run pytest`).
- Frontend `npm run lint`, `npm run typecheck`, `npm run build` (and `npm test` once configured) pass.
- Critical cross-tenant security tests pass.
- No secrets or real lab/customer data in repository.
- Demo scenario runs cleanly (`docs/DEMO_SCRIPT.md`).
