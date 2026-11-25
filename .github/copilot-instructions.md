# GitHub Copilot Instructions

1. Follow root `AGENTS.md`, `docs/AI_CODING_AGENT_GUIDE.md`, and `docs/AGENT_REFERENCE_INDEX.md`.
2. Explicitly read the closest nested `AGENTS.md` (`backend/AGENTS.md`, `backend/app/ai/AGENTS.md`, `frontend/AGENTS.md`, `knowledge/AGENTS.md`, `contracts/AGENTS.md`) before editing files in that directory.
3. Treat `docs/PRODUCT_BRIEF.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE_SCHEMA.md`, `docs/API_CONTRACTS.md`, `docs/MATCHING_SPEC.md`, `docs/AI_ARCHITECTURE.md`, `docs/AI_SAFETY.md`, `docs/SECURITY_THREAT_MODEL.md`, and `docs/TEAM-OWNERSHIP.md` as the canonical project contracts (not archived `docs/REVALORIS_MASTER_REFERENCE.md`).
4. Do not change API fields, database schema, dependency versions, status enums, or architecture without coordinated approval.
5. AI output is draft data; never infer safety/certification from model knowledge; matching and financial calculations are deterministic backend logic.
6. Run the relevant lint, typecheck, tests, and build before considering a task complete.
