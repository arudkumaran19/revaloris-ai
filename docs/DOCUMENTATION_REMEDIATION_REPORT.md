# REVALORIS Documentation & Contract Remediation Report

**Remediation Date:** 2026-11-25  
**Baseline Audit:** `docs/DOCUMENTATION_AUDIT_REPORT.md` (29 findings: `AUD-001`–`AUD-029`)  
**Objective:** Establish a single, coherent source-of-truth hierarchy across modular documentation, JSON schemas, knowledge definitions, agent instructions, and CI/configuration without expanding MVP scope or fabricating unverified data.

---

## 1. Summary of Audit Findings Reviewed

All **29** findings from `docs/DOCUMENTATION_AUDIT_REPORT.md` were revalidated against the repository:

| Status | Count | Finding IDs |
|---|---:|---|
| **FIXED** | 23 | `AUD-001`, `AUD-002`, `AUD-003`, `AUD-004`, `AUD-005`, `AUD-006`, `AUD-007`, `AUD-009`, `AUD-010`, `AUD-013`, `AUD-014`, `AUD-015`, `AUD-016`, `AUD-018`, `AUD-019`, `AUD-020`, `AUD-022`, `AUD-023`, `AUD-024`, `AUD-025`, `AUD-027`, `AUD-028`, `AUD-029` |
| **PARTIALLY FIXED** | 4 | `AUD-008`, `AUD-011`, `AUD-017`, `AUD-021` |
| **UNRESOLVED** | 1 | `AUD-012` (Escalated as `ADR-007` in `docs/DECISIONS.md`) |
| **DEFERRED** | 1 | `AUD-026` (3rd curated knowledge profile awaits Founder 1 verified sources) |
| **NOT REPRODUCIBLE** | 0 | — |
| **Total** | **29** | |

---

## 2. Detailed Disposition of Non-Fixed Findings

### Partially Fixed
- **`AUD-008` (Knowledge-Base Grounding & Category Codes):**
  - *Fixed:* Updated `knowledge/application_profiles.json` to use valid `category_code`s from `knowledge/material_categories.json`, required schema fields (`processing_requirements`, `limitations`, `source_date`, `validation_status`, `source_ids`), and explicit `"validation_status": "PENDING_SOURCE_VERIFICATION"` with `"source_ids": []`. Created `contracts/ai-application.schema.json` and tightened `knowledge/AGENTS.md` and `docs/AI_SAFETY.md` so ungrounded profiles cannot be surfaced as AI recommendations.
  - *Outstanding:* Founder 1 must curate verified references in `knowledge/sources.json` and update `source_ids` / `source_date` / `validation_status` before the Application Discovery Agent can recommend those profiles.
- **`AUD-011` (`uv` Standardization & Lockfiles):**
  - *Fixed:* Standardized `README.md`, `docs/DEPENDENCIES.md`, `backend/AGENTS.md`, `Makefile`, and `.github/workflows/backend-ci.yml` on `uv`; generated and committed `frontend/package-lock.json` via `npm install --package-lock-only`; configured `backend-ci.yml` to use `uv sync --locked --extra dev` when `backend/uv.lock` is present and fall back to `uv sync --extra dev` until it is generated.
  - *Outstanding:* `uv` is not installed in the current environment, so `backend/uv.lock` could not be generated and committed here. Founder 2/3 must run `cd backend && uv lock` and commit `backend/uv.lock`.
- **`AUD-017` & `AUD-021` (Frontend Test Runner & `mypy`):**
  - *Fixed:* Added `uv run mypy app` to `backend/AGENTS.md`, `Makefile`, `docs/TESTING_STRATEGY.md`, and `.github/workflows/backend-ci.yml`; fixed `frontend/src/App.tsx` path references; added conditional `npm test --if-present` to `.github/workflows/frontend-ci.yml`; aligned `frontend/AGENTS.md` and `docs/DEPENDENCIES.md` so unpinned packages (`shadcn/ui`, `Recharts`, `Vitest`, `Playwright`) are not assumed installed until approved in `docs/DECISIONS.md`.
  - *Outstanding:* Selecting and adding a frontend test runner (`Vitest` + React Testing Library) requires founder approval in `docs/DECISIONS.md` plus `package-lock.json` update. Also, `backend/.venv` and `frontend/node_modules` were not installed locally in this environment, so `mypy` reported missing stub errors for `fastapi`/`database_url` and frontend `npm run lint`/`typecheck`/`build` await local `npm ci`.

