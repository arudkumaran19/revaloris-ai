# REVALORIS Repository Instructions

## Mission
Build REVALORIS, an AI-assisted B2B circular materials marketplace for eligible agricultural and non-hazardous industrial by-products. The MVP is a 15-day, three-founder prototype that must demonstrate a complete supplier-to-buyer workflow with laboratory evidence.

## Source-of-Truth Hierarchy (Read Before Coding)
Follow the modular canonical documentation indexed in `docs/AGENT_REFERENCE_INDEX.md`. Do **not** treat `docs/REVALORIS_MASTER_REFERENCE.md` as normative (it is archived for historical context only).

Before coding, read:
1. `README.md`
2. `docs/PRODUCT_BRIEF.md` (and relevant sections of `docs/PRD.md`)
3. `docs/ARCHITECTURE.md`
4. `docs/DATABASE_SCHEMA.md`
5. `docs/API_CONTRACTS.md`
6. `docs/MATCHING_SPEC.md`
7. `docs/SECURITY_THREAT_MODEL.md`
8. `docs/TEAM-OWNERSHIP.md`
9. `docs/DEVELOPMENT_PLAN.md`

**Nested instructions:** Not all AI coding tools automatically load nested instruction files. Explicitly read the closest nested `AGENTS.md` (`backend/AGENTS.md`, `backend/app/ai/AGENTS.md`, `frontend/AGENTS.md`, `knowledge/AGENTS.md`, `contracts/AGENTS.md`), or `supabase/migrations/README.md` for `supabase/`, before editing files in that directory.

## Non-negotiable product rules
- Support extensible agricultural and industrial by-product categories (`knowledge/material_categories.json`).
- Initial demo data may cover rice husk, coconut husk/coir residue, pineapple peels, and sawdust.
- Exclude hazardous, medical, radioactive, controlled chemical, and otherwise restricted materials from the MVP.
- A supplier declaration is not a laboratory result.
- AI extraction creates a draft (`provenance = "AI_EXTRACTED"`, `verification_status = "UNVERIFIED"`), never a verified fact.
- AI recommendations must be grounded in curated knowledge records (`knowledge/application_profiles.json`) with `source_ids` resolving to `knowledge/sources.json`.
- Matching scores (`M = 0.30P + 0.25Q + 0.15V + 0.10L + 0.15E + 0.05S`) are deterministic Python calculations (`docs/MATCHING_SPEC.md`), never LLM-generated scores.
- Mandatory safety/specification gates run before weighted ranking.
- Unknown critical attributes result in `PROVISIONAL` status, not automatic approval.
- A match is not a completed transaction or verified environmental impact.
- Only documented completed exchanges contribute to verified exchange totals.
- Do not make unsupported carbon-reduction claims.

## Architecture rules
- Use a modular monolith: one FastAPI backend, one React frontend, one PostgreSQL database.
- FastAPI is the sole business-data API.
- Browser code may use Supabase Auth, but must not directly query private marketplace tables or receive `SUPABASE_SERVICE_ROLE_KEY`.
- Gemini/ADK tools call backend services through explicit, validated read/compute interfaces (`docs/AI_ARCHITECTURE.md`). Write-capable ADK tools are deferred for the MVP.
- No unrestricted SQL, shell, filesystem, or database tools for agents.
- Do not introduce microservices, Kafka, Kubernetes, blockchain, payments, escrow, or vector databases without an approved architecture decision in `docs/DECISIONS.md`.

## Ownership
Canonical ownership is defined in `docs/TEAM-OWNERSHIP.md`:
- **Founder 1** owns `backend/app/ai/`, `knowledge/`, and `contracts/ai-*.schema.json`.
- **Founder 2** owns `backend/app/api/`, `core/`, `models/`, `schemas/`, `services/`, `database/`, `security/` (server-side authentication, RBAC, and ownership checks), `backend/alembic/` (planned migrations), `contracts/openapi.json` (planned OpenAPI export), and `contracts/match-response.schema.json`.
- **Founder 3** owns `frontend/`, `.github/workflows/`, root deployment/config files, `backend/tests/security/`, and `supabase/` alignment. Frontend route guards are UX conveniences, never security controls.
- Documentation in `docs/` is owned by domain (`docs/TEAM-OWNERSHIP.md`); shared contracts may only change through a coordinated PR.

## Engineering rules
- Python 3.12 (`uv`); strict TypeScript (`npm`).
- Use Pydantic at API and AI boundaries.
- Use SQLAlchemy and Alembic for database schema changes.
- Store financial, score, and measured numeric values with `Decimal`/`Numeric` types, not binary floating point.
- Store timestamps in UTC (`TIMESTAMPTZ`).
- Use UUID identifiers.
- Use explicit units and controlled status enums (`docs/DATABASE_SCHEMA.md`).
- Keep functions small and business rules testable.
- Do not silently swallow exceptions.
- Do not log credentials, access tokens, private reports, or unnecessary personal data.
- Never commit `.env`, secrets, private keys, real customer data, or real laboratory documents.
- Do not add dependencies or change pinned versions without recording the reason in `docs/DECISIONS.md`.

## Required workflow
1. Inspect existing code and relevant canonical docs before editing.
2. State assumptions if a contract is missing; do not invent a new contract silently.
3. Make the smallest coherent change.
4. Add or update tests.
5. Run relevant lint, typecheck, tests, and build commands.
6. Update docs when API, schema, status, or behavior changes.
7. Summarize files changed, commands run, results, and remaining risks.

## Definition of done
- Acceptance criteria are met.
- API and database contracts remain consistent.
- Authorization is enforced server-side.
- Tests cover normal, invalid, and unauthorized cases.
- No unverified AI output is promoted to verified data.
- Relevant checks pass.
- Documentation is updated.
