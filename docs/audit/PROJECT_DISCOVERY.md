# REVALORIS Project Discovery Report

## 1. Platform Overview

REVALORIS ("Turn Resources Into Opportunities.") is a B2B circular economy marketplace initially targeting Sri Lanka. It connects agricultural and non-hazardous industrial by-product suppliers, commercial buyers, accredited testing laboratories, and platform administrators through a modular monolith architecture:

- **Backend**: FastAPI (Python 3.12, SQLAlchemy 2.0, Alembic, Pydantic v2, Google ADK / Gemini SDK) in `backend/`
- **Frontend**: React 19, TypeScript (strict), Vite 7, Tailwind CSS v4, TanStack Query v5, React Router v7, Supabase JS client in `frontend/`
- **Database & Storage**: PostgreSQL (Alembic-managed schema), Supabase Auth (JWT + TOTP MFA `aal2` for admins), private Supabase Storage bucket with short-lived signed URLs
- **Curated Knowledge & Contracts**: `knowledge/` (`material_categories.json`, `application_profiles.json`, `sources.json`) and `contracts/` (`match-response.schema.json`, `ai-extraction.schema.json`, `openapi.json`)

## 2. Runtime Environment & Tooling Inventory

| Layer | Technology / Runtime | Verified Status in Workspace |
| --- | --- | --- |
| Workspace Root | npm workspaces (`package.json`) delegating to `revaloris-frontend` | Configured and verified |
| Node / Package Manager | Node v22.23.5, npm 10.9.9, Bun 1.4.5 | Available; `bun audit` reports 0 vulnerabilities across 301 packages |
| Frontend Dev Server | Vite on `0.0.0.0:3000` | Live and serving HTTP 200 |
| Frontend Test Suite | Vitest + React Testing Library (`npm run test`) | 7 test files, 38 baseline tests passing |
| Backend Runtime | Python 3 (`/usr/bin/python3`) present; `uv`, `pytest`, PostgreSQL, Supabase CLI not installed in container | Backend source statically audited and syntax-checked via `py_compile`; live backend integration tests require PostgreSQL + `uv` |

## 3. Frontend Route & Component Inventory

| Route | Component | Intended Audience | Backend Endpoints Consumed |
| --- | --- | --- | --- |
| Unauthenticated `/` | `AuthGate` + `AuthFormPanel` | Public visitors, returning users | Supabase Auth (`signInWithPassword`, `signUp`, `resetPasswordForEmail`, `updateUser`) |
| Admin MFA Gate | `MfaChallengeCard` | Platform admins lacking `aal2` | Supabase MFA (`listFactors`, `enroll`, `challenge`, `verify`) |
| `/` | `OverviewPage` | All authenticated users | `GET /businesses/me`, `GET /analytics/dashboard`, `GET /analytics/impact`, `POST /reports` |
| `/categories` | `CategoriesPage` | All authenticated users | `GET /categories` |
| `/onboarding` | `OnboardingPage` | All authenticated users | `GET /businesses/me`, `POST /businesses` |
| `/materials` | `MaterialsPage` | All (supplier create/edit/publish/upload) | `GET /materials`, `POST /materials`, `PATCH /materials/{id}`, `POST /materials/{id}/publish`, `POST /materials/ai/extract`, `POST /materials/{id}/evidence`, `GET /evidence/{id}/download-url` |
| `/applications` | `ApplicationsPage` | All (admin unverified toggle) | `GET /applications`, `GET /categories` |
| `/requirements` | `RequirementsPage` | Active Buyer, Admin | `GET /requirements`, `POST /requirements`, `POST /requirements/{id}/matches`, `POST /matches/{id}/explain`, `POST /enquiries` |
| `/value` | `ValueCalculatorPage` | All authenticated users | `POST /value/calculate` |
| `/enquiries` | `EnquiriesPage` | Active Supplier, Buyer, Admin | `GET /enquiries`, `POST /enquiries`, `PATCH /enquiries/{id}`, `POST /enquiries/{id}/samples`, `PATCH /samples/{id}`, `POST /enquiries/{id}/agreement`, `POST /enquiries/{id}/complete` |
| `/labs` | `LabWorkspacePage` | Active Lab, Supplier, Buyer, Admin | `POST /labs/profile`, `POST /verification-requests`, `GET /lab/requests`, `PATCH /lab/requests/{id}/sample-received`, `PATCH /lab/requests/{id}/testing`, `POST /lab/requests/{id}/results` |
| `/moderation` | `ModerationPage` | Platform Admin (`aal2` MFA) | `PATCH /admin/businesses/{id}/verify`, `PATCH /admin/labs/{id}/verify`, `GET /admin/reports`, `PATCH /admin/reports/{id}`, `POST /admin/materials/{id}/suspend`, `POST /admin/categories`, `PATCH /admin/categories/{code}`, `POST /admin/verification-requests/{id}/assign`, `GET /admin/audit-logs` |