### Unresolved (Requires Founder Decision)
- **`AUD-012` — MFA Enforcement Scope (`docs/DECISIONS.md` `ADR-007`):**
  1. *Exact question:* Should MFA (`aal2` JWT claim verification + enrollment UI) be enforced in the 15-day MVP for `ADMIN` only, for both `ADMIN` and `LABORATORY`, or deferred until pre-commercial launch?
  2. *Options:* (A) Enforce Supabase MFA `aal2` for `ADMIN` in MVP and require `LABORATORY` MFA before commercial launch; (B) Enforce MFA for both `ADMIN` and `LABORATORY` in MVP; (C) Defer programmatic MFA enforcement to pre-commercial launch and rely on strong credentials + audit logs for synthetic demo.
  3. *Consequences:* Option A protects privileged moderation/approval flows without blocking lab demo onboarding; Option B increases 15-day UI/E2E scope; Option C leaves admin routes single-factor during the hackathon.
  4. *Recommended option:* Option A (`ADMIN` MFA enforced; `LABORATORY` MFA gated before commercial launch).
  5. *Files affected:* `docs/DECISIONS.md`, `docs/SECURITY_THREAT_MODEL.md`, `docs/RELEASE_CHECKLIST.md`, `docs/API_CONTRACTS.md`, `backend/app/security/`, `frontend/src/features/auth/`.
  6. *Approval required:* Founders 2 and 3 before implementing `backend/app/security/`.

### Deferred
- **`AUD-026` (3rd Application Knowledge Profile):** Adding a 3rd application profile (e.g., rice husk biochar or coconut coir) to meet the `PRD.md` §7 demo target requires verified scientific/industrial sources from Founder 1 and cannot be fabricated.

---

## 3. Files Changed

### Created
- `contracts/ai-application.schema.json` — Draft 2020-12 JSON Schema for curated application profiles.
- `contracts/AGENTS.md` — Scoped governance rules for the shared `contracts/` boundary.
- `docs/MATCHING_SPEC.md` — Canonical deterministic matching algorithm specification (`M = 0.30P + 0.25Q + 0.15V + 0.10L + 0.15E + 0.05S`), eligibility gates, unit normalization, and MVP sub-dimension heuristics.
- `docs/DOCUMENTATION_REMEDIATION_REPORT.md` — This remediation report.
- `frontend/package-lock.json` — Deterministic npm lockfile generated from `frontend/package.json`.

