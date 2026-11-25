# REVALORIS Documentation and AI-Agent Instruction Audit Report

**Audit Date:** 2026-11-25  
**Scope:** All 35 Markdown (`.md`) files in the repository, cross-checked against JSON contracts (`contracts/*.json`), knowledge files (`knowledge/*.json`), repository configuration (`backend/pyproject.toml`, `frontend/package.json`, `.github/workflows/*.yml`, `docker-compose.yml`, `supabase/config.toml`, `.env.example`, `Makefile`), and existing scaffold code (`backend/app/main.py`, `backend/app/core/config.py`, `frontend/src/*`).  
**Mode:** Audit only (no existing documentation, schemas, configs, or source files modified).

---

## 1. Executive Summary

### Overall Documentation Health: **FAIR / AT RISK FOR PARALLEL AGENT EXECUTION**

The REVALORIS documentation shows strong product vision, well-defined domain principles (material safety boundaries, provenance separation, deterministic matching, and anti-greenwashing rules), and alignment on the core technology stack and matching weights (`M = 0.30P + 0.25Q + 0.15V + 0.10L + 0.15E + 0.05S`).

However, the documentation set is split across **two uncoordinated layers**: a concise, modular contract suite (`AGENTS.md` + individual `docs/*.md` files) and a monolithic merged document (`docs/REVALORIS_MASTER_REFERENCE.md`) that declares itself the *"single source of truth"* while contradicting the modular `docs/API_CONTRACTS.md`, `docs/DATABASE_SCHEMA.md`, `docs/AI_ARCHITECTURE.md`, `docs/TEAM-OWNERSHIP.md`, `contracts/*.json`, and `knowledge/*.json`. Furthermore, several essential MVP contracts (admin moderation endpoints, private storage signed-URL endpoints, circular value endpoint, database enums, and sub-dimension scoring formulas) are incomplete or missing.

### Findings by Severity

| Severity | Count | Summary |
|---|---:|---|
| **CRITICAL** | 5 | Competing sources of truth; broken AI extraction JSON contract (`additionalProperties: false`); DB column/table drift & missing price field; conflicting `security/` and `docs/` ownership; missing platform `ADMIN` role model and admin endpoints |
| **HIGH** | 9 | Material/match payload mismatches; verification vs provenance enum mismatch; ungrounded/mismatched knowledge base; AI tool contract drift; broken entrypoint file paths; `pip` vs `uv` and missing CI lockfile; MFA enforcement gap; supplier/buyer verification flow contradictions; missing core endpoints & storage/rate-limit config |
| **MEDIUM** | 9 | Undefined matching sub-dimension formulas & missing coordinates; circular value yield formula discrepancy; undocumented frontend packages & missing test runner; conflicting 15-day schedules; undefined DB enums & enquiry state machine; missing `businesses`/`material_passports` columns; omitted `mypy` & frontend tests; local Docker vs Supabase DB ambiguity; uneven agent prompt cross-references |
| **LOW** | 4 | Inconsistent doc filenames (`TEAM-OWNERSHIP.md`, `DEVELOPMENT-WORKFLOW.md`) and `PRD.md` overlap; minor env placeholder & casing mismatches; demo target count vs 2 seeded profiles; outdated 51-file scaffold note & uncreated file paths |
| **INFO** | 2 | Heavy rule duplication across 9 instruction files; missing governance README in `contracts/` |
| **Total** | **29** | |

### Most Important Risks

1. **Contract Breakage Between Founders & Agents:** Depending on whether an agent reads `docs/REVALORIS_MASTER_REFERENCE.md` or `docs/API_CONTRACTS.md` + `contracts/ai-extraction.schema.json`, it will generate incompatible field names (`category` vs `category_code`, `frequency` vs `availability_frequency`, `source_type` vs `provenance`, `value` vs `numeric_value`), and **both** documented AI extraction payloads fail `contracts/ai-extraction.schema.json` because `"additionalProperties": false` rejects `provenance` and `source_type`.
2. **Database & API Ambiguity:** Seven tables in `docs/DATABASE_SCHEMA.md` use different column names than `docs/REVALORIS_MASTER_REFERENCE.md` §5.2; `reports` exists in the Master Reference and `API_CONTRACTS.md` (`POST /reports`) but is absent from `DATABASE_SCHEMA.md`; and `material_passports` lacks a unit price field required by the 15% Economics (`E`) matching dimension.
3. **Authorization & Ownership Confusion:** `docs/TEAM-OWNERSHIP.md` assigns `backend/app/security/**` to Founder 3 (coordinate with Founder 2), while `AGENTS.md` and `REVALORIS_MASTER_REFERENCE.md` §12.2 assign server-side authorization implementation to Founder 2. Meanwhile, the database schema has no clear representation for platform-level `ADMIN` users, and `docs/API_CONTRACTS.md` omits all admin endpoints.
4. **CI & Setup Friction:** `frontend-ci.yml` executes `npm ci` against a nonexistent `frontend/package-lock.json`, `README.md` First Boot uses `pip` while `DEPENDENCIES.md` and `backend/AGENTS.md` require `uv`, and `AGENTS.md` links to a nonexistent `docs/TEAM_OWNERSHIP.md`.
5. **AI Grounding Policy Violation in Starter Data:** Every AI rule requires curated knowledge `source_ids`, yet `knowledge/sources.json` is `[]` and `knowledge/application_profiles.json` has `"source_ids": []` and lacks required schema fields (`processing_requirements`, `limitations`, `category_code`).

### Is the Documentation Safe to Use as AI Coding-Agent Context?

**Not as-is without P0 reconciliation.** Because `REVALORIS_MASTER_REFERENCE.md` claims single-source-of-truth authority while contradicting `API_CONTRACTS.md`, `DATABASE_SCHEMA.md`, `TEAM-OWNERSHIP.md`, and `contracts/*.json`, AI coding agents given different entrypoints (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, Copilot, or `REVALORIS_MASTER_REFERENCE.md`) will produce conflicting schemas, endpoints, and ownership boundaries. Fixing the 6 P0 items in Section 10 resolves the blocking ambiguity.

---

## 2. Repository Documentation Inventory

All **35 Markdown files** discovered in the repository:

| # | File Path | Purpose | Scope | Authority Status | Appears Current? |
|---|---|---|---|---|---|
| 1 | `README.md` | Project overview, first-boot setup, ownership summary, agent doc links | Repository-wide | Supporting | Partially (uses `pip` vs `uv`, omits `docs/` on 6 links) |
| 2 | `AGENTS.md` | Primary repository-wide AI coding-agent rules, ownership, engineering standards | Repository-wide | Authoritative (for agent rules) | Partially (broken link `docs/TEAM_OWNERSHIP.md`; omits `REVALORIS_MASTER_REFERENCE.md`) |
| 3 | `CLAUDE.md` | Claude Code entrypoint | Repository-wide (tool-specific) | Supporting | Yes (short pointer, misses `PRODUCT_BRIEF.md` & safety rule in `GEMINI.md`) |
| 4 | `GEMINI.md` | Gemini CLI entrypoint | Repository-wide (tool-specific) | Supporting | Yes (short pointer; includes domain safety rule absent in `CLAUDE.md`) |
| 5 | `.github/copilot-instructions.md` | GitHub Copilot repository instructions | Repository-wide (tool-specific) | Supporting | Partially (omits `docs/` prefix on 5 contract filenames) |
| 6 | `backend/AGENTS.md` | Backend coding rules, ownership, and `uv` check commands | `backend/` | Authoritative (for `backend/`) | Yes |
| 7 | `backend/app/ai/AGENTS.md` | AI subsystem rules, ADK constraints, safety & test rules | `backend/app/ai/` | Authoritative (for `backend/app/ai/`) | Yes |
| 8 | `backend/app/ai/README.md` | Short Founder 1 ownership & boundary note | `backend/app/ai/` | Redundant (overlaps `backend/app/ai/AGENTS.md`) | Yes |
| 9 | `frontend/AGENTS.md` | Frontend architecture, state, security display & build rules | `frontend/` | Authoritative (for `frontend/`) | Yes |
| 10 | `knowledge/AGENTS.md` | Knowledge-base curation, provenance & stability rules | `knowledge/` | Authoritative (for `knowledge/`) | Partially (requires fields & `source_ids` missing in `knowledge/*.json`) |
| 11 | `supabase/migrations/README.md` | Migration boundary: Alembic for app tables, Supabase only for policies/config | `supabase/` | Authoritative (for `supabase/`) | Yes |
| 12 | `docs/PRODUCT_BRIEF.md` | Concise MVP scope, roles, workflow, exclusions, product truth rules | Product | Authoritative (concise summary) | Yes |
| 13 | `docs/PRD.md` | Detailed PRD, FR-01..FR-11, US-01..US-10, NFRs, demo metrics | Product | Authoritative (detailed PRD) | Partially (overlaps `PRODUCT_BRIEF.md` & `REVALORIS_MASTER_REFERENCE.md`) |
| 14 | `docs/REVALORIS_MASTER_REFERENCE.md` | Consolidated 1,408-line blueprint merging PRD & Team Task Division | Repository-wide (claims SSOT) | **Conflicting / Competing SSOT** | Outdated in parts (drifts from `API_CONTRACTS.md`, `DATABASE_SCHEMA.md`, `contracts/*.json`, repo tree) |
| 15 | `docs/ARCHITECTURE.md` | Modular monolith boundaries, data flow, deployment targets | System architecture | Authoritative | Yes |
| 16 | `docs/DATABASE_SCHEMA.md` | Canonical table list, columns, types, constraints | Database | Authoritative (intended) | Partially (missing `reports`, `price`, `ADMIN` representation, enums) |
| 17 | `docs/API_CONTRACTS.md` | `/api/v1` route table, payload examples, status enums, HTTP codes | REST API | Authoritative (intended) | Partially (missing admin, storage, calculator, sample-receipt routes; conflicts with `contracts/ai-extraction.schema.json`) |
| 18 | `docs/AI_ARCHITECTURE.md` | Gemini/ADK agents, tool contracts, model config, evaluation matrix | AI subsystem | Authoritative | Partially (minor tool signature & extraction field drift vs `contracts/` and `MASTER_REFERENCE`) |
| 19 | `docs/AI_SAFETY.md` | Trust boundaries, grounding, confirmation, output validation, logging | AI safety | Authoritative | Yes |
| 20 | `docs/SECURITY_THREAT_MODEL.md` | Assets, threat matrix, required security tests, incident basics | Security | Authoritative | Partially (MFA & rate limiting unbacked in API/config) |
| 21 | `docs/DOMAIN_GLOSSARY.md` | Canonical domain definitions (provenance, eligibility, functional unit) | Domain terminology | Authoritative | Yes |
| 22 | `docs/DECISIONS.md` | Architecture Decision Log (`ADR-001`..`ADR-006`) and change process | Decisions | Authoritative | Yes (needs ADRs if `shadcn/ui`, `Recharts`, rate limiter, etc. are added) |
| 23 | `docs/UX_FLOWS.md` | Role journeys and UX trust labels | UX / Frontend | Authoritative | Partially (supplier draft timing & buyer verification differ from `PRD.md`) |
| 24 | `docs/TEAM-OWNERSHIP.md` | Founder 1/2/3 folder ownership, deliverables, shared contract rule | Team ownership | Authoritative (intended, mislinked in `AGENTS.md`) | Partially (`backend/app/security/**` conflicts with `AGENTS.md`) |
| 25 | `docs/DEVELOPMENT_PLAN.md` | 15-day per-founder schedule, daily rules, cut list | Execution plan | Authoritative (intended) | Partially (differs from `REVALORIS_MASTER_REFERENCE.md` §16.2) |
| 26 | `docs/DEVELOPMENT-WORKFLOW.md` | Branch naming, commit format, PR merge rules | Git & parallel workflow | Supporting | Yes (overlaps `CONTRIBUTING.md` & `MASTER_REFERENCE` §14) |
| 27 | `docs/CONTRIBUTING.md` | PR checklist, commit convention, secret hygiene | Contribution guide | Supporting | Yes (overlaps `DEVELOPMENT-WORKFLOW.md`) |
| 28 | `docs/DEPENDENCIES.md` | Python/Node/Postgres runtime versions, `uv`/`npm` lockfile & security policy | Dependencies | Authoritative | Partially (`uv.lock` / `package-lock.json` not committed yet; CI differs) |
| 29 | `docs/TESTING_STRATEGY.md` | Unit, integration, security, frontend, E2E test plan & release gates | Testing | Authoritative | Partially (frontend test runner not configured) |
| 30 | `docs/DEMO_SCRIPT.md` | 3-minute judging script and synthetic data rules | Demo | Supporting | Yes |
| 31 | `docs/RELEASE_CHECKLIST.md` | Pre-release verification checklist | Release / Ops | Supporting | Partially (references Admin MFA & committed lockfiles) |
| 32 | `docs/CODE_REVIEW_CHECKLIST.md` | PR review checklist | Code review | Supporting | Yes |
| 33 | `docs/AI_CODING_AGENT_GUIDE.md` | Agent task execution protocol, parallel work protocol, DoD | AI agent workflow | Supporting | Yes |
| 34 | `docs/AGENT_REFERENCE_INDEX.md` | Lookup table mapping tasks to docs | AI agent navigation | Supporting | Incomplete (omits `REVALORIS_MASTER_REFERENCE.md`, `PRD.md`, `TEAM-OWNERSHIP.md`, `DEVELOPMENT-WORKFLOW.md`, `CONTRIBUTING.md`, `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`) |
| 35 | `docs/AGENT_TASK_PROMPTS.md` | Copy-paste task & review prompts for F1/F2/F3 | AI agent prompts | Supporting | Incomplete (founder prompts omit `AGENTS.md` and `SECURITY_THREAT_MODEL.md`) |