## 4. Backend API Router & Service Inventory

All business endpoints mount under `/api/v1` (with `/health` exempt from rate limiting):

1. `users.py` (`user_service.py`): `GET /users/me`
2. `businesses.py` (`business_service.py`): `POST /businesses`, `GET /businesses/me`
3. `categories.py` (`category_service.py`): `GET /categories`, `POST /admin/categories`, `PATCH /admin/categories/{code}`
4. `materials.py` (`material_service.py`, `ai/agents/material_agent.py`): `GET /materials`, `GET /materials/{id}`, `POST /materials`, `PATCH /materials/{id}`, `POST /materials/{id}/publish`, `POST /materials/ai/extract`
5. `evidence.py` (`evidence_service.py`, `storage_service.py`): `POST /materials/{id}/evidence`, `GET /evidence/{id}/download-url`
6. `applications.py` (`ai/validators/knowledge_validator.py`): `GET /applications`
7. `requirements.py` (`requirement_service.py`): `POST /requirements`, `GET /requirements`
8. `matches.py` (`matching_service.py`, `ai/agents/marketplace_agent.py`): `POST /requirements/{id}/matches`, `GET /matches/{id}`, `POST /matches/{id}/explain`
9. `value.py` (`value_service.py`): `POST /value/calculate`
10. `enquiries.py` (`enquiry_service.py`, `exchange_service.py`): `POST /enquiries`, `GET /enquiries`, `PATCH /enquiries/{id}`, `POST /enquiries/{id}/agreement`, `POST /enquiries/{id}/complete`
11. `samples.py` (`sample_service.py`): `POST /enquiries/{id}/samples`, `PATCH /samples/{id}`
12. `labs.py` (`lab_verification_service.py`): `POST /labs/profile`, `PATCH /admin/labs/{id}/verify`, `POST /verification-requests`, `POST /admin/verification-requests/{id}/assign`, `GET /lab/requests`, `PATCH /lab/requests/{id}/sample-received`, `PATCH /lab/requests/{id}/testing`, `POST /lab/requests/{id}/results`
13. `analytics.py` (`analytics_service.py`): `GET /analytics/dashboard`, `GET /analytics/impact`
14. `moderation.py` (`moderation_service.py`, `audit_service.py`): `POST /reports`, `GET /admin/reports`, `PATCH /admin/reports/{id}`, `PATCH /admin/businesses/{id}/verify`, `POST /admin/materials/{id}/suspend`, `GET /admin/audit-logs`

## 5. Database & Alembic Migration Chain

Eight sequential Alembic migrations under `backend/alembic/versions/` manage 17 core tables:
`users`, `businesses`, `business_members`, `material_categories`, `material_passports`, `material_attributes`, `material_evidence`, `application_profiles`, `buyer_requirements`, `matches`, `enquiries`, `samples`, `lab_profiles`, `verification_requests`, `lab_test_results`, `exchanges`, `impact_records`, `reports`, and `audit_logs`.

## 6. Architectural Boundaries Observed

- Deterministic matching formula (`M = 0.30P + 0.25Q + 0.15V + 0.10L + 0.15E + 0.05S`) is implemented exclusively in Python `Decimal` arithmetic in `matching_service.py`.
- Circular unit economics (FR-10) is implemented deterministically in `value_service.py` using `Decimal`.
- AI extraction (`material_agent.py` + `extraction_validator.py`) always stamps `provenance = "AI_EXTRACTED"` and `requires_user_confirmation = True`.
- Browser clients communicate only with Supabase Auth and the FastAPI `/api/v1` API; private storage paths are never exposed in API responses.
