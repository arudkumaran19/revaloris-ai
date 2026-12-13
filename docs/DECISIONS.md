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

## ADR-007: MFA Enforcement Scope for MVP vs Commercial Launch
Status: **Accepted (Option A: ADMIN `aal2` MFA Implemented)** (2026-12-06).
Context: `docs/SECURITY_THREAT_MODEL.md` requires MFA for privileged users and `docs/RELEASE_CHECKLIST.md` lists Admin MFA.  
Decision: Adopted **Option A**: `backend/app/security/current_user.py` requires the Supabase JWT claim `aal == "aal2"` for any authenticated `ADMIN` user (returning `HTTP 403` with `code: "MFA_REQUIRED"` otherwise), and `frontend/src/features/auth/MfaChallengeCard.tsx` handles TOTP enrollment and verification challenges. Extending `aal2` enforcement to `LABORATORY` accounts remains a **pre-commercial release gate** before production onboarding.
Consequences: Protects platform administration immediately against single-factor password compromise without delaying laboratory demo onboarding.  
Affected files: `docs/SECURITY_THREAT_MODEL.md`, `docs/RELEASE_CHECKLIST.md`, `backend/app/security/current_user.py`, `backend/tests/security/test_authentication.py`, `backend/tests/security/test_rate_limit_and_mfa.py`, `frontend/src/features/auth/MfaChallengeCard.tsx`.

## ADR-008: Private Storage Configuration, Malware Scanning Scope, and MVP Rate Limiting
Status: **Accepted (Private Evidence Storage & In-Memory Rate Limiting Active; Malware Scanning Deferred)** (2026-12-06).
Context: Evidence and lab reports require private Supabase Storage access mediated by FastAPI (`SUPABASE_SERVICE_ROLE_KEY`, private bucket, MIME/size limits, signed URLs), and `API_CONTRACTS.md` specifies HTTP `429 RATE_LIMIT_EXCEEDED` without an external rate-limiting library in `backend/pyproject.toml`.  
Current implementation:
- `POST /api/v1/materials/{passport_id}/evidence` and `GET /api/v1/evidence/{evidence_id}/download-url` are implemented (`backend/app/api/v1/evidence.py`, `backend/app/services/evidence_service.py`, `backend/app/services/storage_service.py`), enforcing backend-only `SUPABASE_SERVICE_ROLE_KEY`, strict server-side MIME allowlist (`application/pdf`, `image/png`, `image/jpeg`), magic-byte content verification, `10 MB` upload size cap (`HTTP 413`), and short-lived (`300s`) role-authorized signed URLs.
- In-memory sliding-window HTTP rate limiting (`backend/app/core/rate_limit.py`, registered in `backend/app/main.py`) enforces `RATE_LIMIT_REQUESTS_PER_MINUTE` on `/api/v1/*` routes in `development` and `production` environments and returns `HTTP 429 RATE_LIMIT_EXCEEDED` with `Retry-After`. Automated malware scanning remains deferred to pre-commercial hardening.

Decision:
1. Store `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`, `MAX_UPLOAD_SIZE_BYTES`, and `SIGNED_URL_TTL_SECONDS` in backend-only settings (`backend/app/core/config.py`, `backend/.env.example`), never in `VITE_*` variables.
2. Enforce strict server-side MIME allowlist (`application/pdf`, `image/png`, `image/jpeg`), magic-byte inspection, and size limits (`10 MB` default) in MVP; explicitly classify automated antivirus/malware scanning as a **pre-commercial launch requirement** (do not claim malware scanning is active in the MVP unless a scanner service is integrated).
3. Use `InMemoryRateLimiter` in FastAPI (`RATE_LIMIT_REQUESTS_PER_MINUTE`) for the single-instance MVP rather than adding Redis or an unpinned rate-limiter dependency.

## ADR-009: Frontend Unit & Component Test Runner (Vitest + React Testing Library)
Status: **Accepted & Implemented** (2026-12-06).
Context: `docs/TESTING_STRATEGY.md` targets automated frontend unit/component tests, and `.github/workflows/frontend-ci.yml` executes `npm test --if-present` on every frontend pull request.  
Decision: Add `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, and `jsdom` to `frontend/package.json` (`devDependencies` only) and configure `"test": "vitest run"` with `frontend/vitest.config.ts` and `frontend/src/test/*.test.*`.  
Consequences: Frontend CI runs deterministic component, API-envelope, trust-badge, and MFA/auth UI tests without bundling test packages into production artifacts.

## ADR-010: Adopt Astryx Design System (`@astryxdesign/core` v0.7.23)
Status: **Accepted & Implemented** (2026-12-13).
Context: The user requested migrating and enhancing the REVALORIS frontend UI using Astryx (`@astryxdesign/core`, `@astryxdesign/cli`, `@astryxdesign/theme-neutral`, all pinned at `0.7.23`).
Decision: Install `@astryxdesign/core@0.7.23`, `@astryxdesign/cli@0.7.23`, and `@astryxdesign/theme-neutral@0.7.23` in `frontend/package.json`, wrap the root `<App />` in Astryx `<Theme theme={themes[defaultThemeSlug]}>`, load `@astryxdesign/core/astryx.css`, and back `Button`, `TrustBadge`, `TabBar`, and `StatusBanner` with Astryx Core primitives (`Button`, `Badge`, `TabList`/`Tab`, `Banner`).
Consequences: All pages and workflows inherit Astryx accessibility contracts, contrast checks, keyboard behavior, and StyleX styling while preserving REVALORIS domain semantics and existing component APIs.

## Change Process
New decisions must include context, options, decision, consequences, owner, and date. Dependency additions or version upgrades require a reason recorded here and a successful lock/test run.
