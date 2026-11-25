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
| Account takeover | Managed Supabase Auth, session controls, and MFA policy per `ADR-007` | Backend JWT verification + MFA policy (`ADR-007` pending founder approval) |
| Cross-tenant access | Organisation membership and resource ownership checks on every request in `backend/app/security/` and `services/` | Required for MVP |
| Fake business | Admin verification (`PENDING_VERIFICATION` cannot publish listings/requirements or enquire) and registration document review | Required for MVP |
| Fake laboratory | Admin approval of `lab_profiles`, scope validation, and clear attribution labels | Required for MVP |
| False supplier attributes | Explicit provenance (`source_type`) vs verification (`verification_status`) and independent lab testing | Required for MVP |
| Forged lab report | Restricted lab accounts, append-only `lab_test_results`, original file preservation, audit trail | Required for MVP |
| Prompt injection | Treat descriptions/docs as untrusted data, read-only narrow ADK tools, no instruction-following from retrieved content | Required for MVP |
| AI hallucination | Curated knowledge retrieval with verified `source_ids`, Pydantic validation (`extra="forbid"`) | Required for MVP |
| Malicious upload | Server-side MIME allowlist (`application/pdf`, `image/png`, `image/jpeg`), size cap (`MAX_UPLOAD_SIZE_BYTES`), private Supabase Storage bucket | Automated malware scanning is a **pre-commercial launch** gate (`ADR-008`), not active in MVP |
| API abuse | Configurable request rate limiting (`RATE_LIMIT_REQUESTS_PER_MINUTE`, HTTP `429`) and payload size limits | In-memory MVP middleware per `ADR-008` |
| Secret leakage | Server-only `GOOGLE_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY`; never in `VITE_*` env vars or logs | Required for MVP |
| Impact fraud | Count only `COMPLETED` exchanges with supporting records and documented baselines | Required for MVP |
| Admin misuse | Platform-role enforcement (`users.platform_role = ADMIN`), mandatory reasons, audit logs, MFA per `ADR-007` | Required for MVP |

## Private Storage Access Rules
- Upload and signed download URL generation are mediated exclusively by FastAPI using `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_STORAGE_BUCKET`.
- Signed URLs expire quickly (`SIGNED_URL_TTL_SECONDS`, default `300` seconds) and are issued only after verifying resource ownership or match/enquiry/lab assignment.
- Registration documents and evidence files must never be placed in public buckets.

## Required Security Tests (`backend/tests/security/`)
- Supplier A cannot read or modify Supplier B's private draft.
- Buyer A cannot read Buyer B's private requirement.
- Unverified (`PENDING_VERIFICATION`) or `SUSPENDED` business cannot publish listings, activate requirements, or create enquiries.
- Unassigned lab cannot read or submit results for a verification request.
- Non-admin user cannot call `/admin/*` routes.
- Expired or unauthorised evidence signed URL request is rejected (`403`).
- Prompt injection cannot reveal secrets, forge `LAB_VERIFIED` status, or invoke unapproved tools.
- Invalid quantity, unit, MIME type, oversized upload, and illegal state transitions are rejected.

## Incident Basics
- Revoke compromised credentials (`SUPABASE_SERVICE_ROLE_KEY`, `GOOGLE_API_KEY`, DB password).
- Disable affected account or integration.
- Preserve relevant `audit_logs` evidence.
- Identify affected records.
- Notify responsible team members.
- Assess legal/customer notification duties before commercial launch.
