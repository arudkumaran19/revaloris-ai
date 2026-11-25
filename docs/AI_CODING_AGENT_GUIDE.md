# AI Coding Agent Guide

## Purpose
This repository is developed by three founders using human coding and AI coding agents. This guide gives agents enough context to make bounded, testable changes without inventing architecture.

## Before Any Task
1. Read root `AGENTS.md`.
2. Explicitly read the closest nested `AGENTS.md` (`backend/AGENTS.md`, `backend/app/ai/AGENTS.md`, `frontend/AGENTS.md`, `knowledge/AGENTS.md`, `contracts/AGENTS.md`).
3. Read `docs/PRODUCT_BRIEF.md` (and relevant requirements in `docs/PRD.md`).
4. Read the relevant canonical technical contracts via `docs/AGENT_REFERENCE_INDEX.md`: `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_CONTRACTS.md`, `MATCHING_SPEC.md`, `AI_ARCHITECTURE.md`, `AI_SAFETY.md`, or `SECURITY_THREAT_MODEL.md`. (Do **not** use archived `docs/REVALORIS_MASTER_REFERENCE.md` as normative.)
5. Inspect existing implementation, JSON contracts (`contracts/*.json`), and tests.
6. Confirm ownership in `docs/TEAM-OWNERSHIP.md` before editing.

## Task Execution Protocol
1. Restate the goal and acceptance criteria briefly.
2. List files likely to change.
3. Identify dependencies and contract impacts.
4. Implement the smallest complete vertical slice.
5. Add/update tests.
6. Run the narrowest relevant checks, then broader checks if practical.
7. Update docs and examples.
8. Report changed files, checks run, results, and unresolved risks.

## Do Not
- Rewrite large files or restructure modules without need.
- Change dependency versions without recording the decision in `docs/DECISIONS.md`.
- Rename API fields, enum values, DB columns, or route paths without coordinated contract changes.
- Create a second matching algorithm in an AI prompt or agent (`docs/MATCHING_SPEC.md`).
- Allow AI to assert chemical composition, material safety, legal compliance, or laboratory certification.
- Invent source references (`knowledge/sources.json`) or claim unsupported environmental benefits.
- Make frontend-only security checks.
- Add payment, logistics, blockchain, microservices, or vector database scope to the MVP.
- Add real private business or laboratory data to fixtures.
- Silently change existing behavior outside the task.

## Parallel Work Protocol
- **Founder 1:** AI subsystem (`backend/app/ai/`), knowledge base (`knowledge/`), and `contracts/ai-*.schema.json`.
- **Founder 2:** Backend (`backend/app/` except `ai/`), server-side `security/`, database, Alembic migrations, and canonical API/DB contracts.
- **Founder 3:** Frontend (`frontend/`), integration, CI, deployment, and security tests (`backend/tests/security/`).
- Work on separate feature branches (`docs/CONTRIBUTING.md`).
- Shared contract changes require written agreement and a coordinated PR.
- Prefer mock responses matching `docs/API_CONTRACTS.md` and `contracts/*.json` while backend endpoints are in progress.
- Merge small PRs daily.

## Required Response Format After a Coding Task
- Summary
- Files changed
- API/schema impact
- Tests and commands run
- Test results
- Security/data considerations
- Remaining work

## Definition of Done
A change is complete only when acceptance criteria pass, relevant tests pass, contracts remain consistent, security boundaries are respected, and documentation is updated.