---

## 3. Contradictions Matrix (Critical, High, and Key Medium Findings)

### AUD-001 — Competing "Single Source of Truth" Declarations
- **Severity:** CRITICAL | **Confidence:** High
- **Topic:** Documentation governance and canonical authority
- **File A:** `docs/REVALORIS_MASTER_REFERENCE.md` — `## 0. INSTRUCTIONS FOR THE AI AGENT`, line 10: *"This file is the **single source of truth** for the REVALORIS project. Read it fully before planning or writing code."*
- **File B:** `AGENTS.md` — `## Read before coding`, lines 6–15; `docs/AGENT_REFERENCE_INDEX.md`, lines 3–27; `.github/copilot-instructions.md`, line 5.
- **Conflicting statements:** `REVALORIS_MASTER_REFERENCE.md` claims sole SSOT authority, whereas `AGENTS.md`, `README.md`, `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`, and `docs/AGENT_REFERENCE_INDEX.md` do not reference `REVALORIS_MASTER_REFERENCE.md` at all and instead point to the modular `docs/` contracts (`PRODUCT_BRIEF.md`, `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_CONTRACTS.md`, `SECURITY_THREAT_MODEL.md`, `AI_ARCHITECTURE.md`).
- **Why it matters:** Both layers contain incompatible schemas, endpoints, field names, and ownership rules (see AUD-002 through AUD-009). An agent following `REVALORIS_MASTER_REFERENCE.md` will break contracts expected by an agent following `AGENTS.md`.
- **Recommended resolution:** Demote `docs/REVALORIS_MASTER_REFERENCE.md` to an archival/historical reference (or delete it after merging any unique details like the matching formulas into the modular docs) and designate the modular `docs/` + `contracts/` files as canonical.
- **Proposed canonical source:** `docs/AGENT_REFERENCE_INDEX.md` + individual contract docs (Section 9).

### AUD-002 — AI Extraction Payload & JSON Schema Incompatibility
- **Severity:** CRITICAL | **Confidence:** High
- **Topic:** `POST /api/v1/materials/ai/extract` response schema and `contracts/ai-extraction.schema.json`
- **File A:** `contracts/ai-extraction.schema.json` — lines 5–62 (`"additionalProperties": false`, properties: `material_name`, `category_code`, `source_process`, `quantity`, `unit`, `availability_frequency`, `attributes`, `missing_fields`, `requires_user_confirmation`).
- **File B:** `docs/API_CONTRACTS.md` — `## AI extraction response`, lines 67–80; `docs/AI_ARCHITECTURE.md` — `## Extraction output`, lines 33–34; `docs/REVALORIS_MASTER_REFERENCE.md` — `§6.3`, lines 536–549 & `§7.2 Tool 1`, lines 630–637.
- **Conflicting statements:**
  - `docs/API_CONTRACTS.md` returns `category_code`, `availability_frequency`, and **`"provenance": "AI_EXTRACTED"`** (omits `attributes`, omits standard `{"success": true, "data": {}}` envelope).
  - `docs/AI_ARCHITECTURE.md` requires `provenance` and `attributes`.
  - `docs/REVALORIS_MASTER_REFERENCE.md` §6.3 returns **`category`**, **`frequency`**, and **`"source_type": "AI_EXTRACTED"`** (and §7.2 Tool 1 omits `source_process`, `provenance`/`source_type`, `requires_user_confirmation`).
  - `contracts/ai-extraction.schema.json` sets `"additionalProperties": false` and defines **neither `provenance` nor `source_type`**, and requires `category_code` (not `category`).
- **Why it matters:** Every documented JSON example in `API_CONTRACTS.md` and `REVALORIS_MASTER_REFERENCE.md` fails validation against `contracts/ai-extraction.schema.json`.
- **Recommended resolution:** Align all docs on `contracts/ai-extraction.schema.json`: use `category_code`, `availability_frequency`, `attributes`, `missing_fields`, `requires_user_confirmation: true`, explicitly add `"provenance": {"const": "AI_EXTRACTED"}` to `contracts/ai-extraction.schema.json` if desired, and clarify whether `/materials/ai/extract` wraps responses in `{"success": true, "data": ...}`.
- **Proposed canonical source:** `contracts/ai-extraction.schema.json` (with `docs/API_CONTRACTS.md` referencing it verbatim).

### AUD-003 — Database Schema Column Drift, Missing `reports` Table, and Missing Price Field
- **Severity:** CRITICAL | **Confidence:** High
- **Topic:** Database entities, columns, and relationships
- **File A:** `docs/DATABASE_SCHEMA.md` — `## Core tables`, lines 13–66.
- **File B:** `docs/REVALORIS_MASTER_REFERENCE.md` — `§5.2 Table specification`, lines 430–450.
- **Conflicting statements:**
  1. Column renames across 8 tables:
     - `businesses`: `registration_number` (`DATABASE_SCHEMA.md` L17) vs `registration_no` (`MASTER_REFERENCE` L433)
     - `material_categories`: `code, label, is_active` (L23) vs `name, description, active` (L435)
     - `material_passports`: `available_quantity, quantity_unit, availability_frequency, listing_status, verification_status, description` (L26) vs `quantity, unit, availability, status` (L436)
     - `buyer_requirements`: `required_quantity, quantity_unit, budget_per_unit, currency, preferred_location` (L35) vs `quantity, unit, budget, location` (L439)
     - `lab_test_results`: includes `result_text, submitted_by` (L47) vs omitted (L443)
     - `enquiries`: `requested_quantity` (L53) vs `quantity` (L445)
     - `exchanges`: `confirmed_quantity, quantity_unit` (L59) vs `quantity, unit` (L447)
     - `impact_records`: `material_quantity, quantity_unit, baseline_disposal_route` (L62) vs `quantity, unit, baseline_route` (L448)
  2. `reports` table is defined in `REVALORIS_MASTER_REFERENCE.md` (L450) and has `POST /reports` in `API_CONTRACTS.md` (L44), but is **missing** from `DATABASE_SCHEMA.md`.
  3. Neither file defines a unit price/cost column on `material_passports` even though Economics (`E`, 15% of matching score in `MASTER_REFERENCE` §8.1–8.5) requires comparing supplier material acquisition cost $C_m$ against buyer budget/conventional cost.
- **Why it matters:** Founder 2 (models/migrations), Founder 1 (AI tools), and Founder 3 (frontend types) cannot build consistent queries or DTOs until column names and missing tables/fields are resolved.
- **Recommended resolution:** Adopt `docs/DATABASE_SCHEMA.md` column naming (`code`/`label`, `available_quantity`, `quantity_unit`, etc.), add `reports` and supplier pricing (`unit_price NUMERIC NULL`, `price_currency TEXT NULL` on `material_passports`), and update `REVALORIS_MASTER_REFERENCE.md` (or retire §5.2).
- **Proposed canonical source:** `docs/DATABASE_SCHEMA.md`.

### AUD-004 — Conflicting Founder Ownership of `backend/app/security/` and `docs/`
- **Severity:** CRITICAL | **Confidence:** High
- **Topic:** Founder ownership and security implementation responsibilities
- **File A:** `AGENTS.md` — `## Ownership`, lines 42–46; `docs/REVALORIS_MASTER_REFERENCE.md` — `§12.2`–`§12.3`, lines 952–980.
- **File B:** `docs/TEAM-OWNERSHIP.md` — `## Founder 3: Frontend, Security & Integration`, line 40; `docs/REVALORIS_MASTER_REFERENCE.md` — `§4`, line 385.
- **Conflicting statements:**
  - `AGENTS.md` L45 states: *"Backend authorization is implemented by Founder 2; Founder 3 tests it."* `REVALORIS_MASTER_REFERENCE.md` §12.2 L970 assigns `security/{dependencies,permissions}.py` and *"actual server-side authorization checks"* to Founder 2. Conversely, `docs/TEAM-OWNERSHIP.md` L40 lists `backend/app/security/** (coordinate with Founder 2)` under **Founder 3**.
  - `REVALORIS_MASTER_REFERENCE.md` §12 L956 & §12.3 L978 assign `docs/` ownership to **Founder 3**, whereas `REVALORIS_MASTER_REFERENCE.md` §4 L385 marks `docs/` `SHARED` and `AGENTS.md` L46/L68 requires coordinated PRs for shared contracts and doc updates by whichever founder changes behavior.
- **Why it matters:** Unclear ownership of `backend/app/security/**` creates a high risk that authorization checks are either duplicated, missed between Founders 2 and 3, or modified without backend alignment.
- **Recommended resolution:** Keep `backend/app/security/**` implementation with Founder 2 and `backend/tests/security/**` with Founder 3 (matching `AGENTS.md` L45 and the canonical prompt assignment). Clarify that `docs/` is shared with per-document owners (F1 owns AI docs, F2 owns API/DB docs, F3 owns UX/CI/security-test docs).
- **Proposed canonical source:** `docs/TEAM-OWNERSHIP.md` (after fixing line 40) + `AGENTS.md`.

### AUD-005 — Missing Platform `ADMIN` Data Model and Admin API Endpoints
- **Severity:** CRITICAL | **Confidence:** High
- **Topic:** User roles, database representation, and admin API routes
- **File A:** `docs/PRD.md` — `FR-01` lines 239–245, `US-07`/`US-08` lines 484–500; `docs/REVALORIS_MASTER_REFERENCE.md` — `§6.1` line 471 (`PATCH /admin/businesses/{id}/verify`).
- **File B:** `docs/DATABASE_SCHEMA.md` — `### users` & `### business_members`, lines 13–21; `docs/API_CONTRACTS.md` — `## Routes`, lines 16–45.
- **Conflicting statements:** `PRD.md` requires four roles (`SUPPLIER`, `BUYER`, `LABORATORY`, `ADMIN`) and admin capabilities (verify businesses, approve lab profiles, manage categories, review reports, suspend listings, inspect audit logs). However, `DATABASE_SCHEMA.md` places `role` only on `business_members` (no platform-role column on `users`), leaving no schema mechanism for a platform `ADMIN` who is not tied to a commercial business. Simultaneously, `API_CONTRACTS.md` contains **zero** admin endpoints—omitting even `PATCH /admin/businesses/{id}/verify` listed in `REVALORIS_MASTER_REFERENCE.md` §6.1.
- **Why it matters:** Server-side RBAC for Admin workflows cannot be implemented or tested consistently across `backend` and `frontend`.
- **Recommended resolution:** Define platform-level role representation (e.g., `platform_role` / `is_platform_admin` on `users` or an explicit `ADMIN` org/claim rule) in `DATABASE_SCHEMA.md` and specify all MVP admin endpoints in `API_CONTRACTS.md`.
- **Proposed canonical source:** `docs/DATABASE_SCHEMA.md` (role model) & `docs/API_CONTRACTS.md` (admin routes).

