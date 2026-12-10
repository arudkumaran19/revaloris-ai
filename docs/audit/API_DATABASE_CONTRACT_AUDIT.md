# REVALORIS API and Database Contract Audit

This audit compares frontend API clients, TypeScript interfaces, FastAPI routes, Pydantic schemas, SQLAlchemy models, JSON Schemas in `contracts/`, and `docs/API_CONTRACTS.md`.

## 1. Contract Alignment Matrix

| Area | Frontend Contract | Backend / Schema Contract | Finding & Resolution |
| --- | --- | --- | --- |
| Standard Response Envelope | `ApiSuccessResponse<T>` / `ApiErrorResponse` in `frontend/src/lib/api.ts` | `backend/app/schemas/common.py` + `exception_handlers.py` | Aligned. Consistent `{ success, data }` and `{ success: false, error: { code, message } }`. |
| Match Breakdown Scale | `RequirementsPage.tsx` treated breakdown values as weighted points (`max=30, 25, ...`) | `contracts/match-response.schema.json` and `matching_service.py` emit `0..100` per dimension | **Contract Mismatch (Fixed)**. Updated `RequirementsPage.tsx` to `max={100}` and `demo_seed.py` to `0..100` sub-scores. |
| Buyer Requirement `specifications` | `RequirementsPage.tsx` sent `{ max_moisture_percent }` | `matching_service.score_quality()` expects `{ required_attributes: [{ name, max, unit, critical, required_verification_status? }] }` | **Contract Mismatch (Fixed)**. Updated `RequirementsPage.tsx` and `demo_seed.py` to send canonical `required_attributes`. |
| Material Update (`PATCH /api/v1/materials/{id}`) | Unused in `materialsApi.ts` and `MaterialsPage.tsx` | Implemented in `backend/app/api/v1/materials.py` (`MaterialUpdateRequest`) | **Unwired Capability (Fixed)**. Added `updateMaterialPassport` in `materialsApi.ts` and edit workflow in `MaterialsPage.tsx`. |
| Admin Material Suspension & Categories | Defined in `moderationApi.ts`, omitted from `ModerationPage.tsx` | Implemented in `moderation.py` and `categories.py` | **Unwired Capability (Fixed)**. Added Material Suspension and Category Governance controls in `ModerationPage.tsx`. |
| Lab Evidence Upload vs Results Submission | `LabWorkspacePage.tsx` had no `report_path` upload path for labs | `lab_verification_service.py` required `LAB_CERTIFICATE` uploaded by assigned lab; `evidence_service.py` blocked labs | **Backend Contract Deadlock (Fixed)**. Updated `evidence_service.py` to allow assigned approved labs to upload `LAB_CERTIFICATE` and exposed lab certificate upload / `result_text` / `enquiry_id` fields in `LabWorkspacePage.tsx`. |
| Passport Verification Promotion | `MaterialsPage.tsx` displays `passport.verification_status` | `lab_verification_service.py` only marked `MaterialAttribute` as `LAB_VERIFIED`, not `MaterialPassport` | **State Sync Defect (Fixed)**. `submit_lab_results` now promotes `passport.verification_status` to `LAB_VERIFIED`. |
| `docs/API_CONTRACTS.md` Drift | N/A | Document claimed MFA, rate limiting, and evidence routes were deferred | **Documentation Drift (Fixed)**. Updated `docs/API_CONTRACTS.md` to accurately reflect implemented MFA (`aal2`), sliding-window rate limiting, and evidence upload/signed download endpoints. |

## 2. Database Schema & Precision Audit

- **Numeric Precision**: All monetary, quantity, and score columns use `Numeric` / `Decimal` in SQLAlchemy models and Pydantic schemas (zero binary float arithmetic in matching or FR-10 calculations).
- **Timestamps**: All created/updated/audit timestamps use timezone-aware UTC (`DateTime(timezone=True)` / `TIMESTAMPTZ`).
- **Identifiers**: All primary and foreign keys use UUIDv4.
- **Controlled Status Enums**: Every workflow state (`ListingStatus`, `VerificationStatus`, `MatchEligibilityStatus`, `EnquiryStatus`, `SampleStatus`, `VerificationRequestStatus`, `ExchangeStatus`, `ImpactVerificationStatus`, `ReportStatus`) uses explicit string enums enforced by both Pydantic schemas and database constraints.
- **Concurrency Safety**: State transitions in `enquiry_service.py`, `sample_service.py`, `exchange_service.py`, `lab_verification_service.py`, and `moderation_service.py` use `SELECT ... FOR UPDATE` row locking and unique constraints (`uq_exchanges_enquiry_id`, `uq_impact_records_exchange_id`, `uq_samples_sample_reference`).

## 3. Environment Configuration Contract

Frontend runtime environment variables (browser-safe, public only):
- `VITE_SUPABASE_URL`: Supabase project URL
- `VITE_SUPABASE_ANON_KEY`: Supabase public anonymous key (never `service_role`)
- `VITE_API_BASE_URL`: Base URL of the FastAPI service (for example `http://127.0.0.1:8000` in local development)

Backend-only environment variables (server-side `.env` only, never prefixed with `VITE_`):
- `DATABASE_URL`, `POSTGRES_PASSWORD`, `SUPABASE_URL`, `SUPABASE_JWKS_URL`, `SUPABASE_ISSUER`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`, `GOOGLE_API_KEY`, `GEMINI_MODEL`, `FRONTEND_ORIGIN`, `RATE_LIMIT_REQUESTS_PER_MINUTE`, `SIGNED_URL_TTL_SECONDS`, `MAX_UPLOAD_SIZE_BYTES`.
