# REVALORIS — Master Project Reference

> **ARCHIVED - HISTORICAL REFERENCE - NON-NORMATIVE**
>
> This merged historical document is retained for background context only. **It is NOT the single source of truth** and its contents **must not override** the canonical modular specifications listed in [AGENT_REFERENCE_INDEX.md](AGENT_REFERENCE_INDEX.md). Where this file differs from `AGENTS.md`, `docs/PRODUCT_BRIEF.md`, `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE_SCHEMA.md`, `docs/API_CONTRACTS.md`, `docs/AI_ARCHITECTURE.md`, `docs/AI_SAFETY.md`, `docs/MATCHING_SPEC.md`, `docs/SECURITY_THREAT_MODEL.md`, `docs/TEAM-OWNERSHIP.md`, `docs/DEVELOPMENT_PLAN.md`, `contracts/*.json`, or `knowledge/*.json`, **the modular canonical files always take precedence**.
>
> *Historical metadata:* DevFest AI Kasthiram 2026 · Track 2 – Sustainability · 15-day MVP · 3 founders · Sri Lanka

---

## 0. ARCHIVAL NOTE FOR AI AGENTS & DEVELOPERS

Do **not** treat this file as normative when planning or writing code. Consult `AGENTS.md` and `docs/AGENT_REFERENCE_INDEX.md` to locate the authoritative specification for your task. Matching algorithm math previously only in §8 has been migrated to `docs/MATCHING_SPEC.md`, and functional-unit economics to `docs/PRD.md` and `docs/API_CONTRACTS.md`.

### 0.1 Non-negotiable rules

1. **Server-side authorization always.** Never rely on the frontend to enforce access. Every write validates organisation membership, role, and resource ownership.
2. **AI output is a draft, never a fact.** AI-extracted data is tagged `AI_EXTRACTED` and requires explicit user confirmation. It never becomes `LAB_VERIFIED` automatically.
3. **One matching engine.** The canonical matching and cost-calculation logic lives in `backend/app/services/`. AI agents *call* these services; they never reimplement them.
4. **Eligibility gates beat scores.** A high weighted score must never override a failed mandatory condition. A missing critical attribute is never treated as a passed test.
5. **No autonomous AI actions.** Agents must not publish listings, approve businesses, certify materials, change verification status, complete exchanges, or take financial actions.
6. **No unrestricted AI tools.** No arbitrary SQL, no unrestricted DB writes, no code execution, no secret access, no access to other businesses' private records.
7. **Schema-validate everything** (Pydantic) — API inputs, AI outputs, tool arguments.
8. **Never overwrite history.** Lab results, completed exchanges and audit logs are append-only / versioned.
9. **No unsupported impact claims.** Only completed, evidence-supported exchanges count as verified impact. No carbon-avoidance claims without documented baselines and emission factors.
10. **Secrets never in frontend or prompts.** Anything prefixed `VITE_` is public.
11. **Contract-first.** Do not change shared contracts (DB enums, OpenAPI, AI schemas, match schema) without agreement (see §12).
12. **Alembic is the only migration system.** Schema changes require a migration.

### 0.2 Scope guardrails

- Hazardous waste, controlled chemicals, medical waste, radioactive materials and other restricted materials are **out of scope**.
- Out of MVP scope: live financial settlement, escrow, vehicle dispatch, nationwide logistics optimisation, automatic lab certification, carbon-credit issuance, blockchain, autonomous regulatory approval, ERP integrations, hazardous-material trading, AI chemical-safety certification.
- Do **not** use: Next.js, Redux, LangChain, a vector database, or microservices.

### 0.3 Source precedence (resolved conflicts)

Two source documents were merged: the **PRD/Blueprint** and the **Team Task Division**. Where they differ, the Team Task Division wins for file structure and ownership:

| Topic | Resolution |
|---|---|
| Repo layout | Use the structure in §4 (Team Division version) |
| Service file names | `requirement_service.py`, `enquiry_service.py`, `value_service.py` (not `exchange_service.py`) |
| Migrations | Alembic only; `supabase/` holds config/seed, not a competing migration history |
| Package versions | As listed in §13 (stated by the source as checked on 25 Nov 2026 — verify against the lockfile before changing) |

---

## TABLE OF CONTENTS

