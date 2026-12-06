# Security Threat Model

Canonical security specification maintained by **Founder 3** (testing/verification) with **Founder 2** (server-side enforcement in `backend/app/security/`).

## Assets
- User accounts and sessions.
- Business identities and registration documents.
- Private material records and buyer requirements.
- Laboratory reports and test results.
- Commercial prices and enquiries.
- API keys, Supabase service-role credentials, and database credentials.
- Audit and impact records.

## Threats and Controls
| Threat | Control | Implementation Status / Notes |
|---|---|---|
| Account takeover | Managed Supabase Auth, session controls, and `ADMIN` `aal2` MFA policy per `ADR-007` | Backend validates JWKS signature, issuer, audience, expiry, required claims, and `aal == "aal2"` for `ADMIN` accounts (`403 MFA_REQUIRED`). Laboratory MFA remains a pre-commercial release gate. |
| Cross-tenant access | Organisation membership and resource ownership checks on every request in `backend/app/security/` and `services/` | Required for MVP |
| Fake business | Admin verification (`PENDING_VERIFICATION` cannot publish listings/requirements or enquire) and registration document review | Required for MVP |
| Fake laboratory | Admin approval of `lab_profiles`, scope validation, and clear attribution labels | Required for MVP |
| False supplier attributes | Explicit provenance (`source_type`) vs verification (`verification_status`) and independent lab testing | Required for MVP |
| Forged lab report | Restricted lab accounts, append-only `lab_test_results`, original file preservation, audit trail | Required for MVP |
| Prompt injection | Treat descriptions/docs as untrusted data, read-only narrow ADK tools, no instruction-following from retrieved content | Required for MVP |
| AI hallucination | Curated knowledge retrieval with verified `source_ids`, Pydantic validation (`extra="forbid"`) | Required for MVP |
| Malicious upload | Private storage, MIME/size/magic-byte validation, and pre-commercial malware scanning | Implemented in `evidence.py` / `evidence_service.py`: MIME allowlist (`application/pdf`, `image/png`, `image/jpeg`), magic-byte checks (`415`), 10 MB limit (`413`), and short-lived signed URLs. Malware scanning deferred (`ADR-008`). |
| API abuse | Request rate limiting and payload size limits | Implemented via `InMemoryRateLimiter` (`backend/app/core/rate_limit.py`) using `RATE_LIMIT_REQUESTS_PER_MINUTE` on `/api/v1/*` routes (`429 RATE_LIMIT_EXCEEDED`). |
| Secret leakage | Server-only credentials; no secrets in frontend variables or logs | Keep credentials in backend/host secret configuration. Unexpected exception text and tracebacks are not logged by the API handler. |
| Impact fraud | Count only `COMPLETED` exchanges with supporting records and documented baselines | Required for MVP |
| Admin misuse | Platform-role enforcement (`users.platform_role = ADMIN`), mandatory reasons, audit logs, and `aal2` MFA | Admin routes enforce platform role, `aal2` MFA claim, mandatory reasons, and audit logs (`ADR-007` Option A). |

## Private Storage & Pre-Commercial Scope
- Evidence upload (`POST /api/v1/materials/{passport_id}/evidence`) and signed-download (`GET /api/v1/evidence/{evidence_id}/download-url`) routes mediate private Supabase Storage access via `SUPABASE_SERVICE_ROLE_KEY`, enforcing MIME allowlists, magic bytes, 10 MB limits, and ownership/lab authorization.
- Malware scanning remains a pre-commercial requirement; do not claim it is active without an integrated scanner.

## Required Security Tests (`backend/tests/security/`)
- Supplier A cannot read or modify Supplier B's private draft.
- Buyer A cannot read Buyer B's private requirement.
- Unverified (`PENDING_VERIFICATION`) or `SUSPENDED` business cannot publish listings, activate requirements, or create enquiries.
- Unassigned lab cannot read or submit results for a verification request.
- Non-admin user cannot call `/admin/*` routes.
- Evidence upload/download authorization, MIME/magic-byte rejection (`415`), oversized payload rejection (`413`), and signed-URL issuance pass (`test_evidence_api.py`, `test_evidence_security.py`).
- Rate limiting (`429 RATE_LIMIT_EXCEEDED`) and `ADMIN` `aal2` MFA enforcement (`403 MFA_REQUIRED`) pass (`test_authentication.py`, `test_rate_limit_and_mfa.py`).
- Prompt injection cannot reveal secrets, forge `LAB_VERIFIED` status, or invoke unapproved tools.
- Invalid quantity, unit, MIME type, oversized upload, and illegal state transitions are rejected.

## Incident Basics
- Revoke compromised credentials (`SUPABASE_SERVICE_ROLE_KEY`, `GOOGLE_API_KEY`, DB password).
- Disable affected account or integration.
- Preserve relevant `audit_logs` evidence.
- Identify affected records.
- Notify responsible team members.
- Assess legal/customer notification duties before commercial launch.