### AUD-006 — Material Create Request & Match Response Field Conflicts
- **Severity:** HIGH | **Confidence:** High
- **Topic:** `POST /api/v1/materials` and `GET/POST .../matches` payload shapes
- **File A:** `docs/API_CONTRACTS.md` — lines 46–65, 82–98; `contracts/match-response.schema.json` — lines 1–38.
- **File B:** `docs/REVALORIS_MASTER_REFERENCE.md` — `§6.2` lines 498–517, `§6.4` lines 551–569, `§8.6` lines 765–775.
- **Conflicting statements:**
  - `POST /api/v1/materials`: `API_CONTRACTS.md` uses `category_code`, `availability_frequency`, and `attributes[].numeric_value`; `MASTER_REFERENCE` §6.2 uses `category`, `frequency`, and `attributes[].value`.
  - Match response: `MASTER_REFERENCE` §6.4 includes `"explanation"`, which is absent from `API_CONTRACTS.md` (L83–97) and not listed in `contracts/match-response.schema.json` `required`.
  - Breakdown keys: `API_CONTRACTS.md` (L88–95), `MASTER_REFERENCE` §6.4 (L558–565), and `knowledge/compatibility_rules.json` (L2–9) use `process_compatibility`, `quality_compatibility`, `quantity_compatibility`, `logistics`, `economics`, `supply_consistency`; `MASTER_REFERENCE` §8.6 Python snippet (L766–773) uses `process`, `quality`, `quantity`, `logistics`, `economics`, `consistency`; and `contracts/match-response.schema.json` leaves `breakdown` as an unconstrained `"type": "object"`.
- **Why it matters:** Frontend TypeScript types and backend Pydantic schemas will diverge unless field names are frozen.
- **Recommended resolution:** Standardize on `API_CONTRACTS.md` + `knowledge/compatibility_rules.json` field names, tighten `contracts/match-response.schema.json` with explicit `breakdown` properties, and clarify whether `explanation` is optional/nullable on `GET /matches/{id}` vs `POST /matches/{id}/explain`.
- **Proposed canonical source:** `contracts/match-response.schema.json` & `docs/API_CONTRACTS.md`.

### AUD-007 — Verification Status vs Provenance `source_type` Enum Conflict
- **Severity:** HIGH | **Confidence:** High
- **Topic:** Controlled status and provenance enums
- **File A:** `docs/API_CONTRACTS.md` — `## Status enums`, lines 100–106.
- **File B:** `docs/REVALORIS_MASTER_REFERENCE.md` — `§5.3` line 455 & `§20.1` lines 1372–1385; `docs/DATABASE_SCHEMA.md` — line 29.
- **Conflicting statements:** `DATABASE_SCHEMA.md` L29 defines two separate columns on `material_attributes`: `source_type` and `verification_status`. `API_CONTRACTS.md` L103 only defines `Verification` (`SUPPLIER_DECLARED`, `EVIDENCE_ATTACHED`, `LAB_VERIFIED`, `TRANSACTION_VALIDATED`), omitting `AI_EXTRACTED` and `ADMIN_REVIEWED`. Conversely, `MASTER_REFERENCE` §20.1 L1377 only defines `source_type` (`SUPPLIER_DECLARED`, `AI_EXTRACTED`, `LAB_VERIFIED`, `ADMIN_REVIEWED`), omitting `EVIDENCE_ATTACHED` and `TRANSACTION_VALIDATED`. Additionally, `MASTER_REFERENCE` §20.1 leaves `Passport status` (`Listing`), `Availability frequency`, and `Units` *"to be finalised on Day 1"*, whereas `API_CONTRACTS.md` already defines `Listing` (`DRAFT`, `PUBLISHED`, `PAUSED`, `SUSPENDED`, `ARCHIVED`) and `Enquiry` enums.
- **Why it matters:** Mixing provenance (`AI_EXTRACTED`, `SUPPLIER_DECLARED`) with verification level (`EVIDENCE_ATTACHED`, `LAB_VERIFIED`) causes invalid enum values on attribute creation and UI badge rendering.
- **Recommended resolution:** Separate `source_type` (`SUPPLIER_DECLARED`, `AI_EXTRACTED`, `LAB_SUBMITTED`, `ADMIN_REVIEWED`) from `verification_status` (`UNVERIFIED`, `EVIDENCE_ATTACHED`, `LAB_VERIFIED`, `TRANSACTION_VALIDATED`)—or explicitly standardize both enums in `API_CONTRACTS.md` and `DATABASE_SCHEMA.md`.
- **Proposed canonical source:** `docs/API_CONTRACTS.md` (with `docs/DATABASE_SCHEMA.md` referencing the exact enums).

### AUD-008 — Knowledge Base Schema, Category Codes, and Grounding Contradiction
- **Severity:** HIGH | **Confidence:** High
- **Topic:** Curated knowledge base structure, category codes, and citation enforcement
- **File A:** `knowledge/AGENTS.md` — lines 7, 11; `docs/AI_SAFETY.md` — line 10; `docs/PRD.md` — `FR-06` lines 326–334; `docs/REVALORIS_MASTER_REFERENCE.md` — `§6.3` L540, `§7.2` L633/L642/L648, `§20.2` L1389.
- **File B:** `knowledge/material_categories.json` — lines 1–26; `knowledge/application_profiles.json` — lines 1–26; `knowledge/sources.json` — line 1 (`[]`).
- **Conflicting statements:**
  1. `REVALORIS_MASTER_REFERENCE.md` uses category codes `FRUIT_PROCESSING_BYPRODUCT` (L540), `RICE_PROCESSING_BYPRODUCT` (L633), and `RICE_HUSK` (L642) that do **not** exist in `knowledge/material_categories.json` (which defines `AGRICULTURAL_BYPRODUCT`, `FOOD_PROCESSING_BYPRODUCT`, `WOOD_PROCESSING_RESIDUE`, `TEXTILE_MANUFACTURING_RESIDUE`, `PAPER_MANUFACTURING_RESIDUE`, `NON_HAZARDOUS_INDUSTRIAL_RESIDUE`).
  2. `knowledge/AGENTS.md` L7 and `PRD.md` FR-06 require each application profile to include `required_properties`, `processing_requirements`, `limitations`, `source_date`, `validation_status`, and `source_ids`. Actual `knowledge/application_profiles.json` uses `material`, `application`, `requirements_to_assess`, `status`, and **`"source_ids": []`**—missing `category_code`, `processing_requirements`, `limitations`, and `source_date`.
  3. `AI_SAFETY.md` L10 and `REVALORIS_MASTER_REFERENCE.md` §7.3 L682 mandate that all application recommendations cite `source_id` (e.g., `KNOW-001`), yet `knowledge/sources.json` is empty (`[]`).
- **Why it matters:** Implementing `Application Discovery Agent` against `knowledge/*.json` as written either violates the mandatory grounding rule or returns zero cited applications.
- **Recommended resolution:** Populate `knowledge/sources.json` and `knowledge/application_profiles.json` with valid `source_ids`, `category_code` matching `material_categories.json`, `processing_requirements`, and `limitations`; remove unregistered category codes from `REVALORIS_MASTER_REFERENCE.md`.
- **Proposed canonical source:** `knowledge/material_categories.json` (codes) and `docs/DATABASE_SCHEMA.md` / `knowledge/AGENTS.md` (profile schema).

### AUD-009 — AI Tool Signatures and Write-Confirmation Mechanism Drift
- **Severity:** HIGH | **Confidence:** High
- **Topic:** Google ADK tool names, parameters, and write-confirmation flow
- **File A:** `docs/AI_ARCHITECTURE.md` — `## Tool contracts`, lines 11–22.
- **File B:** `docs/REVALORIS_MASTER_REFERENCE.md` — `§7.1–7.2`, lines 586–674.
- **Conflicting statements:**
  - `AI_ARCHITECTURE.md` names tools `get_authorised_material_passport(passport_id, actor_context)` and `get_authorised_requirement(requirement_id, actor_context)`, and `search_application_knowledge(category_code, material_attributes)`.
  - `REVALORIS_MASTER_REFERENCE.md` §7.2 names them `get_material_passport` and `get_buyer_requirements`, passes `{ "material_category": "RICE_HUSK" }` to `search_application_knowledge`, omits `actor_context` from the JSON examples, and shows a Mermaid diagram (§7.1) with only 5 generic tool boxes instead of the 10 tools in §7.2.
  - Both documents refer to `confirmation_token` / explicit confirmation for `create_passport_draft` and `submit_enquiry`, but neither specifies how confirmation tokens are issued or verified.
- **Why it matters:** Tool signature mismatches between Founder 1 (`app/ai/tools/`) and Founder 2 (`app/services/`) break integration, and an undefined confirmation mechanism risks unconfirmed AI writes.
- **Recommended resolution:** Standardize all 10 tool signatures in `docs/AI_ARCHITECTURE.md` (keeping `actor_context` injected by backend and explicit `category_code`), clarify if write tools are deferred out of MVP Day 1–15 scope (recommended for safety/simplicity: AI returns drafts via `POST /materials/ai/extract` and user submits via standard `POST /materials`), or specify the confirmation flow.
- **Proposed canonical source:** `docs/AI_ARCHITECTURE.md`.

### AUD-010 — Broken File Paths in Agent Entrypoints (`AGENTS.md`, `README.md`, Copilot)
- **Severity:** HIGH | **Confidence:** High
- **Topic:** AI coding-agent document discovery paths
- **File A:** `AGENTS.md` — line 13 (`docs/TEAM_OWNERSHIP.md`); `README.md` — line 62; `.github/copilot-instructions.md` — line 5.
- **File B:** Actual repository paths: `docs/TEAM-OWNERSHIP.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE_SCHEMA.md`, `docs/API_CONTRACTS.md`, `docs/AI_ARCHITECTURE.md`, `docs/AI_SAFETY.md`, `docs/SECURITY_THREAT_MODEL.md`.
- **Conflicting statements:** `AGENTS.md` L13 instructs agents to read `docs/TEAM_OWNERSHIP.md` (underscore), which does not exist (`docs/TEAM-OWNERSHIP.md` uses a hyphen). `README.md` L62 and `.github/copilot-instructions.md` L5 list `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_CONTRACTS.md`, etc. without the `docs/` prefix.
- **Why it matters:** Automated agents following `AGENTS.md` or `.github/copilot-instructions.md` encounter file-not-found errors when attempting to read mandatory pre-coding contracts.
- **Recommended resolution:** Rename `docs/TEAM-OWNERSHIP.md` to `docs/TEAM_OWNERSHIP.md` (and `docs/DEVELOPMENT-WORKFLOW.md` to `docs/DEVELOPMENT_WORKFLOW.md` for naming consistency) or update `AGENTS.md`, and add `docs/` prefixes to all doc references in `README.md` and `.github/copilot-instructions.md`.
- **Proposed canonical source:** `AGENTS.md` & `docs/AGENT_REFERENCE_INDEX.md`.

### AUD-011 — Package Manager (`pip` vs `uv`) and Missing Lockfile CI Failure
- **Severity:** HIGH | **Confidence:** High
- **Topic:** Local setup, dependency locking, and CI workflows
- **File A:** `README.md` — `## First boot`, lines 24–30; `.github/workflows/backend-ci.yml` — lines 19–25; `.github/workflows/frontend-ci.yml` — lines 20–21.
- **File B:** `README.md` — `## Reproducible installs`, lines 64–69; `docs/DEPENDENCIES.md` — lines 11–16; `backend/AGENTS.md` — line 16; `docs/RELEASE_CHECKLIST.md` — line 4; `docs/REVALORIS_MASTER_REFERENCE.md` — `§15.2`, lines 1177–1184.
- **Conflicting statements:**
  - `README.md` First Boot instructs `python -m venv .venv` and `pip install -e ".[dev]"`, and `backend-ci.yml` runs `pip install -e ".[dev]"` caching `pyproject.toml`. Meanwhile `README.md` L66, `DEPENDENCIES.md` L12, `backend/AGENTS.md` L16, and `REVALORIS_MASTER_REFERENCE.md` §15.2 mandate `uv` (`uv lock`, `uv sync`, `uv run ...`).
  - `frontend-ci.yml` L20–21 specifies `cache-dependency-path: frontend/package-lock.json` and `run: npm ci`, and `DEPENDENCIES.md` / `RELEASE_CHECKLIST.md` require committed `backend/uv.lock` and `frontend/package-lock.json`—yet **neither lockfile exists in the repository**.
  - `REVALORIS_MASTER_REFERENCE.md` §4 L369 lists `backend/requirements.txt`, which does not exist.
- **Why it matters:** `frontend-ci.yml` will fail immediately on any PR touching `frontend/`, and founders/agents will produce inconsistent environments using `pip` vs `uv`.
- **Recommended resolution:** Standardize backend setup and CI on `uv` (or explicitly document `pip` for local fallback and generate `uv.lock`), generate and commit `frontend/package-lock.json` and `backend/uv.lock`, and remove the `requirements.txt` reference.
- **Proposed canonical source:** `docs/DEPENDENCIES.md` + `README.md`.