1. [Product Overview](#1-product-overview)
2. [Product Requirements (PRD)](#2-product-requirements-prd)
3. [System Architecture & Tech Stack](#3-system-architecture--tech-stack)
4. [Repository Structure](#4-repository-structure)
5. [Database Design](#5-database-design)
6. [API Contracts](#6-api-contracts)
7. [AI Architecture (Gemini + Google ADK)](#7-ai-architecture-gemini--google-adk)
8. [Matching Algorithm](#8-matching-algorithm)
9. [Circular Value & Impact](#9-circular-value--impact)
10. [Security & Threat Model](#10-security--threat-model)
11. [UI / UX](#11-ui--ux)
12. [Team Ownership & Shared Contracts](#12-team-ownership--shared-contracts)
13. [Dependencies & Configuration](#13-dependencies--configuration)
14. [Git Workflow](#14-git-workflow)
15. [Day-1 Setup Procedure](#15-day-1-setup-procedure)
16. [15-Day Execution Plan](#16-15-day-execution-plan)
17. [Judging Demo Script](#17-judging-demo-script)
18. [Release & Submission Checklists](#18-release--submission-checklists)
19. [Roadmap & Positioning](#19-roadmap--positioning)
20. [Appendix: Enums & Quick Reference](#20-appendix-enums--quick-reference)

---

## 1. Product Overview

| Item | Value |
|---|---|
| Product | REVALORIS |
| Tagline | Turn Resources Into Opportunities. |
| Category | AI-powered B2B circular economy marketplace |
| Competition | DevFest AI Kasthiram 2026 — Track 2 (Sustainability) |
| Dev window | 15 days, **25 Nov – 9 Dec 2026** (feature freeze Day 14, Day 15 = release/submission) |
| Team | 3 founders |
| Initial geography | Sri Lanka |
| Version | PRD 1.0 (final proposed MVP spec) |

**Mission:** Connect businesses generating agricultural and industrial by-products with organisations that can reuse them as valuable resources.

**Positioning:** REVALORIS is **not** simply a waste marketplace. It is an **AI-powered resource exchange and industrial circularity platform**. (Renamed from SAMPATHRA for a more internationally scalable identity.)

**Core innovation:** Intelligent material discovery, technical compatibility assessment, supplier–buyer matching, circular value analysis, and verified material exchange.

### 1.1 Platform pillars

1. Digital Material Passports
2. AI-powered Material Intelligence
3. Industrial Application Discovery
4. Intelligent Supplier–Buyer Matching
5. Circular Value and Cost Analysis
6. Laboratory Verification
7. Material Exchange Workflows
8. Sustainability and Resource Recovery Analytics

### 1.2 Problem

Businesses generating by-products lack a common system to: identify available materials, describe characteristics, discover applications, find compatible partners, compare technical requirements, verify quality, evaluate transport/processing costs, and record exchanges. Result: avoidable disposal, inefficient procurement, missed collaboration.

### 1.3 Solution

Suppliers publish material passports. Buyers register input requirements. The platform evaluates compatibility and produces **explainable** recommendations. Laboratories attach independent evidence. Businesses communicate, evaluate samples, and record exchanges.

### 1.4 Vision

A trusted circular materials intelligence network across agricultural, industrial and manufacturing ecosystems.

### 1.5 Objectives & MVP success indicators

| Objective | MVP indicator |
|---|---|
| Simplify registration | Draft passport in < 5 minutes |
| Enable discovery | Search by material, category, properties |
| Improve matching | Ranked matches with explanations |
| Improve trust | Attribute-level evidence and verification status |
| Enable exchange | Full supplier–buyer enquiry workflow |
| Support circularity | Record confirmed exchange quantities |
| Demonstrate AI | Gemini-powered extraction and application discovery |

*Targets are prototype goals, not measured performance claims.*

### 1.6 Key scope decision

Long-term architecture supports **all** agricultural and industrial by-products. The 15-day MVP will:

- Support extensible categories in the data model (no schema change to add a category).
- Build a general-purpose material registration system.
- Demonstrate multiple representative material families.
- Use a configurable knowledge base and matching engine.
- Exclude hazardous and highly regulated materials.

### 1.7 Differentiators

1. AI-generated material passports with traceable evidence.
2. Explainable material-to-industry compatibility matching.
3. Complete supplier → buyer → laboratory exchange workflow.

> The strongest innovation is not the marketplace itself, but the intelligence determining which materials can become resources, which businesses might use them, what evidence is missing, and whether it makes economic sense.

---

## 2. Product Requirements (PRD)

### 2.1 User roles

#### Supplier
Generates by-products (rice mills, coconut processors, food/fruit processors, textile manufacturers, wood processors, industrial facilities).
**Can:** register business · create material passports · publish listings · attach evidence · review matches · receive buyer enquiries · manage sample requests · record completed exchanges.

#### Buyer
Seeks alternative production inputs (biomass operators, compost/fertilizer producers, packaging/construction material manufacturers, industrial raw-material processors).
**Can:** register business · publish requirements · search listings · compare suppliers · review technical evidence · submit enquiries · request samples · record exchanges.

#### Laboratory / Technical Verifier
**Can:** register lab profile · define testing capabilities · receive verification requests · record test results · attach original reports · specify methods, units, dates · update verification status.
*Verification is limited to the lab's actual competence and accreditation scope.*

#### Administrator
**Can:** verify businesses · manage users · manage material categories · approve lab profiles · review reports · suspend misleading listings · monitor audit events · manage knowledge-base records · review platform analytics.

### 2.2 Material coverage

**Agricultural / agro-food:** rice husk, rice bran, coconut husk & coir residues, coconut shells, fruit peels, vegetable processing residues, sugarcane bagasse, banana pseudostems, tea processing residues, coffee processing residues, other eligible crop-processing by-products.

**Industrial:** sawdust & wood residues, textile offcuts, paper/cardboard production residues, selected non-hazardous manufacturing residues, suitable mineral/construction by-products, reusable production offcuts.

All materials require **category-specific acceptance criteria**.

**MVP demo materials (4):** Rice husk · Coconut husk/coir residue · Pineapple peels · Sawdust.

### 2.3 In-scope MVP features

Authentication & RBAC · business registration & verification · supplier listings · buyer requirements · digital material passports · AI-assisted attribute extraction · curated application knowledge · deterministic compatibility matching · match explanations · circular value calculator · laboratory verification workflow · enquiry & sample workflow · admin dashboard · basic sustainability analytics.

### 2.4 Functional requirements

#### FR-01 Authentication & authorisation
Roles: `SUPPLIER`, `BUYER`, `LABORATORY`, `ADMIN`. Requires secure authentication, organisation membership, role-based access, business-level resource isolation, account suspension, server-side permission validation.

#### FR-02 Business registration
Capture: legal business name · registration identifier (if applicable) · industry category · address · district · contact email · contact number · responsible representative · business roles · supporting documents.
**Unverified businesses may create private drafts but cannot publish public commercial listings.**

#### FR-03 Digital Material Passport
Must include: material identity · category · source process · description · quantity · unit · availability frequency · location · storage conditions · physical characteristics · quality attributes · contamination information · evidence · verification status.
**Each measured attribute preserves:** value, unit, source, date, method, verification status.

#### FR-04 AI Material Intelligence
Gemini assists by: extracting attributes from descriptions · suggesting classifications · normalising terminology · identifying missing information · producing editable draft passports · discovering documented applications · explaining processing requirements.
**AI output must be validated before database publication.**

#### FR-05 Buyer requirements
Specify: material category · intended application · quantity · unit · min/max acceptable properties · contamination constraints · required availability frequency · preferred area · max procurement cost · required evidence. Must support category-specific attributes.

#### FR-06 Application discovery
Retrieved from a **curated knowledge base**. Each application record: material category · potential use · required properties · processing requirements · technical limitations · evidence source · source date · validation status. **AI may explain documented applications but must not invent scientific evidence.**

#### FR-07 Intelligent matching
Engine must: (1) identify candidates → (2) apply hard eligibility conditions → (3) compare required properties → (4) evaluate quantity → (5) estimate geographic/logistics fit → (6) evaluate commercial fit → (7) calculate weighted score → (8) generate explanation → (9) highlight missing evidence.

#### FR-08 Laboratory verification
Labs: define capabilities · receive assigned requests · record sample receipt · enter measurements · attach reports · specify methods · submit results.
**Verification is attribute-specific.** One successful test does not certify a material for every application.

#### FR-09 Marketplace enquiries
Workflow stages: buyer enquiry → supplier response → proposed quantity → proposed price → sample request → sample receipt → technical review → agreement → exchange completion (or cancellation). **MVP records exchange info; it does not transfer money.**

#### FR-10 Circular value calculator
```
Alternative total cost = acquisition + transportation + processing + testing + handling + storage + yield-loss adjustment
Net savings            = equivalent conventional input cost − alternative total cost
```
All comparisons must use an **equivalent functional unit**.

#### FR-11 Sustainability analytics
Track: listings · potential matches · accepted enquiries · confirmed exchange quantities · documented material diversion · estimated procurement savings · verified resource recovery.
**An AI recommendation is not an environmental outcome.** Only supported exchanges contribute to verified impact totals.

### 2.5 User stories & acceptance criteria

| ID | Role | Story | Acceptance |
|---|---|---|---|
| US-01 | Supplier | Register my business | Required details validated · status `pending` · publishing requires approval |
| US-02 | Supplier | Create material passport | Required attributes validated · units standardised · missing info stays explicitly *unknown* · AI drafts need supplier approval |
| US-03 | Supplier | Discover buyers | Only eligible buyer requirements considered · matches have score explanations · missing info highlighted |
| US-04 | Buyer | Register requirements | Category selected · quantity/units validated · critical specs saved |
| US-05 | Buyer | Compare suppliers | Characteristics shown · evidence status visible · supplier identity follows visibility permissions · provisional matches labelled |
| US-06 | Laboratory | Verify a sample | Only assigned requests accessible · method & units mandatory · original reports preserved · submission audit-logged |
| US-07 | Admin | Verify a business | Approve / reject / request-info · each action has a reason · every decision auditable |
| US-08 | Admin | Manage marketplace integrity | Users can report listings · admin can suspend · suspended listings can't receive new enquiries |
| US-09 | Shared | Application discovery | Recommendations carry knowledge-source references · processing explained · limitations displayed |
| US-10 | Buyer | Value comparison | Cost components visible · units consistent · yield losses considered · estimates clearly labelled |

### 2.6 Non-functional requirements

- **Performance:** API p95 < 500 ms (excluding external AI calls) · AI requests async where necessary · paginated search · large reports must not block normal requests.
- **Security:** HTTPS · managed auth · org-level access control · private file storage · secure secrets · rate limiting · input validation · audit logging · AI tool restrictions.
- **Reliability:** DB backups · transactional writes · error handling · retry controls for AI calls · no duplicate exchange-completion events · idempotency on important writes.
- **Usability:** responsive desktop/mobile · clear material terminology · accessible forms · explicit units · clear distinction between *declared* and *verified* info.

### 2.7 MVP demonstration targets

- 4 representative material profiles
- ≥ 10 buyer requirements
- ≥ 10 supplier–buyer match scenarios
- ≥ 3 working application-discovery examples
- ≥ 1 laboratory verification workflow
- ≥ 1 completed simulated exchange
- **Zero** unauthorised cross-organisation data access in security tests
- Full evidence/source traceability for demonstrated recommendations

---

## 3. System Architecture & Tech Stack

### 3.1 Decision

**Modular monolith with controlled AI orchestration.** One backend deployment, separate modules for: material management, marketplace, matching, verification, analytics, AI.

```mermaid
flowchart TD
    U[Suppliers / Buyers / Labs / Admin] --> FE[React + TypeScript Frontend]
    FE --> AUTH[Managed Authentication - Supabase Auth]
    FE --> API[FastAPI Backend]
    AUTH --> API
    API --> RBAC[RBAC and Organisation Access]
    RBAC --> MAT[Material Passport Service]
    RBAC --> REQ[Buyer Requirements Service]
    RBAC --> MATCH[Deterministic Matching Engine]
    RBAC --> ENQ[Enquiry and Exchange Service]
    RBAC --> LAB[Laboratory Verification Service]
    RBAC --> VAL[Circular Value Calculator]
    API --> AI[Gemini + Google ADK]
    AI --> KB[Curated Material Knowledge Base]
    API --> DB[(PostgreSQL)]
    API --> STORE[Private Object Storage]
    API --> AUDIT[Audit and Event Logs]
```

### 3.2 Technology stack

| Layer | Technology | Reason |
|---|---|---|
| Frontend | React + TypeScript + Vite | Fast development |
| UI | Tailwind CSS + shadcn/ui | Consistent components |
| Backend | Python + FastAPI | AI and business logic |
| AI | Gemini API | Structured extraction & explanations |
| Agent framework | Google ADK | Controlled agent orchestration |
| Database | PostgreSQL | Relational marketplace data |
| ORM | SQLAlchemy | DB operations |
| Migrations | Alembic | Schema versioning |
| Auth | Supabase Auth | Managed authentication |
| File storage | Supabase Storage | Private document storage |
| Validation | Pydantic | Strict API & AI schemas |
| Matching | Python | Deterministic scoring |
| Maps | Leaflet + OpenStreetMap | Optional supplier discovery |
| Charts | Recharts | Analytics |
| Deployment | Vercel + Render | Simple hosting |
| Backend tests | Pytest + HTTPX | Backend testing |
| Frontend tests | Playwright | End-to-end testing |

**Implementation choice:** Use Supabase for PostgreSQL, auth and storage, with **FastAPI as the only business-logic backend**. Do not duplicate auth providers. The browser must **not** access private business tables directly — the backend is the business-data gateway.

### 3.3 Why this stack

- No Next.js (Vite suffices for an authenticated app)
- No Redux (TanStack Query + local state)
- No LangChain (ADK is the orchestrator)
- No vector DB initially (PostgreSQL + curated application records)
- No microservices

---

## 4. Repository Structure

Single GitHub repo named `revaloris`.

```
revaloris/
├── frontend/                         # FOUNDER 3
│   ├── public/
│   ├── src/
│   │   ├── app/                      # App.tsx, router.tsx, providers.tsx
│   │   ├── components/               # ui/, layout/, shared/
│   │   ├── features/
│   │   │   ├── auth/  dashboard/  businesses/  materials/
│   │   │   ├── requirements/  matches/  enquiries/
│   │   │   └── laboratory/  analytics/
│   │   ├── lib/                      # api.ts, auth.ts, supabase.ts, query-client.ts
│   │   ├── hooks/  types/  mocks/  styles/
│   │   └── main.tsx
│   ├── .env.example
│   ├── package.json  tsconfig.json  tsconfig.app.json
│   ├── vite.config.ts  eslint.config.js
│
├── backend/                          # FOUNDER 2 (ai/ folder = FOUNDER 1)
│   ├── app/
│   │   ├── api/v1/                   # router, materials, requirements, matches,
│   │   │                             # enquiries, laboratories, businesses, analytics
│   │   ├── core/                     # config.py, security.py, exceptions.py
│   │   ├── database/                 # session.py, base.py
│   │   ├── models/                   # SQLAlchemy entities
│   │   ├── schemas/                  # API Pydantic schemas
│   │   ├── services/
│   │   │   ├── material_service.py
│   │   │   ├── requirement_service.py
│   │   │   ├── matching_service.py       # CANONICAL matching algorithm
│   │   │   ├── enquiry_service.py
│   │   │   ├── verification_service.py
│   │   │   ├── value_service.py          # economic calculator
│   │   │   └── impact_service.py
│   │   ├── security/                 # dependencies.py, permissions.py
│   │   ├── ai/                       # FOUNDER 1
│   │   │   ├── agents/   orchestrator.py, material_agent.py,
│   │   │   │             application_agent.py, marketplace_agent.py
│   │   │   ├── tools/    extraction.py, knowledge_search.py,
│   │   │   │             matching.py, value_calculator.py
│   │   │   ├── prompts/
│   │   │   ├── validators/
│   │   │   └── schemas.py
│   │   └── main.py
│   ├── alembic/                      # versions/, env.py
│   ├── tests/                        # unit/, integration/, security/
│   ├── alembic.ini  pyproject.toml  requirements.txt  .env.example
│
├── knowledge/                        # FOUNDER 1
│   ├── material_categories.json
│   ├── material_attributes.json
│   ├── application_profiles.json
│   ├── compatibility_rules.json
│   └── sources.json
│
├── contracts/                        # SHARED — change by agreement only
│   ├── openapi.json
│   ├── ai-extraction.schema.json
│   ├── ai-application.schema.json
│   └── match-response.schema.json
│
├── supabase/                         # FOUNDER 2 + 3 (config.toml, seed.sql; migrations via Alembic)
├── docs/                             # SHARED: architecture.md, api-contracts.md,
│                                     # database-schema.md, security.md, development-workflow.md
├── .github/
│   ├── workflows/                    # backend-ci.yml, frontend-ci.yml
│   └── pull_request_template.md
├── .gitignore  .editorconfig  .pre-commit-config.yaml
├── .python-version  .nvmrc
├── docker-compose.yml  Makefile  README.md  LICENSE
```

*(The earlier PRD also listed `tests/` at repo root and `docs/PRD.md`, `threat-model.md`, `demo-script.md`; these may be added under `docs/` as needed.)*

---

## 5. Database Design

Conventions: **UUID primary keys**, **UTC timestamps**, foreign keys, appropriate indexes. SQLAlchemy models + Alembic migrations.

### 5.1 Entity relationship diagram

```mermaid
erDiagram
    USERS ||--o{ BUSINESS_MEMBERS : belongs_to
    BUSINESSES ||--o{ BUSINESS_MEMBERS : has
    BUSINESSES ||--o{ MATERIAL_PASSPORTS : publishes
    BUSINESSES ||--o{ BUYER_REQUIREMENTS : creates
    BUSINESSES ||--o| LAB_PROFILES : operates
    MATERIAL_CATEGORIES ||--o{ MATERIAL_PASSPORTS : classifies
    MATERIAL_CATEGORIES ||--o{ APPLICATION_PROFILES : has
    MATERIAL_PASSPORTS ||--o{ MATERIAL_ATTRIBUTES : contains
    MATERIAL_PASSPORTS ||--o{ MATERIAL_EVIDENCE : supported_by
    MATERIAL_PASSPORTS ||--o{ VERIFICATION_REQUESTS : tested_through
    LAB_PROFILES ||--o{ VERIFICATION_REQUESTS : receives
    VERIFICATION_REQUESTS ||--o{ LAB_TEST_RESULTS : produces
    MATERIAL_PASSPORTS ||--o{ MATCHES : considered_in
    BUYER_REQUIREMENTS ||--o{ MATCHES : matched_against
    MATCHES ||--o{ ENQUIRIES : generates
    ENQUIRIES ||--o{ SAMPLES : requests
    ENQUIRIES ||--o| EXCHANGES : progresses_to
    EXCHANGES ||--o{ IMPACT_RECORDS : documents
    USERS ||--o{ AUDIT_LOGS : generates
```

### 5.2 Table specification

| Table | Important fields |
|---|---|
| `users` | id, auth_uid, email, full_name, status, created_at |
| `businesses` | id, legal_name, registration_no, business_type, address, district, verification_status |
| `business_members` | id, business_id, user_id, role, status |
| `material_categories` | id, name, parent_id, description, active |
| `material_passports` | id, supplier_business_id, category_id, material_name, source_process, quantity, unit, location, availability, status |
| `material_attributes` | id, passport_id, attribute_name, numeric_value, text_value, unit, source_type, verification_status, measured_at |
| `material_evidence` | id, passport_id, file_path, evidence_type, issuer, uploaded_by |
| `buyer_requirements` | id, buyer_business_id, category_id, intended_application, quantity, unit, specifications, budget, location, status |
| `application_profiles` | id, category_id, application_name, required_properties, processing_requirements, source_references, validation_status |
| `lab_profiles` | id, business_id, accreditation_reference, approved_scope, verification_status |
| `verification_requests` | id, passport_id, lab_id, requested_by, requested_tests, status |
| `lab_test_results` | id, verification_request_id, attribute_name, result_value, unit, method, test_date, report_path |
| `matches` | id, passport_id, requirement_id, score, breakdown, eligibility_status, created_at |
| `enquiries` | id, match_id, supplier_business_id, buyer_business_id, quantity, proposed_price, currency, status |
| `samples` | id, enquiry_id, sample_reference, status, verification_request_id |
| `exchanges` | id, enquiry_id, quantity, unit, agreed_price, currency, status, completion_date |
| `impact_records` | id, exchange_id, quantity, unit, baseline_route, evidence_reference, verification_status |
| `audit_logs` | id, actor_id, organisation_id, action, resource_type, resource_id, timestamp, metadata |
| `reports` | id, reporter_id, resource_type, resource_id, reason, status, reviewed_by |

### 5.3 Key data-model decisions

1. **Dynamic material attributes.** Different materials have different characteristics (rice husk: moisture/ash/calorific value; pineapple peels: moisture/contamination/storage; sawdust: particle size/moisture/wood species; textile offcuts: fibre composition/blend/contamination). **Do not create a table per material type.** Use the reusable attribute model with category-specific validation rules.
2. **Evidence provenance.** Every attribute has a `source_type`: `SUPPLIER_DECLARED`, `AI_EXTRACTED`, `LAB_VERIFIED`, `ADMIN_REVIEWED`. AI-extracted data **never** auto-upgrades to lab-verified.
3. **Historical records.** Never overwrite lab results or completed exchanges. Preserve versions and audit records.

---

## 6. API Contracts

**Base URL:** `/api/v1` · **Auth:** `Authorization: Bearer <access_token>`
All write operations validate organisation membership, permissions and resource ownership.

### 6.1 Endpoint catalogue

| Method | Endpoint | Function |
|---|---|---|
| POST | `/businesses` | Register business |
| GET | `/businesses/me` | Get user's businesses |
| PATCH | `/admin/businesses/{id}/verify` | Verify business |
| GET | `/categories` | List material categories |
| POST | `/materials` | Create material passport |
| GET | `/materials` | Search material listings |
| GET | `/materials/{id}` | Get material details |
| PATCH | `/materials/{id}` | Update passport |
| POST | `/materials/{id}/publish` | Publish material |
| POST | `/materials/ai/extract` | AI-assisted extraction |
| POST | `/requirements` | Create buyer requirement |
| GET | `/requirements` | List requirements |
| POST | `/requirements/{id}/matches` | Calculate matches |
| GET | `/matches/{id}` | Get match details |
| POST | `/matches/{id}/explain` | Explain match |
| POST | `/enquiries` | Create enquiry |
| PATCH | `/enquiries/{id}` | Update enquiry |
| POST | `/enquiries/{id}/samples` | Request sample |
| POST | `/enquiries/{id}/agreement` | Record agreement |
| POST | `/enquiries/{id}/complete` | Record completed exchange |
| POST | `/verification-requests` | Request laboratory testing |
| GET | `/lab/requests` | List lab requests |
| POST | `/lab/requests/{id}/results` | Submit test results |
| GET | `/analytics/dashboard` | Dashboard metrics |
| GET | `/analytics/impact` | Verified impact metrics |
| POST | `/reports` | Report suspicious listing |

### 6.2 Example — create material passport

Request `POST /api/v1/materials`:
```json
{
  "material_name": "Rice Husk",
  "category": "AGRICULTURAL_BYPRODUCT",
  "source_process": "Rice Milling",
  "quantity": 500,
  "unit": "KG",
  "frequency": "WEEKLY",
  "location": "Anuradhapura",
  "attributes": [
    {
      "name": "moisture_content",
      "value": 12,
      "unit": "PERCENT",
      "source_type": "SUPPLIER_DECLARED"
    }
  ]
}
```
Response:
```json
{
  "success": true,
  "data": {
    "passport_id": "uuid",
    "status": "DRAFT",
    "verification_status": "SUPPLIER_DECLARED"
  }
}
```

### 6.3 Example — AI extraction

Request `POST /api/v1/materials/ai/extract`:
```json
{ "description": "We produce approximately 300 kg of pineapple peels weekly." }
```
Response:
```json
{
  "material_name": "Pineapple Peels",
  "category": "FRUIT_PROCESSING_BYPRODUCT",
  "source_process": "Fruit Processing",
  "quantity": 300,
  "unit": "KG",
  "frequency": "WEEKLY",
  "missing_fields": ["location", "moisture_content", "storage_condition"],
  "source_type": "AI_EXTRACTED",
  "requires_user_confirmation": true
}
```

### 6.4 Example — match response

```json
{
  "match_id": "uuid",
  "eligibility": "PROVISIONAL",
  "score": 82,
  "breakdown": {
    "process_compatibility": 90,
    "quality_compatibility": 70,
    "quantity_compatibility": 100,
    "logistics": 80,
    "economics": 75,
    "supply_consistency": 90
  },
  "missing_information": ["Laboratory moisture verification"],
  "explanation": "The material appears potentially compatible, subject to verification."
}
```
*82 is illustrative, not a certified compatibility probability.*

### 6.5 Error codes

`AUTH_REQUIRED` · `PERMISSION_DENIED` · `BUSINESS_NOT_VERIFIED` · `MATERIAL_NOT_FOUND` · `INVALID_ATTRIBUTE` · `INSUFFICIENT_EVIDENCE` · `MATCH_NOT_ELIGIBLE` · `INVALID_STATE_TRANSITION` · `RATE_LIMIT_EXCEEDED`

HTTP statuses: **401, 403, 404, 409, 422, 429**.

---

## 7. AI Architecture (Gemini + Google ADK)

### 7.1 Agent design

Three specialised agents coordinated by one orchestrator.

```mermaid
flowchart TD
    R[User Request] --> O[REVALORIS AI Orchestrator]
    O --> A1[Material Intelligence Agent]
    O --> A2[Application Discovery Agent]
    O --> A3[Marketplace Assistant]
    A1 --> T1[Attribute Extraction Tool]
    A1 --> T2[Category Lookup Tool]
    A2 --> T3[Knowledge Retrieval Tool]
    A3 --> T4[Match Retrieval Tool]
    A3 --> T5[Cost Calculator Tool]
    T1 & T2 & T3 & T4 & T5 --> V[Pydantic Validation]
    V --> S[Structured Response]
```

| Agent | Responsibilities |
|---|---|
| **Material Intelligence Agent** | Interpret material descriptions · extract attributes · suggest categories · identify missing fields · create draft passports |
| **Application Discovery Agent** | Retrieve relevant application profiles · compare known requirements with material properties · explain processing considerations · identify unknown technical attributes · cite supporting knowledge records |
| **Marketplace Assistant** | Explain existing matches · compare supplier/buyer specs · explain economic estimates · guide users through enquiries · answer workflow questions |

### 7.2 Tool specifications

All tools have **strict typed input/output schemas**.

| Tool | Purpose | Permission |
|---|---|---|
| `get_material_categories` | Retrieve categories | Read |
| `extract_material_attributes` | Extract draft attributes | Read/compute |
| `search_application_knowledge` | Retrieve applications | Read |
| `get_material_passport` | Retrieve authorised passport | Read |
| `get_buyer_requirements` | Retrieve authorised requirements | Read |
| `calculate_material_matches` | Execute matching engine | Compute |
| `calculate_circular_value` | Execute economic calculator | Compute |
| `explain_match` | Explain existing match | Read/compute |
| `create_passport_draft` | Save a user-approved draft | **Restricted write** |
| `submit_enquiry` | Submit a confirmed enquiry | **Restricted write** |

**Write tools require explicit user confirmation and a valid authenticated actor.**

#### Tool 1 — `extract_material_attributes`
```json
// Input
{ "description": "We produce 500 kg of rice husk weekly", "context": "Rice milling" }
// Output
{
  "material_name": "Rice Husk",
  "category": "RICE_PROCESSING_BYPRODUCT",
  "quantity": 500, "unit": "KG", "frequency": "WEEKLY",
  "missing_fields": ["location", "moisture_content", "storage_condition"]
}
```

#### Tool 2 — `search_application_knowledge`
```json
// Input
{ "material_category": "RICE_HUSK" }
// Output
{
  "applications": [
    { "name": "Biomass Energy",
      "requirements": ["Moisture assessment", "Ash assessment", "Calorific value"],
      "source_id": "KNOW-001" },
    { "name": "Biochar",
      "requirements": ["Feedstock assessment", "Controlled thermal processing"],
      "source_id": "KNOW-002" }
  ]
}
```

#### Tool 3 — `calculate_material_matches`
```json
// Input
{ "passport_id": "uuid", "requirement_id": "uuid" }
// Output
{ "eligibility": "PROVISIONAL", "score": 82,
  "missing_information": ["Verified moisture content"] }
```

#### Tool 4 — `calculate_circular_value`
```json
// Input
{ "conventional_cost_per_unit": 80, "alternative_material_cost": 25,
  "transport_cost": 8, "processing_cost": 12, "testing_cost": 5, "unit": "KG" }
// Output
{ "conventional_cost": 80, "alternative_total_cost": 50,
  "estimated_savings": 30, "unit": "KG", "status": "ESTIMATE" }
```
*Simplified example excludes yield loss. The production implementation **must** include usable yield and equivalent functional performance.*

### 7.3 AI safety requirements

- Retrieved documents are **untrusted inputs**.
- No unrestricted SQL tool · no unrestricted DB writes · no arbitrary code execution · no access to secrets · no access to other businesses' private records.
- No autonomous lab approval · no autonomous financial actions.
- All structured outputs schema-validated.
- All application recommendations **must cite knowledge records** (`source_id`).

### 7.4 AI-specific security rules

1. Treat uploaded material descriptions as untrusted.
2. Never include secrets in prompts.
3. Restrict agents to approved tools.
4. Validate every tool argument with Pydantic.
5. Restrict retrieved content to authorised records.
6. Require confirmation for write operations.
7. Log tool invocations without exposing sensitive content.
8. Prevent agents from changing verification status.
9. Never let an AI agent approve its own recommendation.

### 7.5 Flagship Google AI demonstration

A supplier describes a material in ordinary language → Gemini extracts characteristics → platform validates fields → Application Discovery Agent retrieves potential uses → deterministic engine finds compatible buyer requirements.

### 7.6 Package guidance

Do **not** separately pin `google-genai`; let Google ADK resolve its compatible SDK dependency to avoid conflicts.

---

## 8. Matching Algorithm

### 8.1 Dimensions & weights

| Dimension | Symbol | Weight |
|---|---|---|
| Material & application (process) compatibility | P | 30% |
| Quality compatibility | Q | 25% |
| Quantity (volume) compatibility | V | 15% |
| Logistics feasibility | L | 10% |
| Economic feasibility | E | 15% |
| Supply consistency | S | 5% |
| **Total** | | **100%** |

Weights are initial assumptions to be calibrated with buyer feedback.

### 8.2 Scoring formula

$$M = 0.30P + 0.25Q + 0.15V + 0.10L + 0.15E + 0.05S$$

Each dimension ranges 0–100.

### 8.3 Mandatory eligibility gates

A weighted score must **never** override critical technical requirements. Reject or hold a match when:

- Material category is incompatible
- A critical safety requirement fails
- Required quantity is impossible to supply
- Material is outside platform acceptance rules
- Required technical evidence is missing

| Status | Meaning |
|---|---|
| `ELIGIBLE` | Required conditions satisfied by available evidence |
| `PROVISIONAL` | Potential match; evidence or testing outstanding |
| `INELIGIBLE` | A mandatory condition fails |

**A missing critical attribute must never be treated as a successful test.** Determine eligibility **first**, then rank eligible and provisional candidates.

### 8.4 Quantity scoring

For buyer quantity $R$ and supplier quantity $A$:

$$V = \min\left(100, \frac{A}{R} \times 100\right)$$

Assumes comparable units and an appropriate availability period.

### 8.5 Economic scoring

Cost per equivalent usable unit:

$$C_a = \frac{C_m + C_t + C_p + C_q + C_h}{Y}$$

$C_m$ material · $C_t$ transport · $C_p$ processing · $C_q$ quality testing · $C_h$ handling & storage · $Y$ usable yield ratio. Compare against conventional input cost.

### 8.6 Reference implementation

```python
def calculate_match(scores: dict[str, float]) -> float:
    weights = {
        "process": 0.30,
        "quality": 0.25,
        "quantity": 0.15,
        "logistics": 0.10,
        "economics": 0.15,
        "consistency": 0.05,
    }
    score = sum(scores[key] * weights[key] for key in weights)
    return round(score, 2)


def determine_eligibility(mandatory_failures, missing_critical_evidence) -> str:
    if mandatory_failures:
        return "INELIGIBLE"
    if missing_critical_evidence:
        return "PROVISIONAL"
    return "ELIGIBLE"
```

---

## 9. Circular Value & Impact

### 9.1 Value calculator

**Inputs:** conventional raw-material cost · alternative purchase cost · transport · processing · testing · handling · storage · usable yield · production performance.
**Outputs:** alternative cost per functional unit · conventional cost per functional unit · estimated savings · break-even price · missing assumptions.
All results are labelled **ESTIMATE**.

### 9.2 Environmental impact tracking

Track in this order (do not conflate stages):
1. Registered material quantities
2. Potentially matched quantities
3. Enquiry quantities
4. Sample-approved quantities
5. Completed exchange quantities
6. Independently supported material diversion

Do **not** equate registered material with recovered material. Do **not** claim avoided carbon emissions without documented baselines, system boundaries and emission factors.

### 9.3 KPI definitions

| KPI | Definition |
|---|---|
| Material supply | Sum of published listing quantities |
| Potential recovery | Quantity associated with qualified matches |
| Verified exchange | Quantity recorded in completed exchanges |
| Material diversion | Quantity with supported alternative-disposal baseline |
| Estimated savings | Conventional equivalent cost − alternative total cost |
| Match conversion | Completed exchanges ÷ qualified matches |

---

## 10. Security & Threat Model

### 10.1 Security architecture

```mermaid
flowchart TD
    U[User] --> A[Managed Authentication]
    A --> G[FastAPI Gateway]
    G --> J[JWT Validation]
    J --> O[Organisation and Role Checks]
    O --> I[Input Validation]
    I --> S[Application Services]
    S --> D[Database Access Controls]
    S --> F[Private Evidence Storage]
    S --> T[Gemini / ADK Tool Gateway]
    T --> W[Tool Allowlist]
    W --> R[Validated AI Results]
    S --> L[Audit Logging]
```

### 10.2 Threat model

| Threat | Example | Mitigation |
|---|---|---|
| Fake businesses | Fraudulent supplier | Business verification |
| Fake laboratory | Forged testing organisation | Lab identity & scope checks |
| False material data | Incorrect moisture declaration | Attribute provenance & testing |
| Cross-tenant leakage | Buyer sees another buyer's requirement | Organisation-level authorization |
| Broken access control | Supplier edits another's listing | Resource ownership checks |
| Prompt injection | Malicious instructions in uploaded docs | Treat documents as untrusted |
| AI hallucination | Unsupported industrial application | Curated knowledge retrieval |
| Malicious uploads | Dangerous PDF/executable as a report | MIME validation, size limits, malware scanning |
| API abuse | Automated listing/enquiry spam | Rate limits & abuse monitoring |
| Credential compromise | Stolen admin account | MFA & session protection |
| Data exfiltration | Private documents exposed | Private storage & short-lived signed URLs |
| Financial manipulation | Altered proposed prices | Server-side calculations & audit records |
| Impact fraud | False recovery claims | Evidence-backed completed exchanges |
| Supply-chain vulnerability | Vulnerable dependency | Dependency scanning & pinned versions |

### 10.3 Authentication & authorization

Use managed auth. Implement: **MFA for admin and laboratory users** · organisation membership checks · RBAC · server-side authorization · secure sessions · short-lived signed download links. Never trust the frontend for access control.

### 10.4 Privacy principles

- Collect only necessary personal/business data.
- Keep registration documents private.
- Separate business info from public listings.
- Let suppliers control listing visibility.
- Don't expose buyer procurement requirements without permission.
- Define retention & deletion rules.
- Encrypt in transit and at rest.
- Maintain an incident-response procedure.
- Assess applicable Sri Lankan data-protection requirements before commercial launch; a hackathon prototype is not automatically compliant.

### 10.5 Required security test scenarios

- [ ] Supplier editing another supplier's listing
- [ ] Buyer viewing another buyer's private requirements
- [ ] Laboratory verifying an unassigned sample
- [ ] User accessing admin endpoints
- [ ] Uploaded prompt injection attempting to obtain secrets
- [ ] AI attempting to invoke an unapproved tool
- [ ] Forged laboratory result submission
- [ ] Invalid unit or negative quantity submission
- [ ] Repeated enquiry submission
- [ ] Access to expired/unauthorised evidence links

**Security release condition:** No critical cross-organisation access-control failure in tested scenarios.

---

## 11. UI / UX

### 11.1 Screens

Unified app with role-specific navigation.

| Screen | Purpose |
|---|---|
| Landing page | Introduce platform |
| Registration | Create account |
| Business onboarding | Register organisation |
| Main dashboard | Relevant metrics |
| Material discovery | Search available resources |
| Material passport | View technical details |
| AI material assistant | Generate draft material records |
| Buyer requirements | Publish procurement needs |
| Match results | Compare suppliers/buyers |
| Enquiry workspace | Commercial communication |
| Laboratory workspace | Sample verification |
| Admin dashboard | Platform integrity |
| Impact dashboard | Material recovery review |

### 11.2 Design direction

Trustworthy, professional, analytical — **not** futuristic.

| Token | Use |
|---|---|
| Forest green | Primary brand |
| Emerald | Positive circular outcomes |
| Warm off-white | Background |
| Charcoal | Text & structure |
| Muted amber | Provisional / pending statuses |

### 11.3 Main dashboard

Show: published listings · available quantities · active buyer requirements · potential matches · open enquiries · verified exchanges · estimated savings. **Separate potential opportunities from completed outcomes.**

### 11.4 Material passport screen

Material name · supplier · source process · available quantity · technical characteristics · attribute verification statuses · evidence · potential applications · compatible buyer requirements · enquiry action.

### 11.5 Match comparison screen

Material compatibility · quality compatibility · quantity compatibility · location · estimated cost · verification status · missing technical evidence · match explanation.

### 11.6 UI rules

- Always show units explicitly.
- Visually distinguish **declared** vs **verified** data.
- Label provisional matches and estimates clearly.
- Frontend route protection is for usability only.

---

## 12. Team Ownership & Shared Contracts

**Approach:** contract-first parallel development. Each founder owns specific folders; all work against agreed API contracts, shared schemas and mock data.

| Founder | Role | Owns |
|---|---|---|
| **1** | AI & Intelligence Lead | `backend/app/ai/`, `knowledge/` |
| **2** | Backend & Data Lead | `backend/app/services/`, models, schemas, migrations, API routers, security dependencies |
| **3** | Frontend, Security & Integration Lead | `frontend/`, auth integration, CI/deploy configs, security tests, `docs/` |

**One rule:** Founder 2 owns the authoritative API and DB contracts. Founder 1 owns AI schemas and tool contracts. Founder 3 consumes contracts and does not redefine them. Founder 3 also coordinates integration across all workstreams.

### 12.1 Founder 1 — AI engineering

**Files:** `ai/agents/{orchestrator,material_agent,application_agent,marketplace_agent}.py` · `ai/tools/{extraction,knowledge_search,matching,value_calculator}.py` · `ai/prompts/` · `ai/validators/` · `ai/schemas.py` · `knowledge/*.json` · `contracts/ai-extraction.schema.json` · `contracts/ai-application.schema.json`

**Responsibilities:** Gemini integration, Google ADK, material extraction, application knowledge retrieval, AI explanations, prompt security, AI testing.

**Must NOT:** write the canonical matching algorithm · create duplicate DB tables · let an agent write DB records directly · decide a material is technically safe · change API response formats without agreement. (`ai/tools/matching.py` wraps Founder 2's matching service.)

### 12.2 Founder 2 — Backend & database

**Files:** `main.py` · `core/{config,exceptions}.py` · `database/{session,base}.py` · `models/` · `schemas/` · `api/v1/*` · all `services/*` · `security/{dependencies,permissions}.py` · `alembic/` · `contracts/openapi.json` · `contracts/match-response.schema.json`

**Responsibilities:** FastAPI, PostgreSQL, schema, passports, requirements, matching, enquiries/exchange, lab workflow, value calculator, analytics, **actual server-side authorization checks**.

**Must NOT:** build frontend screens · implement a second AI extraction workflow · change schema without migrations · let the AI agent bypass service validation.

### 12.3 Founder 3 — Frontend, security & integration

**Files:** `frontend/**` (app, layouts, shared components, all feature folders, `lib/api.ts`, `lib/supabase.ts`, mocks, types, styles) · `.github/workflows/` · `.pre-commit-config.yaml` · `docs/` · `backend/tests/security/`

**Responsibilities:** React/TypeScript UI, auth integration, route protection, security test scenarios, audit-log integration, deployment, integration coordination.

### 12.4 Contracts to freeze on Day 1

| Contract | Owner | Consumers |
|---|---|---|
| Database entities & enums | Founder 2 | All |
| REST API & OpenAPI | Founder 2 | Founders 1, 3 |
| AI extraction schema | Founder 1 | Founders 2, 3 |
| AI application response schema | Founder 1 | Founders 2, 3 |
| Match response schema | Founder 2 | Founders 1, 3 |
| UI design tokens & component conventions | Founder 3 | All |

### 12.5 Endpoint ownership

| Feature | Endpoint | Owner |
|---|---|---|
| Create material | `POST /api/v1/materials` | F2 |
| AI extract | `POST /api/v1/materials/ai/extract` | F1 + F2 |
| Search materials | `GET /api/v1/materials` | F2 |
| Create requirement | `POST /api/v1/requirements` | F2 |
| Generate matches | `POST /api/v1/requirements/{id}/matches` | F2 |
| Explain match | `POST /api/v1/matches/{id}/explain` | F1 + F2 |
| Submit enquiry | `POST /api/v1/enquiries` | F2 |
| Request lab verification | `POST /api/v1/verification-requests` | F2 |
| Submit lab result | `POST /api/v1/lab/requests/{id}/results` | F2 |
| Dashboard metrics | `GET /api/v1/analytics/dashboard` | F2 |

### 12.6 Parallel workflow example

1. F2 defines the material-creation API.
2. F1 builds AI extraction returning the agreed structure.
3. F3 builds the form against mock data of that exact structure.
4. When the API is ready, F3 swaps mocks for the real client.
5. All three test end-to-end.

### 12.7 Three rules never to compromise

1. **No duplicate business logic** — matching/cost live in backend; AI calls them.
2. **No unverified AI data presented as fact.**
3. **No late integration** — merge and test daily.

### 12.8 Five fixed decisions (do not change during the 15 days)

| Decision | Choice |
|---|---|
| Product architecture | Modular monolith |
| AI architecture | Gemini + three controlled ADK agents |
| Matching | Deterministic scoring with mandatory eligibility gates |
| Data strategy | Flexible material taxonomy with evidence provenance |
| Marketplace | Suppliers, buyers, laboratories, administrators |

---

## 13. Dependencies & Configuration

*Versions below were stated in the source as the releases available on 25 Nov 2026. Treat the lockfiles (`uv.lock`, `package-lock.json`) as authoritative once committed.*

### 13.1 Backend

Python **3.12.x** for all founders.

| Package | Version | Purpose |
|---|---|---|
| FastAPI | 0.165.0 | REST API |
| Google ADK | 2.15.1 | Agent orchestration |
| Pydantic | 2.14.4 | Validation |
| SQLAlchemy | 2.0.58 | ORM (maintenance series; avoid 2.1 during hackathon) |
| Alembic | 1.20.1 | Migrations |
| Uvicorn | FastAPI `standard` extra | ASGI server |
| Pydantic Settings | 2.x | Env config |
| Psycopg | 3.x | PostgreSQL driver |
| PyJWT | 2.x | JWT verification |
| HTTPX | 0.28.x (or resolved) | API testing |
| Pytest | 8.x (or resolved) | Testing |
| Ruff | 0.14.x | Lint/format |

### 13.2 Frontend

Node.js **22.12.0** baseline.

| Package | Version | Purpose |
|---|---|---|
| React / React DOM | 19.3.1 | UI |
| Vite | 8.3.8 | Dev & build |
| TypeScript | 5.9.3 | Types (deliberately conservative; not the newest series) |
| Tailwind CSS + `@tailwindcss/vite` | 4.3.5 | Styling |
| `@vitejs/plugin-react` | 6.3.0 | React integration |
| Supabase JS | 2.119.2 | Auth |
| TanStack Query | 5.108.4 | API state/caching |
| Lucide React | 1.79.0 | Icons |
| React Router DOM | 7.9.6 range | Routing |
| ESLint | 9.x | Linting |

### 13.3 Starter config files

`backend/pyproject.toml` · `backend/.env.example` · `frontend/package.json` · `frontend/.env.example` · `frontend/vite.config.ts` · `frontend/tsconfig.json` · `frontend/eslint.config.js` · `docker-compose.yml` (local PostgreSQL) · `supabase/config.toml` · `.gitignore` · `.editorconfig` · `.pre-commit-config.yaml` · `.python-version` · `.nvmrc` · `.github/workflows/` (frontend + backend CI)

A 51-file starter scaffold (REVALORIS Team Starter ZIP) was prepared; it is a scaffold, not a finished app.

### 13.4 Environment variables

**Backend `.env`**
```env
APP_NAME=REVALORIS API
APP_ENV=development
API_V1_PREFIX=/api/v1
FRONTEND_ORIGIN=http://localhost:5173

DATABASE_URL=postgresql+psycopg://revaloris:revaloris_local_only@localhost:5432/revaloris

SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_JWKS_URL=https://YOUR_PROJECT.supabase.co/auth/v1/.well-known/jwks.json
SUPABASE_ISSUER=https://YOUR_PROJECT.supabase.co/auth/v1

GOOGLE_API_KEY=YOUR_GEMINI_API_KEY
GEMINI_MODEL=YOUR_ENABLED_GEMINI_MODEL

LOG_LEVEL=INFO
```

**Frontend `.env`**
```env
VITE_API_BASE_URL=http://localhost:8000/api/v1

VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_SUPABASE_KEY
```

> **Never** put `GOOGLE_API_KEY`, Supabase service-role keys, or DB credentials in frontend env vars.

### 13.5 Database configuration

One authoritative migration system: **Alembic**. PostgreSQL = database · SQLAlchemy = models · Alembic = schema changes · Supabase = hosting/auth/storage · FastAPI = business-data access. No competing migration histories.

---

## 14. Git Workflow

One shared repo, feature branches.

```
main
├── feat/ai-material-extraction | feat/ai-application-discovery | feat/ai-adk-orchestrator
├── feat/api-materials | feat/api-requirements | feat/matching-engine | feat/laboratory-workflow
├── feat/ui-auth | feat/ui-material-passport | feat/ui-marketplace | feat/ui-laboratory
└── fix/integration-...
```

**Commit convention**
```
feat(ai): add material extraction agent
feat(api): implement material passport endpoint
feat(ui): create material registration form
fix(auth): validate business membership
test(match): add quantity compatibility tests
docs(setup): update local development guide
```

**PR rules**
1. No direct pushes to `main`.
2. One branch per feature.
3. Small PRs preferred.
4. One other founder reviews each PR.
5. CI must pass before merge.
6. Never commit `.env` files.
7. Commit `package-lock.json` and `uv.lock`.
8. Merge working code daily.
9. Don't have multiple founders edit the same shared file simultaneously.

---

## 15. Day-1 Setup Procedure

### 15.1 Checklist

| # | Task | Owner |
|---|---|---|
| 1 | Create GitHub repository | F3 |
| 2 | Extract starter ZIP, commit initial scaffold | F3 |
| 3 | Create shared Supabase project | F2 |
| 4 | Create Gemini API key and test access | F1 |
| 5 | Agree material categories & attribute structure | F1 + F2 |
| 6 | Agree API response & status enums | F2 + F3 |
| 7 | Agree AI extraction schema | F1 + F2 |
| 8 | Create individual feature branches | All |
| 9 | Confirm frontend and backend run locally | All |
| 10 | Commit first working version | All |

### 15.2 Commands

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd revaloris
docker compose up -d db
```

**Backend (F1, F2)**
```bash
pip install uv
cd backend
cp .env.example .env
uv sync --extra dev
uv run uvicorn app.main:app --reload --port 8000
```

**Frontend (F3)**
```bash
cd frontend
cp .env.example .env
npm install        # later: npm ci
npm run dev
```

### 15.3 First integration test

| Check | URL | Expected |
|---|---|---|
| Backend health | `http://localhost:8000/health` | `{"status":"ok","service":"revaloris-api"}` |
| Frontend | `http://localhost:5173` | REVALORIS starter landing screen |
| API docs | `http://localhost:8000/docs` | FastAPI interactive docs |

---

## 16. 15-Day Execution Plan

Phases: **Foundation** (1–3) · **Core marketplace** (4–6) · **AI intelligence** (7–9) · **Business exchange** (10–11) · **Integration** (12–13) · **Release** (14–15). Feature freeze **Day 14**.

### 16.1 Team-level daily plan

| Day | Work | Deliverable |
|---|---|---|
| 1 | Finalise requirements, wireframes, GitHub, task ownership | Product specification |
| 2 | Setup React, FastAPI, PostgreSQL, auth | Running foundation |
| 3 | Users, businesses, roles, categories | Account foundation |
| 4 | Material passport CRUD & evidence storage | Supplier module |
| 5 | Buyer requirements & material search | Buyer module |
| 6 | Attribute validation & application knowledge base | Structured data layer |
| 7 | Gemini extraction & draft generation | AI material assistant |
| 8 | Deterministic compatibility engine | Matching engine |
| 9 | Application discovery & match explanations | AI intelligence layer |
| 10 | Enquiry & sample workflows | Marketplace exchange |
| 11 | Lab results & value calculator | Verification & economics |
| 12 | Dashboards, reporting, UI polish | Integrated frontend |
| 13 | Security, integration, E2E testing | Tested application |
| 14 | Deploy & prepare demo scenarios | Release candidate |
| 15 | Regression, docs, demo recording, submission | Final submission |

### 16.2 Per-founder daily deliverables

| Day | Founder 1 (AI) | Founder 2 (Backend) | Founder 3 (Frontend/Sec) |
|---|---|---|---|
| 1 | AI schema & tool contract | Database & API contracts | UI wireframes & repo config |
| 2 | Gemini connection test | FastAPI + PostgreSQL running | React app & design system |
| 3 | Extraction prototype | Users, businesses, roles | Login, registration, layouts |
| 4 | Structured extraction validation | Material passport endpoints | Material passport UI |
| 5 | Material classification | Buyer requirement endpoints | Buyer requirements UI |
| 6 | Knowledge-base structure | Attribute validation | Material discovery UI |
| 7 | Application discovery agent | Matching engine | AI assistant UI |
| 8 | ADK orchestrator | Match explanations interface | Match comparison UI |
| 9 | Match explanation | Value calculator | Dashboard |
| 10 | AI integrated with backend | Enquiry workflow | Enquiry workflow UI |
| 11 | Prompt injection tests | Laboratory verification | Laboratory interface |
| 12 | AI error handling | Analytics | Impact dashboard |
| 13 | AI evaluation tests | Integration & DB tests | Security & integration testing |
| 14 | Demo-ready AI workflow | Production deployment support | Deployment & demo prep |
| 15 | Final regression | Final regression | Final release |

### 16.3 Integration milestones (don't wait until Day 13)

| Day | Must work |
|---|---|
| 2 | Frontend calls backend health endpoint |
| 4 | Supplier can create a material |
| 6 | Buyer can create a requirement |
| 7 | Gemini returns a valid material draft |
| 8 | Backend returns ranked matches |
| 10 | Buyer can submit an enquiry |
| 11 | Laboratory can submit a result |
| 12 | Dashboard shows real backend data |
| 13 | Security & E2E tests pass |
| 14 | Deployed end-to-end demo |
| 15 | Final release |

### 16.4 Daily team routine

15-minute morning stand-up · one daily deliverable per founder · commit working code daily · integrate before end of day · review API contracts before parallel development · shared blocker list · freeze features before final day.

### 16.5 If time runs short

**Preserve in priority order:** (1) material passport creation → (2) buyer requirements → (3) deterministic matching → (4) Gemini integration → (5) enquiry workflow → (6) laboratory evidence demo → (7) security controls.

**Cut in this order:** map visualisation → advanced charts → email notifications → CSV export → additional material categories → advanced analytics.

**Never cut:** server-side authorization, or material evidence provenance.

**Start with the foundation** (DB, auth, roles, passport API) — not the AI agents.

---

## 17. Judging Demo Script (3 minutes)

**Scenario (synthetic, clearly labelled data):** Supplier A = rice mill (rice husk) · Buyer B = biomass processing company · Laboratory C = technical verifier.

| Time | Segment | Content |
|---|---|---|
| 0:00–0:25 | Problem | By-products with economic value vs. businesses paying for inputs that could be recovered. "The problem is not just waste. It is the lack of intelligent resource discovery and reliable business connections." |
| 0:25–0:45 | Product | Introduce REVALORIS: AI-powered circular materials marketplace connecting suppliers, buyers, technical verifiers. |
| 0:45–1:15 | AI material passport | Supplier types "We generate approximately 500 kilograms of rice husk every week." Show Gemini extracting category, source process, quantity, availability, missing attributes. Passport is reviewed by supplier before publication. |
| 1:15–1:45 | Discovery & matching | Show applications from curated knowledge base → open buyer requirement → run deterministic matching → show score, breakdown, eligibility status, missing evidence, explanation. |
| 1:45–2:10 | Lab verification | Lab receives sample request → uploads report, enters measured characteristic → show supplier-declared vs. lab-verified difference. |
| 2:10–2:35 | Commercial value | Circular value calculator: conventional cost vs. alternative acquisition + processing + logistics. Explain assumptions. |
| 2:35–2:50 | Security & traceability | Role-based access, restricted lab verification, evidence provenance, audit records. |
| 2:50–3:00 | Closing | "REVALORIS turns disconnected by-products into discoverable resource opportunities. We don't just connect waste with buyers. We help businesses understand whether a material can become a valuable resource." |

---

## 18. Release & Submission Checklists

### 18.1 Functional

- [ ] Supplier, buyer and laboratory can register
- [ ] Admin can verify accounts
- [ ] Supplier can create a material passport
- [ ] AI can extract material attributes
- [ ] Supplier can review and publish passport
- [ ] Buyer can create requirements
- [ ] Matching engine calculates scores
- [ ] Match explanation available
- [ ] Buyer can submit enquiry; supplier can respond
- [ ] Sample workflow functions
- [ ] Laboratory can upload test results
- [ ] Value calculator produces transparent estimates
- [ ] Completed exchanges are recorded
- [ ] Impact dashboard distinguishes estimates from verified outcomes

### 18.2 Technical

- [ ] Database migrations work
- [ ] API contracts documented
- [ ] Environment secrets protected
- [ ] Authentication works; organisation access enforced
- [ ] Private storage permissions work
- [ ] Gemini errors handled; AI outputs validated
- [ ] Matching calculations tested
- [ ] Audit events generated
- [ ] Application deployed
- [ ] README contains setup instructions
- [ ] Demo accounts and sample records ready

### 18.3 Submission package

1. Public/permitted-access GitHub repository
2. README and installation guide
3. Product requirements document
4. System architecture diagram
5. Database ER diagram
6. API documentation
7. AI architecture explanation
8. Security & threat model
9. Demonstration video
10. Deployed prototype

---

## 19. Roadmap & Positioning

### 19.1 Roadmap

| Stage | Focus |
|---|---|
| 1 — MVP | Sri Lankan businesses · flexible categories · digital passports · AI-assisted discovery · matching & enquiries · lab evidence |
| 2 — Operational marketplace | More categories · business-verification integrations · lab partnerships · logistics quotations · commercial agreements · supplier performance history |
| 3 — Industrial intelligence | Advanced process-compatibility models · production-system integration · supply/demand forecasting · circular procurement analytics · geographic availability analysis |
| 4 — Regional expansion | Other South Asian markets · multilingual support · cross-border material regulations · enterprise integrations · regional circular-economy partnerships |

### 19.2 Final positioning

REVALORIS is an AI-powered B2B circular economy marketplace that transforms agricultural and industrial by-products into **discoverable, assessable and exchangeable** resources.

**Differentiation:** structured material intelligence · evidence-backed application discovery · deterministic technical & commercial matching · laboratory verification · circular value estimation · traceable material exchanges.

**Central promise:** Turn underutilised materials into new economic opportunities through intelligent resource discovery and trusted business collaboration.

### 19.3 Branding note

Before public commercial launch, check REVALORIS trademark availability, company-name availability and domain ownership. The name is a proposed brand, not a legally cleared trademark.

---

## 20. Appendix: Enums & Quick Reference

### 20.1 Enums

| Enum | Values |
|---|---|
| User / business role | `SUPPLIER`, `BUYER`, `LABORATORY`, `ADMIN` |
| Attribute `source_type` | `SUPPLIER_DECLARED`, `AI_EXTRACTED`, `LAB_VERIFIED`, `ADMIN_REVIEWED` |
| Match eligibility | `ELIGIBLE`, `PROVISIONAL`, `INELIGIBLE` |
| Passport status (seen) | `DRAFT` (+ published/suspended states to be finalised on Day 1) |
| Availability frequency (seen) | `WEEKLY` (others to be finalised on Day 1) |
| Units (seen) | `KG`, `PERCENT` |
| Calculator status | `ESTIMATE` |
| Error codes | `AUTH_REQUIRED`, `PERMISSION_DENIED`, `BUSINESS_NOT_VERIFIED`, `MATERIAL_NOT_FOUND`, `INVALID_ATTRIBUTE`, `INSUFFICIENT_EVIDENCE`, `MATCH_NOT_ELIGIBLE`, `INVALID_STATE_TRANSITION`, `RATE_LIMIT_EXCEEDED` |

> Enums marked "to be finalised" were not fully specified in the source documents. Do not invent values silently — propose them to the team and record the agreed values in `contracts/` and `docs/database-schema.md`.

### 20.2 Example category codes (from source)

`AGRICULTURAL_BYPRODUCT` · `FRUIT_PROCESSING_BYPRODUCT` · `RICE_PROCESSING_BYPRODUCT` · `RICE_HUSK` (knowledge-search key)

### 20.3 Example knowledge records

`KNOW-001` Rice husk → Biomass Energy (moisture, ash, calorific value) · `KNOW-002` Rice husk → Biochar (feedstock assessment, controlled thermal processing)

### 20.4 Glossary

| Term | Meaning |
|---|---|
| Material passport | Structured digital record of a by-product: identity, quantity, attributes, evidence, verification status |
| Provenance | Origin/verification level of each attribute (declared, AI-extracted, lab-verified, admin-reviewed) |
| Eligibility gate | Mandatory condition that overrides the weighted score |
| Functional unit | Common basis (e.g. usable yield, equivalent performance) for cost comparison |
| Verified exchange | Completed, evidence-supported exchange that counts toward impact totals |
| ADK | Google Agent Development Kit, the agent orchestration framework |

---

*End of REVALORIS Master Reference.*
