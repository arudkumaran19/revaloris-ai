# Team Ownership

## Founder 1: AI & Intelligence
Owns:
- `backend/app/ai/**`
- `knowledge/**`
- `contracts/ai-*.schema.json`
- AI unit and evaluation tests
- AI and domain docs: `docs/AI_ARCHITECTURE.md`, `docs/AI_SAFETY.md`, `docs/DOMAIN_GLOSSARY.md`

Deliverables:
- extraction schema and service
- material/application agents
- approved read/extract ADK tools
- application retrieval with traceable source IDs
- AI evaluation fixtures (including prompt-injection and malformed-output tests)

## Founder 2: Backend & Data
Owns:
- `backend/app/api/**`
- `backend/app/core/**`
- `backend/app/models/**`
- `backend/app/schemas/**`
- `backend/app/services/**`
- `backend/app/database/**`
- `backend/app/security/**` (server-side authentication, RBAC, and organisation/resource ownership enforcement)
- `backend/alembic/**` (planned Alembic migrations)
- `contracts/openapi.json` (planned OpenAPI export)
- `contracts/match-response.schema.json`
- Backend and data docs: `docs/ARCHITECTURE.md`, `docs/DATABASE_SCHEMA.md`, `docs/API_CONTRACTS.md`, `docs/MATCHING_SPEC.md`

Deliverables:
- database schema and Alembic migrations
- API routes and Pydantic contracts
- server-side auth, RBAC, and organisation-level access controls
- deterministic matching engine and circular value calculator
- enquiries, samples, lab, moderation, and exchange state machine
- OpenAPI export

## Founder 3: Frontend, Security Testing & Integration
Owns:
- `frontend/**`
- `.github/workflows/**`
- root deployment/config files (`docker-compose.yml`, `Makefile`, `.pre-commit-config.yaml`)
- `backend/tests/security/**` (adversarial access-control and security verification tests; coordinates with Founder 2)
- `supabase/**` (coordinate DB/policy alignment with Founder 2)
- UX, security, testing, and governance docs: `docs/UX_FLOWS.md`, `docs/SECURITY_THREAT_MODEL.md`, `docs/TESTING_STRATEGY.md`, `docs/AGENT_REFERENCE_INDEX.md`, `docs/CONTRIBUTING.md`, `docs/RELEASE_CHECKLIST.md`

Deliverables:
- role-based application shell
- all role dashboards and workflows
- Supabase Auth integration
- API client and error handling
- access-control tests, CI pipelines, and deployment

## Shared Contracts & Documentation
- Shared product/planning docs (`docs/PRODUCT_BRIEF.md`, `docs/PRD.md`, `docs/DEVELOPMENT_PLAN.md`, `docs/DECISIONS.md`, `AGENTS.md`, `README.md`) require team agreement for scope or contract changes.
- No founder changes an endpoint, field name, enum, or response shape unilaterally.
- Open a short PR or record an entry in `docs/DECISIONS.md` first, and update affected docs in the same PR.
