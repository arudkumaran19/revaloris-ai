# Ready-to-Use Prompts for Coding Agents

## General task prompt
Read `AGENTS.md`, the closest nested `AGENTS.md`, `docs/AI_CODING_AGENT_GUIDE.md`, and relevant canonical docs from `docs/AGENT_REFERENCE_INDEX.md` (not archived `docs/REVALORIS_MASTER_REFERENCE.md`). Inspect existing code before editing. Implement only this task: [TASK]. Acceptance criteria: [CRITERIA]. Do not change unrelated architecture or shared contracts (`contracts/AGENTS.md`). Add tests, run relevant checks, update docs, and report files changed, checks, and remaining risks.

## Founder 1 prompt
You are working in the REVALORIS AI subsystem. Read root `AGENTS.md`, `backend/app/ai/AGENTS.md`, `knowledge/AGENTS.md`, `contracts/AGENTS.md`, `docs/AI_ARCHITECTURE.md`, `docs/AI_SAFETY.md`, and `docs/SECURITY_THREAT_MODEL.md`. Implement [AI TASK]. Use typed read/compute ADK tools and Pydantic schemas matching `contracts/ai-extraction.schema.json` and `contracts/ai-application.schema.json`. Do not access DB sessions directly, invent `source_ids`, certify materials, implement matching logic, or add unapproved write tools. Add evaluation tests including prompt injection, ungrounded requests, and malformed outputs.

## Founder 2 prompt
You are working in the REVALORIS backend. Read root `AGENTS.md`, `backend/AGENTS.md`, `contracts/AGENTS.md`, `docs/API_CONTRACTS.md`, `docs/DATABASE_SCHEMA.md`, `docs/MATCHING_SPEC.md`, and `docs/SECURITY_THREAT_MODEL.md`. Implement [BACKEND TASK]. Keep route handlers thin, business logic in `services/`, server-side auth/RBAC/ownership checks in `security/` and `services/`, and migrations in Alembic (`backend/alembic/`). Add unit, integration, and cross-tenant/role-denied tests. Update OpenAPI, `contracts/`, and docs if contracts change.

## Founder 3 prompt
You are working in the REVALORIS frontend and integration layer. Read root `AGENTS.md`, `frontend/AGENTS.md`, `docs/API_CONTRACTS.md`, `docs/UX_FLOWS.md`, `docs/SECURITY_THREAT_MODEL.md`, and `docs/TESTING_STRATEGY.md`. Implement [FRONTEND / SECURITY-TEST TASK]. Use mock data only when it strictly matches `docs/API_CONTRACTS.md` and `contracts/*.json`. Handle loading, empty, error, and `401`/`403` states, and display distinct provenance/verification trust labels. Never expose server secrets or rely on frontend checks for authorization. Run `npm run lint`, `npm run typecheck`, and `npm run build` (and backend security tests if applicable).

## Code review prompt
Review this diff against root and nested `AGENTS.md`, `docs/PRODUCT_BRIEF.md`, `docs/API_CONTRACTS.md`, `docs/DATABASE_SCHEMA.md`, `docs/MATCHING_SPEC.md`, `docs/SECURITY_THREAT_MODEL.md`, and `docs/TEAM-OWNERSHIP.md`. Identify correctness, security, data integrity, test, and scope issues. Do not rewrite the code. Report findings by severity with file and line references, plus a concise approval recommendation.