### AUD-012 — MFA Requirement Inconsistency & Missing Enforcement Spec
- **Severity:** HIGH | **Confidence:** High
- **Topic:** Authentication and privileged account security
- **File A:** `docs/REVALORIS_MASTER_REFERENCE.md` — `§10.3`, line 862 (*"MFA for admin and laboratory users"*).
- **File B:** `docs/RELEASE_CHECKLIST.md` — line 9 (*"Admin MFA enabled"*); `docs/SECURITY_THREAT_MODEL.md` — line 15 (*"MFA for privileged users"*); `docs/API_CONTRACTS.md`, `docs/UX_FLOWS.md`, `docs/TESTING_STRATEGY.md` (no MFA specification).
- **Conflicting statements:** `REVALORIS_MASTER_REFERENCE.md` mandates MFA for both **admin and laboratory** users, while `RELEASE_CHECKLIST.md` specifies only **Admin** MFA, and no API, backend security, frontend UX, or test document defines MFA enrollment, Supabase `aal2` JWT claim verification, or test cases.
- **Why it matters:** Within a 15-day hackathon MVP, unaddressed MFA requirements either become dead documentation (security theater) or block Lab/Admin demo flows late in integration.
- **Recommended resolution:** Record an explicit MVP decision in `docs/DECISIONS.md` and `SECURITY_THREAT_MODEL.md`: either enforce Supabase MFA (`aal2` check in FastAPI dependencies) for `ADMIN` (and optionally `LABORATORY`), or explicitly classify MFA as a pre-commercial / post-hackathon release gate while documenting demo admin hardening.
- **Proposed canonical source:** `docs/SECURITY_THREAT_MODEL.md`.

### AUD-013 — Unverified Business Draft Creation & Buyer Verification Contradictions
- **Severity:** HIGH | **Confidence:** High
- **Topic:** Business onboarding and authorization gates
- **File A:** `docs/PRD.md` — `FR-02`, line 268 (*"Unverified businesses may create private drafts but cannot publish public commercial listings."*).
- **File B:** `docs/UX_FLOWS.md` — `## Supplier` (line 4) & `## Buyer` (line 7); `docs/API_CONTRACTS.md` — line 26; `docs/REVALORIS_MASTER_REFERENCE.md` — `§6.5` line 574 (`BUSINESS_NOT_VERIFIED`).
- **Conflicting statements:**
  - `PRD.md` FR-02 explicitly permits unverified businesses to create private drafts (`POST /materials`) and only blocks publishing (`POST /materials/{id}/publish`). `UX_FLOWS.md` L4 reverses the sequence (`pending verification -> admin approves -> create material draft`).
  - `UX_FLOWS.md` L7 shows Buyers publishing requirements immediately after creating a business (`create business -> publish requirement`) without admin approval, whereas `PRD.md` US-07 and `REVALORIS_MASTER_REFERENCE.md` §2.4 FR-02 / §6.5 imply business verification applies broadly (`BUSINESS_NOT_VERIFIED`).
- **Why it matters:** Founder 2 (`services/` guards) and Founder 3 (UI route flow & onboarding gating) will implement conflicting permissions for `PENDING_VERIFICATION` suppliers and buyers.
- **Recommended resolution:** Clarify in `PRD.md`, `API_CONTRACTS.md`, and `UX_FLOWS.md`: (1) pending suppliers CAN create/edit private `DRAFT` passports (consistent with FR-02), and (2) explicitly state whether buyers require `ACTIVE` business status before publishing requirements or submitting enquiries.
- **Proposed canonical source:** `docs/PRD.md` (business rule) & `docs/API_CONTRACTS.md` (endpoint enforcement rule).

### AUD-014 — Missing Core Endpoints, Private Storage Config, and Rate-Limiting Tooling
- **Severity:** HIGH | **Confidence:** High
- **Topic:** API completeness, Supabase Storage integration, and API abuse protection
- **File A:** `docs/PRD.md` (`FR-03`, `FR-06`, `FR-08`, `FR-09`, `FR-10`, `US-06`, `US-08`, `US-10`); `docs/SECURITY_THREAT_MODEL.md` (lines 23–24, 35); `docs/UX_FLOWS.md` (lines 4–13).
- **File B:** `docs/API_CONTRACTS.md` (lines 16–45); `backend/.env.example` (lines 1–19); `backend/app/core/config.py` (lines 4–18); `backend/pyproject.toml` (lines 10–21).
- **Conflicting statements:**
  - `API_CONTRACTS.md` omits endpoints required by `PRD.md` and `UX_FLOWS.md`: (a) Circular Value Calculator (`FR-10`, `US-10`), (b) private `material_evidence` upload & signed-URL download (`FR-03`, `SECURITY_THREAT_MODEL.md` L35), (c) application-knowledge search endpoint (`FR-06`, `US-09`), (d) lab profile registration/approval (`FR-08`), (e) sample receipt update (`FR-08`/`FR-09`), and (f) admin report review, listing suspension, and audit-log viewing (`US-08`, `UX_FLOWS.md` L13).
  - `ARCHITECTURE.md` and `RELEASE_CHECKLIST.md` require FastAPI to mediate private Supabase Storage and signed URLs, yet `backend/.env.example` and `backend/app/core/config.py` contain **no** `SUPABASE_SERVICE_ROLE_KEY`, storage bucket name, or upload size limit config.
  - `API_CONTRACTS.md` L108 specifies HTTP `429 rate limit` and `SECURITY_THREAT_MODEL.md` L24 requires rate limiting, yet `backend/pyproject.toml` and `REVALORIS_MASTER_REFERENCE.md` §13.1 include **no** rate-limiting package or middleware.
- **Why it matters:** Founders cannot complete end-to-end integration of evidence files, lab samples, value calculations, or admin moderation without defining these routes and server configs.
- **Recommended resolution:** Add the missing endpoints to `docs/API_CONTRACTS.md`, add private storage env vars (`SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`) to `backend/.env.example` / `config.py` / §13.4, and document the MVP rate-limiting approach (e.g., lightweight in-memory/ASGI middleware or approved dependency in `DECISIONS.md`).
- **Proposed canonical source:** `docs/API_CONTRACTS.md` & `docs/DEPENDENCIES.md`.

### AUD-015 — Undefined Matching Sub-Dimension Formulas & Missing Logistics/Price Inputs
- **Severity:** MEDIUM | **Confidence:** High
- **Topic:** Deterministic matching engine specification
- **File A:** `docs/REVALORIS_MASTER_REFERENCE.md` — `§8.1–8.5`, lines 708–761.
- **File B:** `docs/DATABASE_SCHEMA.md` — lines 25–36.
- **Summary:** Only $V$ (Quantity) and $C_a$ (Economics helper) have mathematical definitions in §8.4–8.5. Scoring rules for $P$ (Process, 30%), $Q$ (Quality, 25%), $L$ (Logistics, 10%), $E$ (Economics, 15%), and $S$ (Supply consistency, 5%) are undefined. Moreover, $L$ has no district-distance table or coordinates in `DATABASE_SCHEMA.md` (only text `location`/`district`), and $E$ lacks any supplier price field on `material_passports` or conventional input cost on `buyer_requirements`.
- **Recommended resolution:** Define deterministic scoring rules for $P, Q, L, E, S$ (e.g., Sri Lankan district proximity tiers for $L$) and add optional pricing columns in `DATABASE_SCHEMA.md`.
- **Proposed canonical source:** `docs/ARCHITECTURE.md` or a dedicated `docs/MATCHING_SPEC.md` (or section in `PRODUCT_BRIEF.md`/`DATABASE_SCHEMA.md`).

### AUD-016 — Circular Value Calculator Yield-Loss Formula Discrepancy
- **Severity:** MEDIUM | **Confidence:** High
- **Topic:** Economic calculation formula
- **File A:** `docs/PRD.md` — `FR-10`, lines 385–396; `docs/REVALORIS_MASTER_REFERENCE.md` — `§2.4 FR-10`, lines 214–217.
- **File B:** `docs/REVALORIS_MASTER_REFERENCE.md` — `§8.5`, lines 758–760; `§7.2 Tool 4`, lines 666–674.
- **Summary:** `FR-10` defines `Alternative total cost = acquisition + transportation + processing + testing + handling + storage + yield-loss adjustment`. `§8.5` instead defines $C_a = (C_m + C_t + C_p + C_q + C_h) / Y$ (dividing by usable yield ratio $Y$ and merging handling/storage). `§7.2 Tool 4` omits handling, storage, and yield entirely (noting it is a simplified example).
- **Recommended resolution:** Standardize on the functional-unit division formula $C_a = (C_m + C_t + C_p + C_q + C_h + C_s) / Y$ across `FR-10` and Tool 4 so all cost components and yield effects are unambiguous.
- **Proposed canonical source:** `docs/PRD.md` (`FR-10`) & `docs/API_CONTRACTS.md` (value calculator endpoint schema).

### AUD-017 — Undocumented Frontend Dependencies & Missing Test Runner
- **Severity:** MEDIUM | **Confidence:** High
- **Topic:** Frontend tech stack and testing tooling
- **File A:** `docs/REVALORIS_MASTER_REFERENCE.md` — `§3.2`, lines 290, 301–305 & `§4`, line 328 (`frontend/src/app/App.tsx`); `docs/TESTING_STRATEGY.md` — lines 28–35.
- **File B:** `frontend/package.json` — lines 1–37; `.github/workflows/frontend-ci.yml` — lines 21–24; actual path `frontend/src/App.tsx`.
- **Summary:** `REVALORIS_MASTER_REFERENCE.md` lists `shadcn/ui`, `Leaflet + OpenStreetMap`, `Recharts`, and `Playwright` in the technology stack, and `TESTING_STRATEGY.md` requires frontend unit/component tests. None of those packages or any test script (`vitest`, `@testing-library/react`, `playwright`) exist in `frontend/package.json`, and adding dependencies requires logging the decision in `docs/DECISIONS.md` (`AGENTS.md` L60). Also, `App.tsx` lives at `frontend/src/App.tsx`, not `frontend/src/app/App.tsx`.
- **Recommended resolution:** Either add and record `Recharts` / `shadcn/ui` / `Vitest` (and optionally `Playwright`) in `docs/DECISIONS.md` and `frontend/package.json`, or explicitly mark Leaflet/Playwright as cut/optional and add a frontend test script to `package.json` and `frontend-ci.yml`.
- **Proposed canonical source:** `frontend/package.json` & `docs/DEPENDENCIES.md` / `docs/DECISIONS.md`.

### AUD-018 — Conflicting 15-Day Execution Schedules
- **Severity:** MEDIUM | **Confidence:** High
- **Topic:** Founder daily deliverables and integration timeline
- **File A:** `docs/DEVELOPMENT_PLAN.md` — lines 9–26.
- **File B:** `docs/REVALORIS_MASTER_REFERENCE.md` — `§16.1`, lines 1210–1226 & `§16.2`, lines 1230–1246.
- **Summary:** `REVALORIS_MASTER_REFERENCE.md` §16.1 and §16.2 contradict each other internally (e.g., §16.1 places Gemini extraction on Day 7 and Matching engine on Day 8, while §16.2 places extraction on Days 3–4 and Matching engine on Day 7). §16.2 also differs from `docs/DEVELOPMENT_PLAN.md` on Days 6–12 (e.g., F2 Day 8: `match API and tests` vs `Match explanations interface`; F1 Days 11–12: `AI safety tests` / `evaluation fixtures` vs `Prompt injection tests` / `AI error handling`).
- **Recommended resolution:** Keep `docs/DEVELOPMENT_PLAN.md` as the single 15-day schedule and remove §16 from `REVALORIS_MASTER_REFERENCE.md`.
- **Proposed canonical source:** `docs/DEVELOPMENT_PLAN.md`.

### AUD-019 — Undefined Database Enums and Enquiry/Sample/Exchange State Machine
- **Severity:** MEDIUM | **Confidence:** High
- **Topic:** Controlled status enums and multi-entity state transitions
- **File A:** `docs/API_CONTRACTS.md` — `## Status enums`, lines 100–106; `docs/REVALORIS_MASTER_REFERENCE.md` — `§20.1`, lines 1372–1385.
- **File B:** `docs/DATABASE_SCHEMA.md` — lines 13–66.
- **Summary:** `API_CONTRACTS.md` defines enums for only `Business`, `Listing`, `Verification`, `Match`, and `Enquiry`. At least 13 other controlled fields in `DATABASE_SCHEMA.md` (`users.status`, `businesses.business_type`, `business_members.role/status`, `material_passports.availability_frequency/quantity_unit`, `material_evidence.evidence_type`, `buyer_requirements.status`, `application_profiles.validation_status`, `lab_profiles.verification_status`, `verification_requests.status`, `samples.status`, `exchanges.status`, `impact_records.verification_status`, `reports.status`) have no documented enum values. Furthermore, exact allowed state transitions and actor permissions across `PATCH /enquiries/{id}` and `POST /enquiries/{id}/{samples,agreement,complete}` are unspecified.
- **Recommended resolution:** Document all controlled enums and the enquiry/sample/lab/exchange state transition matrix in `docs/DATABASE_SCHEMA.md` and `docs/API_CONTRACTS.md`.
- **Proposed canonical source:** `docs/DATABASE_SCHEMA.md` (enums) & `docs/API_CONTRACTS.md` (transitions).

