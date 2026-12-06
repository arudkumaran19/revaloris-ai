# Architecture Decision Log

## ADR-001: Modular monolith
Status: Accepted.  
Decision: One FastAPI backend with internal modules.  
Reason: Three founders and 15-day deadline; lower deployment and integration complexity.

## ADR-002: PostgreSQL as source of truth
Status: Accepted.  
Decision: PostgreSQL with SQLAlchemy and Alembic.  
Reason: Relational marketplace entities and transactional workflows.

## ADR-003: Supabase Auth, FastAPI business API
Status: Accepted.  
Decision: Browser uses Supabase Auth; private business data goes through FastAPI.  
Reason: Managed identity without exposing privileged database access.

## ADR-004: Gemini + Google ADK
Status: Accepted.  
Decision: Use ADK for controlled orchestration and Gemini for extraction/explanation.  
Reason: Required AI technology focus and reusable agent structure.

## ADR-005: Deterministic matching
Status: Accepted.  
Decision: Python service computes gates and weighted score (`docs/MATCHING_SPEC.md`); LLM explains result only.  
Reason: Repeatability, testability, and safety.

## ADR-006: Flexible attributes
Status: Accepted.  
Decision: Category taxonomy plus attribute records and structured JSON specifications.  
Reason: Support diverse material families without one table per material.

## ADR-007: MFA Enforcement Scope for MVP vs Commercial Launch (UNRESOLVED — REQUIRES FOUNDER APPROVAL)
Status: **Proposed / Unresolved; MFA is not enforced** (2026-11-25).
Context: `docs/SECURITY_THREAT_MODEL.md` requires MFA for privileged users, `docs/RELEASE_CHECKLIST.md` lists Admin MFA, and archived `REVALORIS_MASTER_REFERENCE.md` §10.3 required MFA for both Admin and Laboratory users—yet no backend JWT `aal2` enforcement, Supabase MFA enrollment UI, or test scenario exists in the codebase.  
Current implementation: access-token signature, issuer, audience, and required claims are checked, but no `aal2` claim is enforced for any role and the API does not emit `MFA_REQUIRED`. Do not describe MFA as active until an option is approved and implemented.
Options:
1. **Option A (Recommended for 15-day Hackathon MVP):** Enforce Supabase MFA (`aal2` JWT claim check in `backend/app/security/`) for `ADMIN` accounts only; document `LABORATORY` MFA enforcement and automated enforcement tests as a mandatory **pre-commercial release gate** before production onboarding.
2. **Option B (Strict):** Enforce Supabase MFA (`aal2`) for both `ADMIN` and `LABORATORY` roles during the 15-day MVP, adding MFA enrollment UI flows and E2E test fixtures.
3. **Option C (Deferred):** Defer all programmatic MFA enforcement out of the 15-day hackathon MVP and rely on Supabase Auth + strong admin credentials + audit logging for the synthetic demo, gating commercial launch on MFA.

Consequences: Option A protects platform administration immediately without slowing laboratory demo onboarding; Option B increases 15-day UI/test scope; Option C leaves admin accounts without second-factor enforcement during the demo.  
Affected files: `docs/SECURITY_THREAT_MODEL.md`, `docs/RELEASE_CHECKLIST.md`, `docs/API_CONTRACTS.md`, `backend/app/security/`, `frontend/src/features/auth/`.  
Approval required: Founders 2 and 3 must record `Accepted` on the chosen option before implementing `backend/app/security/`. Do **not** claim MFA is enforced until backend `aal2` verification and tests exist.

## ADR-008: Private Storage Configuration, Malware Scanning Scope, and MVP Rate Limiting
Status: **Partially Implemented (Private Evidence Storage Active; Malware Scanning & Rate Limiting Deferred)** (2026-12-06).
Context: Evidence and lab reports require private Supabase Storage access mediated by FastAPI (`SUPABASE_SERVICE_ROLE_KEY`, private bucket, MIME/size limits, signed URLs), and `API_CONTRACTS.md` specifies HTTP `429 RATE_LIMIT_EXCEEDED` without an external rate-limiting library in `backend/pyproject.toml`.  
Current implementation:
- `POST /api/v1/materials/{passport_id}/evidence` and `GET /api/v1/evidence/{evidence_id}/download-url` are implemented (`backend/app/api/v1/evidence.py`, `backend/app/services/evidence_service.py`, `backend/app/services/storage_service.py`), enforcing backend-only `SUPABASE_SERVICE_ROLE_KEY`, strict server-side MIME allowlist (`application/pdf`, `image/png`, `image/jpeg`), magic-byte content verification, `10 MB` upload size cap (`HTTP 413`), and short-lived (`300s`) role-authorized signed URLs.
- Automated malware scanning and HTTP rate-limiting middleware remain deferred / pre-commercial launch requirements.

Decision:
1. Store `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`, `MAX_UPLOAD_SIZE_BYTES`, and `SIGNED_URL_TTL_SECONDS` in backend-only settings (`backend/app/core/config.py`, `backend/.env.example`), never in `VITE_*` variables.
2. Enforce strict server-side MIME allowlist (`application/pdf`, `image/png`, `image/jpeg`), magic-byte inspection, and size limits (`10 MB` default) in MVP; explicitly classify automated antivirus/malware scanning as a **pre-commercial launch requirement** (do not claim malware scanning is active in the MVP unless a scanner service is integrated).
3. Keep lightweight in-memory per-IP/per-user rate-limiting middleware (`RATE_LIMIT_REQUESTS_PER_MINUTE`) deferred to the pre-commercial hardening milestone (do not claim active rate limiting until middleware is registered and tested).

## Change Process
New decisions must include context, options, decision, consequences, owner, and date. Dependency additions or version upgrades require a reason recorded here and a successful lock/test run.
