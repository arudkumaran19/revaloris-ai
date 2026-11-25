# Shared Contracts Instructions

Read root `AGENTS.md`, `docs/API_CONTRACTS.md`, `docs/AI_ARCHITECTURE.md`, and `docs/TEAM-OWNERSHIP.md`.

- Files in `contracts/` are **shared interface boundaries** consumed by backend, AI, and frontend.
- **Founder 1** owns `contracts/ai-*.schema.json`.
- **Founder 2** owns `contracts/openapi.json` (planned OpenAPI export once routes are implemented) and `contracts/match-response.schema.json`.
- **Founder 3** consumes all contracts and validates frontend types and integration tests against them.
- Never rename fields, weaken validation rules, remove `additionalProperties: false`, or change enum values without coordinated team approval and matching updates in `docs/API_CONTRACTS.md` and `docs/DATABASE_SCHEMA.md`.
- Validate all JSON schemas and sample payloads before opening or merging a PR.