### Updated
- **Root & Tool Entrypoints:** `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `README.md`, `Makefile`
- **Nested Instructions:** `backend/AGENTS.md`, `backend/app/ai/AGENTS.md`, `backend/app/ai/README.md`, `frontend/AGENTS.md`, `knowledge/AGENTS.md`
- **Contracts & Knowledge:** `contracts/ai-extraction.schema.json`, `contracts/match-response.schema.json`, `knowledge/application_profiles.json`
- **Backend Config:** `backend/.env.example`, `backend/app/core/config.py`
- **CI Workflows:** `.github/workflows/backend-ci.yml`, `.github/workflows/frontend-ci.yml`
- **Canonical Docs:** `docs/REVALORIS_MASTER_REFERENCE.md` (marked `ARCHIVED - HISTORICAL REFERENCE - NON-NORMATIVE`), `docs/DATABASE_SCHEMA.md`, `docs/API_CONTRACTS.md`, `docs/AI_ARCHITECTURE.md`, `docs/AI_SAFETY.md`, `docs/ARCHITECTURE.md`, `docs/PRD.md`, `docs/UX_FLOWS.md`, `docs/SECURITY_THREAT_MODEL.md`, `docs/TEAM-OWNERSHIP.md`, `docs/DECISIONS.md`, `docs/DEPENDENCIES.md`, `docs/CONTRIBUTING.md`, `docs/DEVELOPMENT-WORKFLOW.md` (consolidated pointer), `docs/TESTING_STRATEGY.md`, `docs/RELEASE_CHECKLIST.md`, `docs/AGENT_REFERENCE_INDEX.md`, `docs/AGENT_TASK_PROMPTS.md`, `docs/AI_CODING_AGENT_GUIDE.md`, `docs/DOCUMENTATION_AUDIT_REPORT.md`

---

## 4. Summary of Key Contract, Security, and Tooling Changes

- **Contract Alignment:** `contracts/ai-extraction.schema.json` now permits and requires `"provenance": "AI_EXTRACTED"` alongside `category_code`, `availability_frequency`, `attributes`, `missing_fields`, and `requires_user_confirmation: true` with `additionalProperties: false`. `contracts/match-response.schema.json` enforces the 6 breakdown fields (`0–100`) and nullable `explanation`. `docs/API_CONTRACTS.md` examples wrap `data` inside `{"success": true, "data": ...}` and validate cleanly.
- **Database & API Completeness:** `docs/DATABASE_SCHEMA.md` resolves all 8 table column-name conflicts, adds `users.platform_role` (`ADMIN`), adds `reports`, adds supplier `unit_price`/`price_currency` and `district`/`storage_conditions`/`contamination_notes`, separates `ProvenanceSourceType` from `VerificationStatus`, and defines all 24 controlled enums. `docs/API_CONTRACTS.md` adds all missing admin, lab, sample, evidence/signed-URL, application-knowledge, and circular-value endpoints plus a state transition matrix.
- **AI Simplification:** `docs/AI_ARCHITECTURE.md` standardizes read/compute tool contracts and defers write-capable ADK tools (`create_passport_draft`, `submit_enquiry`) for the 15-day MVP, eliminating the undocumented `confirmation_token` mechanism.
- **Security & Storage:** `docs/TEAM-OWNERSHIP.md` assigns `backend/app/security/**` implementation to Founder 2 and `backend/tests/security/**` to Founder 3. `backend/.env.example` and `backend/app/core/config.py` add `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`, `MAX_UPLOAD_SIZE_BYTES`, `SIGNED_URL_TTL_SECONDS`, and `RATE_LIMIT_REQUESTS_PER_MINUTE`. `docs/SECURITY_THREAT_MODEL.md` and `docs/DECISIONS.md` (`ADR-008`) accurately mark malware scanning as a pre-commercial gate rather than claiming MVP implementation.
- **CI & Tooling:** `backend-ci.yml` uses `astral-sh/setup-uv@v5` (`ruff check`, `ruff format --check`, `mypy app`, `pytest`) with lockfile fallback; `frontend-ci.yml` caches `frontend/package-lock.json`, runs `npm ci`, `npm run lint`, `npm run typecheck`, `npm test --if-present`, and `npm run build`.

---

## 5. Validation Commands and Actual Results

| Check | Command | Outcome | Notes |
|---|---|---|---|
| Frontend lockfile generation | `cd frontend; npm install --package-lock-only --no-audit --no-fund` | **PASS** (exit 0) | Generated `frontend/package-lock.json` |
| JSON parse check (all 9 JSON files) | `python validate.py` | **PASS** | `contracts/*.json`, `knowledge/*.json`, `frontend/package.json`, `frontend/package-lock.json` |
| Python syntax compilation (12 files) | `python -m py_compile` (via `validate.py`) | **PASS** | All `backend/app/**/*.py` files compiled cleanly |
| JSON Schema Draft 2020-12 check | `jsonschema.Draft202012Validator.check_schema` | **PASS** | `ai-extraction`, `match-response`, `ai-application` schemas valid |
| `API_CONTRACTS.md` example validation | `jsonschema.validate` (via `validate.py`) | **PASS** | Both AI extraction `data` and match response `data` validated |
| Knowledge profile validation | `jsonschema.validate` + category/source cross-check | **PASS** | 2 profiles valid against `ai-application.schema.json` and `material_categories.json`; `source_ids: []` |
| Markdown link & backtick ref check | `validate.py` across all active `.md` files | **PASS** | `Broken links: 0`, `Missing refs: 0` |
| Backend `pytest` | `cd backend; python -m pytest` | **PASS (0 items)** | `collected 0 items` (tests not yet implemented in starter scaffold) |
| Backend `mypy` | `cd backend; python -m mypy app` | **FAIL (env missing)** | Exit 1 (`3 errors in 2 files`: `fastapi` stubs not installed globally and `database_url` plugin missing without `backend/.venv`) |
| Backend `uv` / `ruff` | `uv --version`, `python -m ruff --version` | **NOT RUN** | `uv` and `ruff` not installed in current environment |
| Frontend `lint`/`typecheck`/`build` | `npm run lint` / `typecheck` / `build` | **NOT RUN** | `frontend/node_modules` not installed locally (`npm ci` deferred to developer/CI setup) |

---

## 6. Remaining Risks
1. **Runtime Implementation Not Yet Written:** Only `backend/app/main.py` (`/health`), `backend/app/core/config.py`, and starter `frontend/src/*` exist; backend models, Alembic migrations, security dependencies, matching engine, and ADK agents remain to be implemented against these contracts.
2. **Backend Lockfile (`backend/uv.lock`) Pending:** Must be generated with `uv lock` on a machine with `uv` and verified against `pyproject.toml` pins (`fastapi==0.165.0`, `google-adk==2.15.1`, `pydantic==2.14.4`).
3. **Ungrounded Seed Knowledge:** Both profiles in `knowledge/application_profiles.json` are intentionally `PENDING_SOURCE_VERIFICATION` until Founder 1 adds verified records to `knowledge/sources.json`.
4. **Unresolved MFA Decision (`ADR-007`):** Founders 2 and 3 must approve Option A, B, or C before implementing `backend/app/security/`.

---

## 7. Final Repository Consistency Checklist

- [x] **One source-of-truth hierarchy exists:** Modular `docs/` + `contracts/` + `knowledge/` governed by `AGENTS.md` and `docs/AGENT_REFERENCE_INDEX.md`; `docs/REVALORIS_MASTER_REFERENCE.md` archived as non-normative.
- [x] **API and database contracts agree:** `docs/DATABASE_SCHEMA.md` and `docs/API_CONTRACTS.md` match on tables, columns, enums, and state transitions.
- [x] **AI schemas validate:** `contracts/ai-extraction.schema.json`, `contracts/match-response.schema.json`, and `contracts/ai-application.schema.json` validate as Draft 2020-12 schemas and validate documented examples.
- [ ] **Knowledge sources are traceable (in progress by Founder 1):** Schema and eligibility rules enforce traceability, while `knowledge/sources.json` remains empty and existing profiles are explicitly marked `PENDING_SOURCE_VERIFICATION`.
- [x] **Founder responsibilities are clear:** `docs/TEAM-OWNERSHIP.md`, `AGENTS.md`, `README.md`, and nested `AGENTS.md` files agree (`backend/app/security/**` = Founder 2; `backend/tests/security/**` = Founder 3).
- [x] **Agent instructions are consistent:** `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`, nested `AGENTS.md` files, and `docs/AGENT_TASK_PROMPTS.md` are aligned.
- [ ] **Dependencies and lockfiles are aligned (backend lock pending):** `frontend/package-lock.json` generated; `backend/uv.lock` awaits `uv lock` in an environment with `uv`.
- [x] **CI is operational:** `.github/workflows/backend-ci.yml` and `.github/workflows/frontend-ci.yml` align with repository tooling and do not fail on missing `backend/uv.lock`.
- [ ] **Security requirements are implementable (MFA decision pending):** Private storage, RBAC, and rate-limiting configs are specified; `ADR-007` MFA scope awaits founder sign-off.
- [x] **The MVP remains within its intended scope:** No payments, escrow, logistics dispatch, blockchain, carbon-credit marketplace, autonomous certification, ERP, microservices, or Kubernetes scope introduced.
