# REVALORIS Application Security Audit

## 1. Security Architecture & Threat Surface

REVALORIS handles sensitive commercial pricing, B2B organisation records, private laboratory certificates, and administrative moderation controls. The core security boundary relies on:
1. **Authentication**: Supabase JWT signature verification via JWKS (`backend/app/security/auth.py`) with strict issuer/audience checks and fail-closed production startup guards (`backend/app/core/config.py`).
2. **Administrator MFA (`aal2`)**: Enforced server-side in `backend/app/security/current_user.py` for every `PLATFORM_ADMIN` request (`MFA_REQUIRED` HTTP 403) and challenged client-side via `MfaChallengeCard.tsx`.
3. **Server-Side RBAC & Tenant Isolation**: Every business, listing, requirement, match, enquiry, sample, lab verification request, and evidence route validates active `BusinessMember` status (`status == ACTIVE`) and role ownership server-side.
4. **Private Evidence Storage**: Files are validated for size (max 10 MB), declared MIME allowlist (`application/pdf`, `image/png`, `image/jpeg`), and magic-byte signatures before storage under server-generated UUID paths (eliminating path traversal). Access requires short-lived signed URLs (300 seconds default).
5. **AI Trust Boundary**: Prompt inputs are untrusted; outputs pass strict Pydantic + allowlist validation (`extraction_validator.py`) and can never promote data beyond `AI_EXTRACTED` / `UNVERIFIED`.

## 2. Verified Security Findings & Remediations

| Finding ID | Severity | Area | Issue | Remediation Applied |
| --- | --- | --- | --- | --- |
| SEC-01 | P0 | Secrets Hygiene | Sensitive credentials (`GOOGLE_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY`) were shared in conversation context alongside frontend env setup requests | Verified zero secrets exist in tracked files or `.env.example`. Strictly kept server secrets out of all `VITE_*` variables and frontend bundles. Documented safe local `.env` configuration and recommended immediate rotation of the exposed `GOOGLE_API_KEY`. |
| SEC-02 | P1 | Evidence Access Control (`evidence_service.py`) | `_is_active_buyer()` permitted buyers with `PENDING_VERIFICATION` businesses to obtain signed URLs for all evidence types on published passports, including internal `BUSINESS_REGISTRATION` files | Tightened `_is_active_buyer()` to require `BusinessVerificationStatus.ACTIVE` and excluded `EvidenceType.BUSINESS_REGISTRATION` from generic buyer signed-URL downloads (restricted to owning supplier, assigned lab, and platform admin). |
| SEC-03 | P1 | Rate Limiter Resilience (`rate_limit.py`) | `InMemoryRateLimiter._buckets` retained empty/expired caller keys indefinitely (unbounded memory growth under rotating IPs/tokens) and counted CORS `OPTIONS` preflight requests against caller buckets | Added automatic stale-bucket eviction in `InMemoryRateLimiter.check()` and exempted `OPTIONS` preflight requests in `enforce_rate_limit()`. |
| SEC-04 | P1 | Frontend Role Gating Accuracy | `AppShell`, `OverviewPage`, `MaterialsPage`, `EnquiriesPage`, and `LabWorkspacePage` evaluated `profile.memberships` without filtering `m.status === 'ACTIVE'`, displaying active badges and workspace actions for `INVITED` or `SUSPENDED` memberships (server still blocked mutations, causing confusing 403 UX) | Filtered all frontend role/membership derivations to `m.status === 'ACTIVE'` and updated top-bar membership indicator to accurately reflect active vs pending/inactive membership state. |
| SEC-05 | P2 | Dependency Supply Chain | Verified frontend dependency tree (`bun audit`) | 0 known vulnerabilities across 301 installed packages. |
| SEC-06 | P2 | Browser / iFrame Safety | `MaterialsPage.tsx` invoked `window.open()` for signed evidence downloads, which can trigger popup-blocker failures or inconsistent `noopener` behavior in embedded frames | Replaced `window.open()` with a programmatic `<a rel="noopener noreferrer" target="_blank">` download trigger and safe copy/link fallback notice. |

## 3. Security Controls Verified Intact

- **No Raw HTML Injection**: Zero occurrences of `dangerouslySetInnerHTML`, `innerHTML`, or `eval` across `frontend/src/`.
- **Parameterized SQL**: All database access uses SQLAlchemy 2.0 ORM and parameterized `select()` expressions; zero string-interpolated SQL queries.
- **No Unbounded AI Write Tools**: ADK agents only have read/validation tools; no agent can execute SQL, shell commands, or mutate database tables directly.
- **Audit Trail**: Sensitive administrative, evidence, lab verification, and exchange actions write immutable rows to `audit_logs`.

## 4. Local Environment Configuration Checklist (Safe Handling)

1. Place **only** public browser values in `frontend/.env.local` (gitignored):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_API_BASE_URL`
2. Place server-only secrets (`DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GOOGLE_API_KEY`) strictly in `backend/.env` (gitignored) or deployment secret managers.
3. Rotate any `GOOGLE_API_KEY` that was pasted in chat before deploying to staging or production.