### AUD-020 — Missing Domain Fields Between `PRD.md` and `DATABASE_SCHEMA.md`
- **Severity:** MEDIUM | **Confidence:** High
- **Topic:** Business registration, material passport, and buyer requirement fields
- **File A:** `docs/PRD.md` — `FR-02` lines 256–266, `FR-03` lines 272–288, `FR-05` lines 307–318.
- **File B:** `docs/DATABASE_SCHEMA.md` — lines 16–36.
- **Summary:** `FR-02` requires capturing `contact_email`, `contact_number`, `responsible_representative`, `business_roles`, and `supporting registration documents`, none of which exist in `businesses` in `DATABASE_SCHEMA.md`. `FR-03` requires `storage conditions` and `contamination information`, and `FR-05` requires `required availability frequency`, `contamination constraints`, and `required evidence`, which are absent as explicit columns (and `buyer_requirements.specifications JSONB` has no documented schema).
- **Recommended resolution:** Add missing `businesses` columns (or a `business_documents` table) and explicitly document which passport/requirement fields live as `material_attributes` vs `specifications JSONB` keys.
- **Proposed canonical source:** `docs/DATABASE_SCHEMA.md`.

### AUD-021 — Backend Typecheck (`mypy`) & Frontend Tests Omitted from CI and Tool Docs
- **Severity:** MEDIUM | **Confidence:** High
- **Topic:** Verification commands and Definition of Done
- **File A:** `AGENTS.md` — line 67 (*"Run relevant lint, typecheck, tests and build commands"*); `backend/pyproject.toml` — line 29 (`mypy>=1.15,<2`).
- **File B:** `backend/AGENTS.md` — line 16; `Makefile` — lines 15–20; `.github/workflows/backend-ci.yml` — lines 23–25; `.github/workflows/frontend-ci.yml` — lines 22–24.
- **Summary:** `mypy` is listed in `backend/pyproject.toml` dev dependencies, yet `backend/AGENTS.md`, `Makefile`, and `backend-ci.yml` never run `mypy`. Similarly, `frontend-ci.yml` runs `lint`, `typecheck`, and `build`, but no tests.
- **Recommended resolution:** Add `uv run mypy app` (or document if mypy is optional) to `backend/AGENTS.md`, `Makefile`, and `backend-ci.yml`, and add frontend test execution once a test runner is configured.
- **Proposed canonical source:** `backend/AGENTS.md` & `.github/workflows/*.yml`.

### AUD-022 — Local PostgreSQL (`docker-compose.yml`) vs Supabase Stack (`supabase/config.toml`) Ambiguity
- **Severity:** MEDIUM | **Confidence:** High
- **Topic:** Database development environment
- **File A:** `docs/REVALORIS_MASTER_REFERENCE.md` — `§3.2`, line 307 & `§4`, line 384 (`supabase/seed.sql`); `supabase/config.toml` — lines 10–12 (`port = 54322`).
- **File B:** `docs/ARCHITECTURE.md` — lines 33–35; `docker-compose.yml` — lines 2–19 (`port = 5432`); `backend/.env.example` — lines 7–12; `supabase/migrations/README.md` — lines 1–3.
- **Summary:** `docker-compose.yml` runs Postgres 17 on port `5432` while `supabase/config.toml` defines local Supabase Postgres on port `54322` and Auth API on `54321`, yet `backend/.env.example` mixes Docker Postgres (`localhost:5432`) with hosted Supabase (`https://YOUR_PROJECT.supabase.co`). `supabase/seed.sql` is referenced in `MASTER_REFERENCE` §4 but does not exist.
- **Recommended resolution:** Clarify in `README.md` and `supabase/migrations/README.md` that local MVP dev uses `docker-compose.yml` (`5432`) for Postgres + a hosted dev Supabase project for Auth/Storage (and explain what `supabase/config.toml` is reserved for).
- **Proposed canonical source:** `README.md` & `docs/ARCHITECTURE.md`.

