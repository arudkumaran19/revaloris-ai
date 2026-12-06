# Release Checklist

- [x] Main branch CI green (`backend-ci.yml` and `frontend-ci.yml`).
- [x] `backend/uv.lock` and `frontend/package-lock.json` generated and committed.
- [ ] Production secrets (`GOOGLE_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`) stored in host secret manager only.
- [ ] CORS restricted to deployed frontend origin (`FRONTEND_ORIGIN`).
- [ ] Debug mode disabled (`APP_ENV=production`).
- [x] Production startup validation accepts only external TLS PostgreSQL, HTTPS Supabase auth endpoints matching `SUPABASE_URL`, and HTTPS frontend origin.
- [ ] Database backup configured.
- [x] MFA policy decided (`ADR-007` Option A: `ADMIN` `aal2` enforced; `LABORATORY` MFA deferred to pre-commercial gate).
- [x] Private Supabase Storage bucket, MIME/size limits, and backend signed URLs tested (`ADR-008`).
- [x] Rate-limiting policy approved and implemented (`ADR-008` in-memory limiter; `RATE_LIMIT_REQUESTS_PER_MINUTE`).
- [x] Auth JWT issuer/audience/signature validation tested.
- [x] Cross-tenant and role-escalation security tests pass (`backend/tests/security/`).
- [x] Demo data clearly labelled synthetic (`docs/DEMO_SCRIPT.md`).
- [x] No real customer or lab data in fixtures or `knowledge/`.
- [ ] `README.md` setup verified from a clean clone.
- [ ] Demo script rehearsed.
