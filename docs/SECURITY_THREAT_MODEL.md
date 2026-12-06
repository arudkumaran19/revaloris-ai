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
| Account takeover | Managed Supabase Auth, session controls, and MFA policy per `ADR-007` | Backend validates JWKS signature, issuer, audience, expiry, and required claims. Production startup requires `SUPABASE_URL`, issuer, and JWKS to match the same hosted Supabase project. MFA/`aal2` is not enforced; ADR-007 is unresolved. |
| Cross-tenant access | Organisation membership and resource ownership checks on every request in `backend/app/security/` and `services/` | Required for MVP |
| Fake business | Admin verification (`PENDING_VERIFICATION` cannot publish listings/requirements or enquire) and registration document review | Required for MVP |
| Fake laboratory | Admin approval of `lab_profiles`, scope validation, and clear attribution labels | Required for MVP |
| False supplier attributes | Explicit provenance (`source_type`) vs verification (`verification_status`) and independent lab testing | Required for MVP |
| Forged lab report | Restricted lab accounts, append-only `lab_test_results`, original file preservation, audit trail | Required for MVP |
| Prompt injection | Treat descriptions/docs as untrusted data, read-only narrow ADK tools, no instruction-following from retrieved content | Required for MVP |
| AI hallucination | Curated knowledge retrieval with verified `source_ids`, Pydantic validation (`extra="forbid"`) | Required for MVP |
| Malicious upload | Private storage, MIME/size validation, and malware scanning | Evidence upload/download routes and storage integration are not implemented. MIME/size settings are not enforced; malware scanning is deferred (`ADR-008`). |
| API abuse | Request rate limiting and payload size limits | No rate-limiting middleware is present; `RATE_LIMIT_REQUESTS_PER_MINUTE` is unused. ADR-008 is proposed, not approved. |
| Secret leakage | Server-only credentials; no secrets in frontend variables or logs | Keep credentials in backend/host secret configuration. Unexpected exception text and tracebacks are not logged by the API handler. |
| Impact fraud | Count only `COMPLETED` exchanges with supporting records and documented baselines | Required for MVP |
| Admin misuse | Platform-role enforcement (`users.platform_role = ADMIN`), mandatory reasons, audit logs, and an approved MFA policy | Admin routes enforce platform role and record decisions; MFA remains unresolved and is not enforced (`ADR-007`). |

## Deferred Private Storage Requirements
- Evidence upload and signed-download endpoints are not registered in the current FastAPI application.
- Supabase storage settings exist but are not connected to upload, download, or access-control flows. MIME and size settings are not currently enforced.
- When implemented, FastAPI must mediate private storage access, authorize resource ownership or lab assignment, use short-lived signed URLs, and keep evidence out of public buckets.
- Malware scanning remains a pre-commercial requirement; do not claim it is active without an integrated scanner.

## Required Security Tests (`backend/tests/security/`)
- Supplier A cannot read or modify Supplier B's private draft.
- Buyer A cannot read Buyer B's private requirement.
- Unverified (`PENDING_VERIFICATION`) or `SUSPENDED` business cannot publish listings, activate requirements, or create enquiries.
- Unassigned lab cannot read or submit results for a verification request.
- Non-admin user cannot call `/admin/*` routes.
- Evidence upload/download authorization and signed-URL expiry tests are deferred until those routes exist.
- Prompt injection cannot reveal secrets, forge `LAB_VERIFIED` status, or invoke unapproved tools.
- Invalid quantity, unit, MIME type, oversized upload, and illegal state transitions are rejected.

## Incident Basics
- Revoke compromised credentials (`SUPABASE_SERVICE_ROLE_KEY`, `GOOGLE_API_KEY`, DB password).
- Disable affected account or integration.
- Preserve relevant `audit_logs` evidence.
- Identify affected records.
- Notify responsible team members.
- Assess legal/customer notification duties before commercial launch.
