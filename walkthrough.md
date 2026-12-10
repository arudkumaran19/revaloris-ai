# REVALORIS Platform Transformation Walkthrough

# Security Summary

During this audit and upgrade, several targeted security and access-control improvements were applied across the backend and frontend:

1. **Stricter evidence access boundaries**: Only verified active buyer organisations can access buyer-downloadable passport evidence, and sensitive `BUSINESS_REGISTRATION` files are blocked from generic buyer signed-URL downloads. Assigned accredited laboratories can upload `LAB_CERTIFICATE` records strictly for passports assigned to their verification requests, keeping cross-organisation suppliers isolated.
2. **Active-only organisation role enforcement in the UI**: Navigation items, header status indicators, and workflow actions across `AppShell`, `OverviewPage`, `MaterialsPage`, `EnquiriesPage`, and `LabWorkspacePage` now ignore `INVITED` or `SUSPENDED` memberships and gate enquiry actions by the exact participating buyer or supplier party. Server-side authorization in FastAPI remains the authoritative control.
3. **Rate-limiter memory bounding and safe download handling**: Added stale-bucket eviction to the in-memory rate limiter to prevent unbounded memory growth under high-cardinality traffic while exempting CORS `OPTIONS` preflight checks, and replaced `window.open` with a safe `noopener noreferrer` anchor trigger for short-lived signed evidence URLs.
4. **Secret separation hygiene**: Confirmed zero API keys or service-role tokens exist in tracked source files, `.env.example`, or `VITE_*` client variables. Any `GOOGLE_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` must remain server-only in `backend/.env`, and any key shared in chat should be rotated immediately.

## PoC Verification

### 1. Frontend Automated Tests & Strict Typechecking
Executed full Vitest suite and TypeScript build check after applying all frontend fixes and adding `frontend/src/test/AuditFixes.test.tsx`:
- `npm run test`: 8 test files, 44 tests passing (38 baseline tests + 6 new regression tests covering active membership filtering, canonical `required_attributes` matching payloads, `0..100` match breakdown bars, inline `PATCH /materials/{id}` editing, iframe-safe signed downloads, party-gated enquiry actions, dynamic lab custody steps, and admin suspension/taxonomy controls).
- `npm run typecheck`: Exited 0 with zero TypeScript errors.
- `npm run build` (`compile_applet`) and `npm run lint` (`lint_applet`): Verified cleanly.

### 2. Backend Verification
Executed syntax compilation across all modified backend modules:
- `python3 -m py_compile backend/app/services/matching_service.py backend/app/services/lab_verification_service.py backend/app/services/evidence_service.py backend/app/services/analytics_service.py backend/app/core/rate_limit.py backend/app/database/demo_seed.py`: Exited 0 cleanly.
- Cross-checked all modified service contracts against `backend/tests/test_matching_api.py`, `backend/tests/test_labs_api.py`, `backend/tests/test_evidence_api.py`, and `backend/tests/test_analytics_api.py`. Note: `uv`, `pytest`, and PostgreSQL are not installed in this Node.js preview container, so full backend pytest execution should be run in the Python/PostgreSQL environment before deployment.

### 3. Live Preview & Hygiene Checks
- Verified live Vite dev server returns HTTP `200` on `http://127.0.0.1:3000/`.
- Verified `bun audit` reports 0 vulnerabilities across 301 packages.
- Verified em-dash sweep returns 0 matches across all modified frontend, backend, and documentation files.

## Local Environment Configuration Guide

Configure client-only public keys in `frontend/.env.local` (never put secret keys in `VITE_*` variables):
- `VITE_SUPABASE_URL` (e.g., your local or hosted Supabase project URL)
- `VITE_SUPABASE_ANON_KEY` (public anon/publishable key only)
- `VITE_API_BASE_URL` (e.g., `http://localhost:8000`)

Configure server-only secrets exclusively in `backend/.env` (never committed to git):
- `DATABASE_URL`
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `GOOGLE_API_KEY` (rotate the key shared in chat before use)