### AUD-023 — Incomplete Agent Entrypoints, Founder Prompts, and Reference Index
- **Severity:** MEDIUM | **Confidence:** High
- **Topic:** AI coding-agent navigation and prompt completeness
- **File A:** `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `docs/AGENT_TASK_PROMPTS.md`, `docs/AGENT_REFERENCE_INDEX.md`.
- **File B:** `AGENTS.md` and full `docs/` directory.
- **Summary:** See Section 4 for the detailed breakdown of omissions and inconsistencies across all agent instruction files.
- **Recommended resolution:** Synchronize tool entrypoints to defer cleanly to `AGENTS.md` and `docs/AGENT_REFERENCE_INDEX.md`, and update `AGENT_TASK_PROMPTS.md` and `AGENT_REFERENCE_INDEX.md` to cover all active docs.
- **Proposed canonical source:** `AGENTS.md` & `docs/AGENT_REFERENCE_INDEX.md`.

### Low & Info Findings (`AUD-024`–`AUD-029`)

- **AUD-024 (LOW, High) — Redundant & Inconsistently Named Workflow/Product Docs:** `docs/TEAM-OWNERSHIP.md` and `docs/DEVELOPMENT-WORKFLOW.md` use hyphens while all other `docs/*.md` files use `UPPER_SNAKE_CASE`; `docs/DEVELOPMENT-WORKFLOW.md` overlaps `docs/CONTRIBUTING.md`; `docs/PRD.md` overlaps `docs/PRODUCT_BRIEF.md` and `docs/REVALORIS_MASTER_REFERENCE.md` §§1–2.
- **AUD-025 (LOW, High) — Minor Environment & Path Casing Inconsistencies:** `REVALORIS_MASTER_REFERENCE.md` §13.4 (L1106) uses placeholder `YOUR_PUBLIC_SUPABASE_KEY` vs `frontend/.env.example` (L3) `YOUR_SUPABASE_PUBLISHABLE_KEY`; `REVALORIS_MASTER_REFERENCE.md` §4 (L385–386) lists lowercase filenames (`architecture.md`, `api-contracts.md`, `database-schema.md`, `security.md`, `development-workflow.md`) instead of actual uppercase names.
- **AUD-026 (LOW, High) — Demo Target vs Starter Seed Data Count:** `docs/PRD.md` §7 (L572) targets ≥3 working application-discovery examples and `REVALORIS_MASTER_REFERENCE.md` §20.3 cites `KNOW-001`/`KNOW-002` (Biochar), whereas `knowledge/application_profiles.json` currently contains 2 profiles (`APP-RH-001`, `APP-PP-001`).
- **AUD-027 (LOW, High) — Outdated Scaffold Count & Uncreated Repo Artifacts:** `REVALORIS_MASTER_REFERENCE.md` §4 & §13.3 cite a *"51-file starter scaffold"*, `backend/requirements.txt`, `LICENSE`, and `.github/pull_request_template.md`, none of which match the current 68-file repo.
- **AUD-028 (INFO, High) — Heavy Rule Duplication Across 9+ Instruction Files:** Repeating identical rules across `AGENTS.md`, `README.md`, `docs/AI_CODING_AGENT_GUIDE.md`, `docs/AI_SAFETY.md`, nested `AGENTS.md`, and `REVALORIS_MASTER_REFERENCE.md` §0 inflates agent context and drives drift.
- **AUD-029 (INFO, High) — Missing Governance Note in `contracts/`:** `contracts/` is the highest-risk shared boundary (`AGENTS.md` L46, `README.md` L9) yet has no `contracts/AGENTS.md` or `contracts/README.md`, whereas `backend/app/ai/` has both `AGENTS.md` and `README.md`.

---

## 4. AI Coding-Agent Instruction Conflicts

A line-by-line review of all 13 agent-facing files (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `backend/AGENTS.md`, `backend/app/ai/AGENTS.md`, `backend/app/ai/README.md`, `frontend/AGENTS.md`, `knowledge/AGENTS.md`, `docs/AI_CODING_AGENT_GUIDE.md`, `docs/AGENT_REFERENCE_INDEX.md`, `docs/AGENT_TASK_PROMPTS.md`, and `docs/REVALORIS_MASTER_REFERENCE.md` §0) identified the following issues:

1. **Competing Root Instructions (`REVALORIS_MASTER_REFERENCE.md` §0 vs `AGENTS.md`):**
   - `REVALORIS_MASTER_REFERENCE.md` (line 10) tells every AI agent *"Read it fully before planning or writing code"* and claims to be *"the single source of truth"*.
   - `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`, and `docs/AGENT_REFERENCE_INDEX.md` never mention `REVALORIS_MASTER_REFERENCE.md`. Reading a 1,408-line conflicting document alongside 8 modular docs wastes context window and injects contradictory schemas/endpoints.
2. **Broken & Misformatted Paths in Agent Entrypoints:**
   - `AGENTS.md` (line 13) instructs agents to read `docs/TEAM_OWNERSHIP.md`, which does not exist (`docs/TEAM-OWNERSHIP.md` uses a hyphen).
   - `README.md` (line 62) and `.github/copilot-instructions.md` (line 5) omit the `docs/` prefix from `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_CONTRACTS.md`, `AI_ARCHITECTURE.md`, `AI_SAFETY.md`, and `SECURITY_THREAT_MODEL.md`.
3. **Asymmetric Rules Across Tool-Specific Entrypoints:**
   - `GEMINI.md` (line 5) includes *"Do not infer material safety, certification, legal compliance or environmental impact from model knowledge"* and requires reading `docs/PRODUCT_BRIEF.md` and the relevant technical contract.
   - `CLAUDE.md` (lines 3–5) omits `PRODUCT_BRIEF.md` and only requires reading `docs/AI_CODING_AGENT_GUIDE.md` *"before making multi-file changes"*.
   - `.github/copilot-instructions.md` (lines 4–5) omits `AI_ARCHITECTURE.md`, `AI_SAFETY.md`, `TEAM-OWNERSHIP.md`, and `DEVELOPMENT_PLAN.md`.
4. **Incomplete Founder Task Prompts (`docs/AGENT_TASK_PROMPTS.md`):**
   - **Founder 1 prompt (line 7):** Omits `AGENTS.md`, `knowledge/AGENTS.md`, and `contracts/ai-extraction.schema.json`.
   - **Founder 2 prompt (line 10):** Omits `AGENTS.md` and `docs/SECURITY_THREAT_MODEL.md`—despite Founder 2 owning server-side authorization!
   - **Founder 3 prompt (line 13):** Omits `AGENTS.md` and `docs/SECURITY_THREAT_MODEL.md`, and advises using *"mock data only if it matches the agreed API contract"* even though several contracts (admin, value calculator, uploads) are missing.
5. **Unlisted Files in `docs/AGENT_REFERENCE_INDEX.md`:**
   - The index omits 8 existing files: `docs/REVALORIS_MASTER_REFERENCE.md`, `docs/PRD.md`, `docs/TEAM-OWNERSHIP.md`, `docs/DEVELOPMENT-WORKFLOW.md`, `docs/CONTRIBUTING.md`, `CLAUDE.md`, `GEMINI.md`, and `.github/copilot-instructions.md`.
6. **Impossible / Blocked Agent Rules:**
   - `backend/app/ai/AGENTS.md` (line 14) and `knowledge/AGENTS.md` (line 7) prohibit suggestions without curated `source_ids`, yet `knowledge/sources.json` is `[]` and `knowledge/application_profiles.json` has `"source_ids": []`.
   - `AGENTS.md` (line 64) prohibits inventing missing contracts, yet `API_CONTRACTS.md` and `DATABASE_SCHEMA.md` leave admin endpoints, storage endpoints, calculator endpoints, and 13 enums undefined.
   - `backend/AGENTS.md` (line 16) instructs agents to run `uv run ...`, whereas `README.md` First Boot and `.github/workflows/backend-ci.yml` use `pip` without `uv`.
7. **Missing Scoped Governance for `contracts/` and `supabase/`:**
   - `AGENTS.md` (line 16) relies on *"Read the closest nested `AGENTS.md` before editing a subdirectory."* `contracts/` (the highest-risk shared boundary) has no `AGENTS.md` or `README.md`, while `backend/app/ai/` has redundant `AGENTS.md` and `README.md`, and `supabase/migrations/` uses `README.md` instead of `AGENTS.md`.
8. **Nested Inheritance Assumption:**
   - Root `AGENTS.md` assumes every coding agent discovers and combines root `AGENTS.md` + nested `AGENTS.md`. In practice, Copilot loads `.github/copilot-instructions.md` and Claude/Gemini load `CLAUDE.md`/`GEMINI.md` by default without guaranteed automatic traversal of nested `AGENTS.md` files unless explicitly directed.
9. **Heavy Instruction Duplication:**
   - Core rules (no LLM matching, AI outputs are drafts, server-side RBAC, no secrets in frontend) are repeated across 9+ documents (`AGENTS.md`, `README.md`, `docs/AI_CODING_AGENT_GUIDE.md`, `docs/AI_SAFETY.md`, `backend/AGENTS.md`, `backend/app/ai/AGENTS.md`, `backend/app/ai/README.md`, `frontend/AGENTS.md`, `docs/REVALORIS_MASTER_REFERENCE.md` §0), causing drift (e.g., `uv` vs `pip`, `security/` ownership, write-tool permissions).

---

## 5. Architecture and Technical Consistency

### Assessment by Layer

| Layer | Alignment | Key Gaps & Technical Feasibility Findings |
|---|---|---|
| **Architecture** | **Aligned in principle, drifted in file layout** | Modular monolith (FastAPI + React + PostgreSQL + Supabase Auth/Storage + Gemini/ADK) is feasible and well-scoped for 3 founders in 15 days. However, `REVALORIS_MASTER_REFERENCE.md` §4 lists nonexistent paths (`frontend/src/app/`, `backend/alembic/`, `backend/requirements.txt`) vs actual scaffold (`frontend/src/App.tsx`, `pyproject.toml`). |
| **Database** | **Inconsistent across docs; missing key columns/enums** | Relational design in `DATABASE_SCHEMA.md` fits the workflows, and dynamic attributes (`material_attributes` + `specifications JSONB`) satisfy extensibility without per-material tables. **Feasibility gaps:** column renames vs `MASTER_REFERENCE` §5.2; missing `reports` table; missing supplier pricing for `E` scoring; missing location coordinates/tiers for `L` scoring; undefined `ADMIN` user representation; 13 undefined enums; `backend/alembic/` not yet initialized. |
| **API** | **Under-specified for full E2E MVP** | Core CRUD + matching + enquiry routes exist in `API_CONTRACTS.md`, **but** missing routes for admin verification/moderation, private file upload/signed-URL download, Circular Value Calculator (`FR-10`), application knowledge search (`FR-06`), sample receipt/lab assignment, and audit logs block complete MVP integration. Standard success envelope (`{"success": true, "data": {}}`) is inconsistently applied in doc examples. |
| **AI (Gemini + ADK)** | **Strong safety model, contract & data gaps** | Separating ADK extraction/explanation from deterministic Python matching is sound and feasible. **Blockers:** `contracts/ai-extraction.schema.json` rejects `provenance`/`source_type`; `contracts/ai-application.schema.json` does not exist; `knowledge/sources.json` is empty (`[]`); tool signatures differ between `AI_ARCHITECTURE.md` and `MASTER_REFERENCE` §7.2; `confirmation_token` for write tools is undefined. Note: `backend/app/core/config.py` defaults `gemini_model = "gemini-2.5-flash"`, while `AI_ARCHITECTURE.md` requires reading from env without hardcoding in agent logic (acceptable if agents read `settings.gemini_model`, but should be stated explicitly). |
| **Security** | **Strong threat model, uneven enforcement spec** | Server-side org isolation, private storage, and prompt-injection rules are solid. **Gaps:** `backend/app/security/**` ownership conflict (F2 vs F3); MFA scope contradiction (Admin only vs Admin + Lab) with zero implementation spec; missing `SUPABASE_SERVICE_ROLE_KEY`/storage bucket config in backend; `429` rate limiting required with no middleware/library in `pyproject.toml`. |
| **Frontend** | **Clean scaffold, undocumented UI/test libs** | `React 19.3.1`, `Vite 8.3.8`, `Tailwind 4.3.5`, `TanStack Query 5.108.4`, `Supabase JS 2.119.2`, and `strict` TypeScript (`tsconfig.app.json`) are cleanly aligned in `package.json`. **Gaps:** `shadcn/ui`, `Recharts`, `Leaflet`, and `Playwright` are listed in `MASTER_REFERENCE` §3.2 but absent from `package.json` and `DECISIONS.md`; no frontend test runner or `npm test` script exists; `frontend/package-lock.json` is missing (breaking `frontend-ci.yml`). |
| **Deployment** | **Viable, needs lockfile & env alignment** | Vercel (frontend) + Render (backend) + Supabase (DB/Auth/Storage) + Docker Compose (local Postgres 17) is well-suited to a 15-day MVP. **Gaps:** `docker-compose.yml` (`5432`) vs `supabase/config.toml` (`54322`) relationship is unexplained; missing storage env vars; `backend-ci.yml` (`pip`) vs `DEPENDENCIES.md` (`uv`). |

### Technical Feasibility Verdict (3 Founders, 15 Days)
The core architecture is **feasible** for 3 founders in 15 days **only if** the team:
1. Treats the `Cut list` in `DEVELOPMENT_PLAN.md` seriously (skip Leaflet maps, skip CSV export, skip advanced charts if behind, defer `create_passport_draft` / `submit_enquiry` AI write tools in favor of human-submitted REST forms fed by AI extraction drafts).
2. Clarifies or defers MFA enforcement for the hackathon prototype (`DECISIONS.md`) rather than building undocumented MFA flows mid-sprint.
3. Freezes unified contracts (`API_CONTRACTS.md`, `DATABASE_SCHEMA.md`, `contracts/*.json`) before parallel implementation.

---

## 6. Product and MVP Scope Consistency

Across `docs/PRODUCT_BRIEF.md`, `docs/PRD.md`, `docs/REVALORIS_MASTER_REFERENCE.md`, `docs/DOMAIN_GLOSSARY.md`, `docs/DEMO_SCRIPT.md`, and `AGENTS.md`, the **product truth rules and MVP boundaries are strongly consistent**:

- **Canonical identity:** REVALORIS (*"Turn Resources Into Opportunities."*), Sri Lanka initial market, B2B circular materials marketplace.
- **Role set:** Suppliers, Buyers, Laboratories, Administrators.
- **Material scope & MVP examples:** Agricultural and eligible non-hazardous industrial by-products; MVP demo examples are consistently rice husk, coconut husk/coir residue, pineapple peels, and sawdust.
- **Excluded scope:** Hazardous/medical/radioactive/controlled materials, payments/escrow, logistics dispatch, blockchain, carbon-credit issuance, autonomous certification/regulatory approval, ERP integrations, microservices, Kubernetes, Next.js, Redux, LangChain, and vector databases are consistently excluded across all docs.
- **Matching formula:** `M = 0.30P + 0.25Q + 0.15V + 0.10L + 0.15E + 0.05S` with hard eligibility gates overriding scores and missing critical attributes producing `PROVISIONAL` status is consistent across `AGENTS.md`, `API_CONTRACTS.md`, `REVALORIS_MASTER_REFERENCE.md`, and `knowledge/compatibility_rules.json`.
- **Anti-greenwashing & evidence separation:** Consistent separation of supplier-declared, AI-extracted, evidence-attached, lab-verified, and completed-exchange-validated states; AI outputs remain drafts; matches do not equal completed exchanges or verified environmental impact.

**Minor Scope Drift / Ambiguity Observed:**
1. `REVALORIS_MASTER_REFERENCE.md` §3.2 includes `Leaflet + OpenStreetMap` (maps) and `Playwright` (E2E), whereas `DEVELOPMENT_PLAN.md` line 37 places maps on the MVP cut list and `package.json` omits both.
2. `REVALORIS_MASTER_REFERENCE.md` §7.2 includes write-capable ADK tools (`create_passport_draft`, `submit_enquiry`), whereas `AI_ARCHITECTURE.md` lines 20–21 mark them conditional (*"only if explicit write flow is implemented"*). In a 15-day MVP, keeping AI read/extract-only and routing saves through normal UI forms is safer and simpler.
3. `PRD.md` §7 (line 572) targets *"At least three working application-discovery examples"*, while `knowledge/application_profiles.json` currently seeds only 2 (`APP-RH-001` and `APP-PP-001`).

---

## 7. Missing or Incomplete Documentation

| Missing / Incomplete Specification | Affected Docs | Implementation Impact |
|---|---|---|
| **Admin data model & endpoints** (`ADMIN` auth representation, `/admin/businesses/{id}/verify`, lab approval, category CRUD, report moderation, listing suspension, audit log view) | `DATABASE_SCHEMA.md`, `API_CONTRACTS.md` | Blocks Admin dashboard (`US-07`, `US-08`) and server-side RBAC for admin actions. |
| **Private file upload & signed download contract** (`material_evidence` & `lab_test_results.report_path` endpoints, max file size, allowed MIME types, signed URL TTL, backend storage credentials) | `API_CONTRACTS.md`, `backend/.env.example`, `core/config.py` | Blocks secure attachment of supplier evidence and lab reports (`FR-03`, `FR-08`, `SECURITY_THREAT_MODEL.md`). |
| **Circular Value Calculator API contract** (endpoint path, request/response Pydantic schema, functional unit normalization) | `API_CONTRACTS.md`, `REVALORIS_MASTER_REFERENCE.md` §6.1 | Blocks `FR-10` / `US-10` and Value Comparison UI. |
| **Application Knowledge API & JSON schema** (`GET /applications` or `/categories/{code}/applications` endpoint, `contracts/ai-application.schema.json`, populated `knowledge/sources.json`) | `API_CONTRACTS.md`, `contracts/`, `knowledge/` | Blocks `FR-06` / `US-09` and violates AI grounding rules. |
| **Laboratory sample receipt & assignment flow** (how `verification_requests` are assigned to a `lab_id`, how `samples` link to `verification_requests`, and sample receipt status endpoint) | `API_CONTRACTS.md`, `DATABASE_SCHEMA.md` | Blocks `FR-08` / `FR-09` lab workflow and E2E happy path. |
| **Matching sub-dimension formulas & price/location fields** ($P, Q, L, E, S$ scoring rules, Sri Lanka district distance model, supplier unit price column) | `DATABASE_SCHEMA.md`, `REVALORIS_MASTER_REFERENCE.md` §8 | Founder 2 has to invent scoring weights/logic for 85% of the score ($P, Q, L, E, S$). |
| **13 controlled DB enums & state transition table** (`users.status`, `businesses.business_type`, `samples.status`, `exchanges.status`, `reports.status`, `units`, `availability_frequency`, enquiry transition rules) | `DATABASE_SCHEMA.md`, `API_CONTRACTS.md` | High risk of enum/state mismatches between F2 backend and F3 frontend. |
| **Rate-limiting & upload malware-scanning MVP policy** | `SECURITY_THREAT_MODEL.md`, `DEPENDENCIES.md`, `pyproject.toml` | `429` error code and threat mitigations have no implementation plan or dependency. |
| **Frontend testing strategy & tooling** (Vitest/RTL/Playwright setup and CI step) | `TESTING_STRATEGY.md`, `frontend/package.json`, `frontend-ci.yml` | Frontend tests cannot be written or gated in CI. |
| **AI write confirmation token specification** (if `create_passport_draft` / `submit_enquiry` tools are kept) | `AI_ARCHITECTURE.md`, `SECURITY_THREAT_MODEL.md` | Risk of bypassing human confirmation if write tools are implemented ad hoc. |

---

## 8. Outdated or Unverifiable Claims

The following claims in the documentation reference nonexistent files, unimplemented artifacts, or external conditions that could not be verified as present in the current repository:

1. **Nonexistent files listed in `docs/REVALORIS_MASTER_REFERENCE.md` §4 & `docs/TEAM-OWNERSHIP.md`:**
   - `backend/requirements.txt` (repo uses `backend/pyproject.toml`)
   - `backend/alembic/` and `backend/alembic.ini` (Alembic has not been initialized yet)
   - `contracts/openapi.json` and `contracts/ai-application.schema.json` (only `ai-extraction.schema.json` and `match-response.schema.json` exist in `contracts/`)
   - `knowledge/material_attributes.json` (does not exist in `knowledge/`)
   - `supabase/seed.sql` (does not exist in `supabase/`)
   - `.github/pull_request_template.md` and `LICENSE` (do not exist)
   - `frontend/src/app/App.tsx` (actual file is `frontend/src/App.tsx`)
2. **Nonexistent file path in `AGENTS.md` line 13:** `docs/TEAM_OWNERSHIP.md` (actual file is `docs/TEAM-OWNERSHIP.md`).
3. **Uncommitted lockfiles claimed in `docs/RELEASE_CHECKLIST.md` (line 4) & `.github/workflows/frontend-ci.yml` (line 20):** Neither `backend/uv.lock` nor `frontend/package-lock.json` exists yet.
4. **Placeholder / unimplemented source directories:** `backend/app/api/v1/`, `core/security.py`, `core/exceptions.py`, `database/`, `models/`, `schemas/`, `services/`, `security/`, `ai/agents/`, `ai/tools/`, `ai/prompts/`, `ai/validators/`, and `backend/tests/*` contain only empty `__init__.py` or `.gitkeep` files—only `backend/app/main.py` (`GET /health`) and `backend/app/core/config.py` are implemented. Consequently, all runtime claims about endpoints, RBAC, deterministic matching, and ADK orchestration are **pre-implementation specifications**, not verified behavior.
5. **Unverifiable release/package claims (`docs/REVALORIS_MASTER_REFERENCE.md` §13, line 1036):** Claims package versions in `pyproject.toml` and `package.json` (e.g., `fastapi==0.165.0`, `google-adk==2.15.1`, `pydantic==2.14.4`, `SQLAlchemy==2.0.58`, `alembic==1.20.1`, `react@19.3.1`, `vite@8.3.8`, `tailwindcss@4.3.5`) were *"checked on 25 Nov 2026"* and *"available on 25 Nov 2026"*. Network package resolution (`uv lock` / `npm install`) was not run during this read-only audit, so package availability and transitive compatibility (such as `google-adk==2.15.1` with `pydantic==2.14.4` and `fastapi==0.165.0`) remain **UNVERIFIED** until lockfiles are generated.
6. **Outdated scaffold count (`docs/REVALORIS_MASTER_REFERENCE.md` §13.3, line 1078):** Refers to *"A 51-file starter scaffold"*; the repository currently contains 68 non-git files (expanded by `docs/`).
7. **Unverified AI knowledge records (`REVALORIS_MASTER_REFERENCE.md` §20.3, line 1393):** References `KNOW-001` (Rice husk → Biomass Energy) and `KNOW-002` (Rice husk → Biochar), whereas `knowledge/application_profiles.json` uses IDs `APP-RH-001` and `APP-PP-001` and omits Biochar.

---

## 9. Recommended Source-of-Truth Structure

To eliminate split authority while preserving the clean modular layout already present in `docs/`, adopt the following **single canonical ownership model** and mark `docs/REVALORIS_MASTER_REFERENCE.md` as **ARCHIVED / NON-NORMATIVE** (or remove it after migrating §8 matching math into `docs/MATCHING_SPEC.md` or `docs/ARCHITECTURE.md`):

| Document / Artifact | Authoritative Scope | Primary Owner | Review / Approval Rule |
|---|---|---|---|
| `AGENTS.md` | Repository-wide agent rules, non-negotiables, DoD | All 3 Founders | Team PR agreement |
| `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md` | Thin tool-specific shims pointing solely to `AGENTS.md` + nested `AGENTS.md` + `docs/AGENT_REFERENCE_INDEX.md` | Founder 3 (integration) | Sync whenever `AGENTS.md` changes |
| `backend/AGENTS.md`, `backend/app/ai/AGENTS.md`, `frontend/AGENTS.md`, `knowledge/AGENTS.md`, `contracts/AGENTS.md` (new) | Directory-scoped rules and check commands | Respective folder owner | Folder owner + 1 reviewer |
| `docs/PRODUCT_BRIEF.md` & `docs/PRD.md` | Product scope, MVP exclusions, roles, FRs, acceptance criteria (`PRODUCT_BRIEF.md` = executive summary; `PRD.md` = full spec) | All 3 Founders | Team agreement for scope changes |
| `docs/ARCHITECTURE.md` | Modular monolith boundaries, data flow, hosting topology, matching/value algorithm spec (or link `MATCHING_SPEC.md`) | Founder 2 (with F1/F3) | Coordinated PR |
| `docs/DATABASE_SCHEMA.md` | Canonical tables, columns, constraints, and DB enums | **Founder 2** | Coordinated PR for contract changes |
| `docs/API_CONTRACTS.md` + `contracts/openapi.json` + `contracts/match-response.schema.json` | Canonical REST endpoints, response envelope, HTTP/error codes, state transitions | **Founder 2** | Coordinated PR for contract changes |
| `docs/AI_ARCHITECTURE.md` + `docs/AI_SAFETY.md` + `contracts/ai-*.schema.json` | ADK agents, tool contracts, AI safety rules, extraction/application JSON schemas | **Founder 1** | Coordinated PR for contract changes |
| `docs/DOMAIN_GLOSSARY.md` & `knowledge/*.json` | Domain terminology, category codes, curated application profiles, source registry | **Founder 1** (codes coordinated w/ F2, F3) | Coordinated PR for category code changes |
| `docs/SECURITY_THREAT_MODEL.md` & `docs/TESTING_STRATEGY.md` | Threat model, auth/RBAC/storage rules, security & E2E test requirements | **Founder 3** (auth implementation by **Founder 2**) | Joint F2 + F3 sign-off |
| `docs/UX_FLOWS.md` | User journeys, UI trust labels, error/loading states | **Founder 3** | Coordinated w/ F2 on state rules |
| `docs/DEVELOPMENT_PLAN.md`, `docs/CONTRIBUTING.md` (merge `DEVELOPMENT-WORKFLOW.md` here), `docs/DEPENDENCIES.md` | 15-day plan, git workflow, runtime & lockfile policy | Founder 3 | Team agreement |
| `docs/DECISIONS.md` | Accepted ADRs (`ADR-001`+) and dependency-addition approvals | Proposer + 1 Founder | PR required for new ADRs/deps |
| `docs/AGENT_REFERENCE_INDEX.md` | Master navigation index for humans and agents | Founder 3 | Updated when any doc is added/renamed |

---

## 10. Prioritized Remediation Plan

### P0 — Must Fix Before Development or AI Delegation Continues
*(Blocking contradictions and broken agent/CI infrastructure)*

1. **Resolve Source-of-Truth Split (`AUD-001`):** Add a clear banner to `docs/REVALORIS_MASTER_REFERENCE.md` marking it historical/non-normative (or archive/remove it after copying any needed matching math into `docs/ARCHITECTURE.md`), and standardize all entrypoints on the modular `docs/` + `contracts/` files.  
   - *Files:* `docs/REVALORIS_MASTER_REFERENCE.md`, `docs/AGENT_REFERENCE_INDEX.md`, `docs/ARCHITECTURE.md`.
2. **Fix AI Extraction & Match Contracts (`AUD-002`, `AUD-006`):** Reconcile `contracts/ai-extraction.schema.json`, `docs/API_CONTRACTS.md`, `docs/AI_ARCHITECTURE.md`, and `contracts/match-response.schema.json` (resolve `category_code`, `availability_frequency`, `provenance`, `attributes`, standard `{"success", "data"}` wrapper, `breakdown` keys, and `explanation`).  
   - *Files:* `contracts/ai-extraction.schema.json`, `contracts/match-response.schema.json`, `docs/API_CONTRACTS.md`, `docs/AI_ARCHITECTURE.md`. *(Depends on P0 #1)*
3. **Unify Database Schema & Add Missing Core Fields (`AUD-003`, `AUD-005`, `AUD-019`):** Confirm `docs/DATABASE_SCHEMA.md` column names as canonical, add `reports` table, add unit price columns to `material_passports`, define platform `ADMIN` representation on `users`, and separate/define `source_type` vs `verification_status` and key status enums.  
   - *Files:* `docs/DATABASE_SCHEMA.md`, `docs/API_CONTRACTS.md`. *(Depends on P0 #1)*
4. **Fix Ownership Conflict & Broken Entrypoint Links (`AUD-004`, `AUD-010`):** Assign `backend/app/security/**` implementation unequivocally to Founder 2 (with `backend/tests/security/**` owned by Founder 3) in `docs/TEAM-OWNERSHIP.md`; rename `docs/TEAM-OWNERSHIP.md` → `docs/TEAM_OWNERSHIP.md` (or update `AGENTS.md`); fix missing `docs/` prefixes in `README.md` and `.github/copilot-instructions.md`.  
   - *Files:* `docs/TEAM-OWNERSHIP.md`, `AGENTS.md`, `README.md`, `.github/copilot-instructions.md`.
5. **Unblock CI & Standardize Package/Lockfile Workflow (`AUD-011`):** Choose `uv` consistently across `README.md` and `.github/workflows/backend-ci.yml`, verify package resolution, and generate/commit `backend/uv.lock` and `frontend/package-lock.json` so CI runs cleanly.  
   - *Files:* `README.md`, `.github/workflows/backend-ci.yml`, `backend/uv.lock` (generated), `frontend/package-lock.json` (generated).
6. **Seed Grounded Knowledge Base & Fix Category Codes (`AUD-008`):** Populate `knowledge/sources.json` and `knowledge/application_profiles.json` with real reference IDs, `category_code` matching `knowledge/material_categories.json`, `processing_requirements`, and `limitations`; create `contracts/ai-application.schema.json`.  
   - *Files:* `knowledge/sources.json`, `knowledge/application_profiles.json`, `contracts/ai-application.schema.json`.

### P1 — Must Fix Before Dependent Feature Implementation
*(Missing specifications needed before coding admin, lab, storage, matching, or value features)*

7. **Complete Missing API Contracts (`AUD-005`, `AUD-014`):** Specify endpoints and request/response schemas for Admin verification/moderation, private `material_evidence` upload & signed URLs, Circular Value Calculator (`FR-10`), application knowledge search (`FR-06`), sample receipt/lab assignment, and audit logs.  
   - *Files:* `docs/API_CONTRACTS.md`, `docs/DATABASE_SCHEMA.md`. *(Depends on P0 #3)*
8. **Clarify Verification Gates & MFA Policy (`AUD-012`, `AUD-013`):** Record MFA scope for MVP vs commercial launch in `docs/DECISIONS.md` and `docs/SECURITY_THREAT_MODEL.md`; align `UX_FLOWS.md` and `PRD.md` on pending supplier draft creation and buyer verification rules.  
   - *Files:* `docs/DECISIONS.md`, `docs/SECURITY_THREAT_MODEL.md`, `docs/UX_FLOWS.md`, `docs/API_CONTRACTS.md`.
9. **Specify Storage Env Vars & Rate Limiting (`AUD-014`):** Add `SUPABASE_SERVICE_ROLE_KEY`, storage bucket, and upload limit variables to `backend/.env.example` and `backend/app/core/config.py`; decide and record MVP rate-limiting approach in `docs/DECISIONS.md`.  
   - *Files:* `backend/.env.example`, `backend/app/core/config.py`, `docs/DECISIONS.md`, `docs/DEPENDENCIES.md`.
10. **Finalize Matching Sub-Dimension Rules & Value Formula (`AUD-015`, `AUD-016`):** Document deterministic scoring rules for $P, Q, L, E, S$ (including district proximity tiers for Sri Lanka) and reconcile `FR-10` with the functional-unit yield formula $C_a = (\dots)/Y$.  
    - *Files:* `docs/ARCHITECTURE.md` (or `docs/MATCHING_SPEC.md`), `docs/PRD.md`, `docs/AI_ARCHITECTURE.md`. *(Depends on P0 #3)*
11. **Finalize Remaining Enums, State Machine & Tool Signatures (`AUD-009`, `AUD-019`, `AUD-020`):** Define the remaining 13 DB enums, enquiry/sample/exchange transitions, `businesses` registration columns, and unified ADK tool signatures (explicitly deferring write tools from MVP if desired).  
    - *Files:* `docs/DATABASE_SCHEMA.md`, `docs/API_CONTRACTS.md`, `docs/AI_ARCHITECTURE.md`.

### P2 — Should Fix During Development
*(Testing, tooling, and local DB alignment)*

12. **Align Frontend Dependencies, Test Runner & `mypy` (`AUD-017`, `AUD-021`):** Record any added UI/chart/test packages (`shadcn/ui`, `Recharts`, `Vitest`) in `docs/DECISIONS.md`; add `test` script to `frontend/package.json` and `frontend-ci.yml`; add `uv run mypy app` to `backend/AGENTS.md`, `Makefile`, and `backend-ci.yml`.  
    - *Files:* `docs/DECISIONS.md`, `frontend/package.json`, `.github/workflows/frontend-ci.yml`, `.github/workflows/backend-ci.yml`, `backend/AGENTS.md`, `Makefile`.
13. **Clarify Local DB Topology & Schedule (`AUD-018`, `AUD-022`):** Document Docker Compose (`5432`) vs `supabase/config.toml` (`54322`) usage in `README.md` / `supabase/migrations/README.md`, and keep `docs/DEVELOPMENT_PLAN.md` as the sole 15-day timeline.  
    - *Files:* `README.md`, `supabase/migrations/README.md`, `docs/DEVELOPMENT_PLAN.md`.
14. **Synchronize Agent Entrypoints & Prompts (`AUD-023`):** Make `CLAUDE.md`, `GEMINI.md`, and `.github/copilot-instructions.md` consistent wrappers around `AGENTS.md`; update `docs/AGENT_TASK_PROMPTS.md` and `docs/AGENT_REFERENCE_INDEX.md`; add `contracts/AGENTS.md`.  
    - *Files:* `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `docs/AGENT_TASK_PROMPTS.md`, `docs/AGENT_REFERENCE_INDEX.md`, `contracts/AGENTS.md`. *(Depends on P0 #1, #4)*

### P3 — Editorial and Maintainability Improvements

15. **Consolidate Overlapping Docs & Normalize Filenames (`AUD-024`, `AUD-025`, `AUD-026`, `AUD-027`, `AUD-028`, `AUD-029`):** Merge `docs/DEVELOPMENT-WORKFLOW.md` into `docs/CONTRIBUTING.md` (or standardize `UPPER_SNAKE_CASE`), reconcile `PRODUCT_BRIEF.md` vs `PRD.md` overlap, add a 3rd seeded application profile (`KNOW-001` / `Biochar`) to meet the demo target, remove redundant `backend/app/ai/README.md`, and remove stale file-tree references (`51-file scaffold`, `requirements.txt`, `frontend/src/app/`).

---

## 11. Final Assessment

1. **Are the documents internally consistent?**  
   **No.** While product goals, safety boundaries, and the matching formula weights (`0.30P + 0.25Q + 0.15V + 0.10L + 0.15E + 0.05S`) are consistent, the technical contracts across `docs/REVALORIS_MASTER_REFERENCE.md`, `docs/API_CONTRACTS.md`, `docs/DATABASE_SCHEMA.md`, `docs/AI_ARCHITECTURE.md`, `contracts/*.json`, `knowledge/*.json`, and `docs/TEAM-OWNERSHIP.md` contain **14 CRITICAL/HIGH contradictions** that affect schemas, endpoints, enums, ownership, and CI.

2. **Are the AI coding-agent instructions reliable?**  
   **Partially reliable on safety rules, unreliable on execution and contracts.** Safety guardrails (no LLM scoring, AI outputs are drafts, server-side RBAC, no secrets in frontend) are clear and consistent. However, broken paths (`docs/TEAM_OWNERSHIP.md`, missing `docs/` prefixes), conflicting SSOT claims (`REVALORIS_MASTER_REFERENCE.md` vs `AGENTS.md`), `pip` vs `uv` contradictions, and impossible rules (requiring `source_ids` when `knowledge/sources.json` is empty) will cause agents to stall or generate incompatible code.

3. **Is there a clear source of truth?**  
   **No.** `docs/REVALORIS_MASTER_REFERENCE.md` explicitly claims to be *"the single source of truth"*, yet `AGENTS.md` and all other agent entrypoints ignore it and treat the individual `docs/*.md` and `contracts/*.json` files as canonical.

4. **Can three founders safely work in parallel using these documents?**  
   **Not yet without integration rework.** If Founder 1 works from `AI_ARCHITECTURE.md` / `knowledge/*.json`, Founder 2 works from `DATABASE_SCHEMA.md` / `API_CONTRACTS.md`, and Founder 3 builds mocks and security checks from `REVALORIS_MASTER_REFERENCE.md` / `TEAM-OWNERSHIP.md`, they will hit immediate contract mismatches on AI extraction, match breakdowns, DB column names, admin/storage/calculator routes, and `backend/app/security/` ownership.

5. **What must be fixed before delegating implementation to AI coding agents?**  
   Complete all **6 P0 actions** in Section 10:
   1. Retire or mark `docs/REVALORIS_MASTER_REFERENCE.md` non-normative.
   2. Reconcile `contracts/ai-extraction.schema.json`, `contracts/match-response.schema.json`, `docs/API_CONTRACTS.md`, and `docs/AI_ARCHITECTURE.md`.
   3. Unify `docs/DATABASE_SCHEMA.md` (add `reports`, supplier pricing, `ADMIN` model, and core enums).
   4. Fix `backend/app/security/**` ownership in `docs/TEAM-OWNERSHIP.md` and fix broken paths in `AGENTS.md`, `README.md`, and `.github/copilot-instructions.md`.
   5. Standardize `uv` vs `pip` and commit `backend/uv.lock` and `frontend/package-lock.json`.
   6. Populate `knowledge/sources.json` and `knowledge/application_profiles.json` with valid category codes and `source_ids`.

---

## 12. Remediation Status Tracker (Updated 2026-11-25)

Original audit findings above are preserved intact. Execution details and validation outputs are recorded in [DOCUMENTATION_REMEDIATION_REPORT.md](DOCUMENTATION_REMEDIATION_REPORT.md).

| Finding ID | Original Severity | Remediation Status | Notes / Evidence |
|---|---|---|---|
| `AUD-001` | CRITICAL | **FIXED** | `docs/REVALORIS_MASTER_REFERENCE.md` marked `ARCHIVED - HISTORICAL REFERENCE - NON-NORMATIVE`; `AGENTS.md` and `docs/AGENT_REFERENCE_INDEX.md` point to modular canonical docs. |
| `AUD-002` | CRITICAL | **FIXED** | `contracts/ai-extraction.schema.json`, `docs/API_CONTRACTS.md`, and `docs/AI_ARCHITECTURE.md` aligned (`provenance: "AI_EXTRACTED"`, `additionalProperties: false`, envelope `data` validates). |
| `AUD-003` | CRITICAL | **FIXED** | `docs/DATABASE_SCHEMA.md` canonicalized (columns unified, `reports` added, `unit_price`/`price_currency` added on `material_passports`). |
| `AUD-004` | CRITICAL | **FIXED** | `docs/TEAM-OWNERSHIP.md` updated (`backend/app/security/**` -> Founder 2; `backend/tests/security/**` -> Founder 3; per-domain `docs/` ownership). |
| `AUD-005` | CRITICAL | **FIXED** | Added `users.platform_role` (`ADMIN`) in `docs/DATABASE_SCHEMA.md` and full `/admin/*` endpoints in `docs/API_CONTRACTS.md`. |
| `AUD-006` | HIGH | **FIXED** | `contracts/match-response.schema.json` and `docs/API_CONTRACTS.md` aligned (`breakdown` 6 fields constrained `0–100`, `explanation` nullable, `POST /materials` fields unified). |
| `AUD-007` | HIGH | **FIXED** | `ProvenanceSourceType` separated from `VerificationStatus`; all 24 enums defined in `docs/DATABASE_SCHEMA.md`. |
| `AUD-008` | HIGH | **PARTIALLY FIXED** | `contracts/ai-application.schema.json` created; `knowledge/application_profiles.json` aligned with valid `category_code` and `PENDING_SOURCE_VERIFICATION`; Founder 1 must still curate real `knowledge/sources.json` records (no fabricated sources). |
| `AUD-009` | HIGH | **FIXED** | `docs/AI_ARCHITECTURE.md` standardized read/compute tool contracts and explicitly deferred write-capable ADK tools (`confirmation_token` removed). |
| `AUD-010` | HIGH | **FIXED** | Fixed `docs/TEAM-OWNERSHIP.md` link in `AGENTS.md`, added `docs/` prefixes in `README.md` and `.github/copilot-instructions.md`, and marked `contracts/openapi.json` / `backend/alembic/` as planned. |
| `AUD-011` | HIGH | **PARTIALLY FIXED** | Standardized `uv` across `README.md`, `DEPENDENCIES.md`, `backend/AGENTS.md`, `Makefile`, and `backend-ci.yml`; generated `frontend/package-lock.json`; `backend/uv.lock` still pending `uv lock` on a machine with `uv`. |
| `AUD-012` | HIGH | **UNRESOLVED** | Escalated in `docs/DECISIONS.md` (`ADR-007`) with options, consequences, recommended MVP choice, and required Founder 2 + 3 approval. |
| `AUD-013` | HIGH | **FIXED** | Reconciled pending supplier (`DRAFT` allowed, publish blocked) and buyer (`DRAFT` allowed, active requirement/enquiry requires `ACTIVE` business) rules in `PRD.md`, `API_CONTRACTS.md`, and `UX_FLOWS.md`. |
| `AUD-014` | HIGH | **FIXED** | Added missing admin, storage/signed-URL, value calculator, knowledge, sample, and lab endpoints to `docs/API_CONTRACTS.md`; added storage/rate-limit settings to `backend/.env.example`, `backend/app/core/config.py`, and `ADR-008`. |
| `AUD-015` | MEDIUM | **FIXED** | Created `docs/MATCHING_SPEC.md` defining $P, Q, V, L, E, S$, Sri Lanka district tiers, unit normalization, and hard eligibility gates. |
| `AUD-016` | MEDIUM | **FIXED** | Unified Circular Value Calculator on functional-unit formula $C_a = (C_m + C_t + C_p + C_q + C_h + C_s)/Y$ across `PRD.md`, `API_CONTRACTS.md`, and `AI_ARCHITECTURE.md`. |
| `AUD-017` | MEDIUM | **PARTIALLY FIXED** | Fixed `src/App.tsx` path; reconciled `frontend/AGENTS.md`, `DEPENDENCIES.md`, `TESTING_STRATEGY.md`, and `frontend-ci.yml` (`npm test --if-present`); adding `Vitest`/UI packages awaits founder decision in `DECISIONS.md`. |
| `AUD-018` | MEDIUM | **FIXED** | `docs/DEVELOPMENT_PLAN.md` established as sole schedule; `REVALORIS_MASTER_REFERENCE.md` archived. |
| `AUD-019` | MEDIUM | **FIXED** | Defined all 24 DB enums in `docs/DATABASE_SCHEMA.md` and state transition matrix in `docs/API_CONTRACTS.md`. |
| `AUD-020` | MEDIUM | **FIXED** | Added missing `businesses`, `material_passports`, and `buyer_requirements` fields to `docs/DATABASE_SCHEMA.md`. |
| `AUD-021` | MEDIUM | **PARTIALLY FIXED** | Added `mypy` to `backend/AGENTS.md`, `Makefile`, `TESTING_STRATEGY.md`, and `backend-ci.yml`; frontend CI runs `npm test --if-present` pending test-runner adoption. |
| `AUD-022` | MEDIUM | **FIXED** | Clarified Docker Postgres (`5432`) + hosted Supabase vs optional `supabase/config.toml` (`54322`) in `README.md` and `docs/ARCHITECTURE.md`. |
| `AUD-023` | MEDIUM | **FIXED** | Synchronized `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `docs/AGENT_REFERENCE_INDEX.md`, `docs/AGENT_TASK_PROMPTS.md`, and `docs/AI_CODING_AGENT_GUIDE.md`. |
| `AUD-024` | LOW | **FIXED** | Consolidated `docs/DEVELOPMENT-WORKFLOW.md` into `docs/CONTRIBUTING.md` and aligned `docs/TEAM-OWNERSHIP.md` references. |
| `AUD-025` | LOW | **FIXED** | Fixed env/path inconsistencies across active docs. |
| `AUD-026` | LOW | **DEFERRED** | Adding a 3rd application profile requires curated, verified references from Founder 1 in `knowledge/sources.json`. |
| `AUD-027` | LOW | **FIXED** | Archived `REVALORIS_MASTER_REFERENCE.md`; created `contracts/ai-application.schema.json`; marked planned artifacts clearly. |
| `AUD-028` | INFO | **FIXED** | Streamlined tool shims and replaced duplicate `backend/app/ai/README.md` content with a concise pointer. |
| `AUD-029` | INFO | **FIXED** | Created `contracts/AGENTS.md` for shared contract governance. |
