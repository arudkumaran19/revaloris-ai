# API Contracts

Base path: `/api/v1`. Content-Type: `application/json` (except `multipart/form-data` for file uploads).  
Authentication: `Authorization: Bearer <supabase_access_token>` required on all endpoints except `GET /health` (unprefixed root health endpoint returning `{"status": "ok", "service": "revaloris-api"}`).

## Standard Envelopes

Every `/api/v1/*` response uses one of these envelopes:

### Success
```json
{
  "success": true,
  "data": {}
}
```

### Error
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable message"
  }
}
```

> **Schema Alignment Note:** The `data` payload of `POST /api/v1/materials/ai/extract` MUST validate against `contracts/ai-extraction.schema.json`, and each match object in `POST /api/v1/requirements/{id}/matches` or `GET /api/v1/matches/{id}` MUST validate against `contracts/match-response.schema.json`.

---

## Routes Catalogue

### Identity & Business Onboarding
| Method | Path | Purpose | Auth / Role & Ownership | Key Request / Response & Errors |
|---|---|---|---|---|
| `GET` | `/users/me` | Current user profile, `platform_role`, and memberships | Authenticated user | Resp: `{user_id, email, full_name, platform_role, memberships[]}` · `401` |
| `POST` | `/businesses` | Register business organisation | Authenticated user | Req: `{legal_name, registration_number?, industry_category?, business_type, business_roles[], address, district, contact_email, contact_number, representative_name}` · Resp (`201`): `{business_id, verification_status: "PENDING_VERIFICATION"}` · `422` |
| `GET` | `/businesses/me` | List current user's businesses | Authenticated org member | Resp: `{businesses[]}` · `401` |

### Categories & Curated Application Knowledge
| Method | Path | Purpose | Auth / Role & Ownership | Key Request / Response & Errors |
|---|---|---|---|---|
| `GET` | `/categories` | List active material categories | Authenticated user | Resp: `{categories: [{id, code, label, parent_id, is_active}]}` · `401` |
| `GET` | `/applications` | Search curated application profiles | Authenticated user (query: `category_code?`, `material?`) | Resp: `{applications[]}` (only grounded records with `validation_status` in `CANDIDATE_WITH_SOURCES`, `ESTABLISHED_REFERENCE` and non-empty `source_ids`; ungrounded profiles returned only if explicitly filtered for admin review) · `401`, `422` |

### Material Passports, AI Extraction & Evidence
| Method | Path | Purpose | Auth / Role & Ownership | Key Request / Response & Errors |
|---|---|---|---|---|
| `POST` | `/materials` | Create passport draft | Authenticated `SUPPLIER` member (allowed while `PENDING_VERIFICATION` or `ACTIVE`; rejected if `SUSPENDED`/`REJECTED`) | Req: Material create payload (below) · Resp (`201`): `{passport_id, listing_status: "DRAFT", verification_status}` · `403`, `422` |
| `GET` | `/materials` | Search published listings (or own org drafts via `?mine=true`) | Authenticated user; public/buyer search returns only `listing_status = PUBLISHED` | Query: `category_code?`, `district?`, `q?`, `mine?`, `page`, `page_size` · Resp: `{items[], total, page, page_size}` · `401` |
| `GET` | `/materials/{id}` | Get passport details | Owner supplier member, matched/enquired buyer (for `PUBLISHED`), assigned lab, or `ADMIN` | Resp: Full passport + `attributes[]` (each with `source_type` and `verification_status`) + `evidence[]` · `403`, `404` |
| `PATCH` | `/materials/{id}` | Update owned draft/listing | Owning `SUPPLIER` member (`listing_status` not `SUSPENDED`/`ARCHIVED`) | Req: Partial update fields · Resp: Updated passport · `403`, `404`, `409`, `422` |
| `POST` | `/materials/{id}/publish` | Publish eligible listing | Owning `SUPPLIER` member; business MUST be `ACTIVE` | Req: `{}` · Transitions `DRAFT`/`PAUSED` → `PUBLISHED` · `403 BUSINESS_NOT_VERIFIED`, `409 INVALID_STATE_TRANSITION`, `422` |
| `POST` | `/materials/ai/extract` | AI-assisted draft extraction | Authenticated `SUPPLIER` member | Req: `{"description": "...", "context?": "..."}` · Resp `data`: validates against `contracts/ai-extraction.schema.json` · `401`, `422`, `429`, `502` |
| `POST` | `/materials/{id}/evidence` | Upload private supporting evidence file | Owning `SUPPLIER` member (`multipart/form-data`: `file`, `evidence_type`, `issuer?`) | Enforces allowed MIME (`application/pdf`, `image/png`, `image/jpeg`) & `MAX_UPLOAD_SIZE_BYTES`; stores in private Supabase bucket · Resp (`201`): `{evidence_id, evidence_type, created_at}` · `403`, `413`/`422 FILE_TOO_LARGE`, `422 UNSUPPORTED_MEDIA_TYPE` |
| `GET` | `/evidence/{id}/download-url` | Generate short-lived signed URL for private evidence or lab report | Owning supplier, matched/enquired buyer (for `PUBLISHED` passport), assigned lab, or `ADMIN` | Resp: `{signed_url, expires_in_seconds}` (TTL e.g. 300s) · `403 PERMISSION_DENIED`, `404` |

### Buyer Requirements, Matching & Value Calculator
| Method | Path | Purpose | Auth / Role & Ownership | Key Request / Response & Errors |
|---|---|---|---|---|
| `POST` | `/requirements` | Create buyer requirement (`DRAFT` or `ACTIVE`) | Authenticated `BUYER` member (`ACTIVE` business required to set `status = ACTIVE`; `PENDING_VERIFICATION` may only save `DRAFT`) | Req: `{category_code, intended_application, required_quantity, quantity_unit, availability_frequency?, specifications, conventional_unit_cost?, budget_per_unit?, currency, preferred_location?, preferred_district?, status?}` · Resp (`201`): `{requirement_id, status}` · `403 BUSINESS_NOT_VERIFIED`, `422` |
| `GET` | `/requirements` | List own business requirements | Authenticated `BUYER` member (filtered strictly to caller's `buyer_business_id`) | Resp: `{items[]}` · `401`, `403` |
| `POST` | `/requirements/{id}/matches` | Deterministically calculate & store candidate matches | Owning `BUYER` member (business `ACTIVE`, requirement `ACTIVE`) | Resp: `{requirement_id, matches: [MatchResponse]}` · `403`, `404`, `409` |
| `GET` | `/matches/{id}` | Get match details and breakdown | Owning buyer, matched supplier (for `PUBLISHED` passport), or `ADMIN` | Resp `data`: validates against `contracts/match-response.schema.json` · `403`, `404` |
| `POST` | `/matches/{id}/explain` | AI natural-language explanation of an existing match | Owning buyer or matched supplier | Req: `{}` · Uses stored deterministic breakdown + missing info only · Resp: `MatchResponse` with non-null `explanation` · `403`, `404`, `429` |
| `POST` | `/value/calculate` | Deterministic Circular Value Calculator (`FR-10`) | Authenticated user | Req: `{conventional_cost_per_unit, material_cost, transport_cost, processing_cost, testing_cost, handling_cost, storage_cost, usable_yield_ratio, unit, currency}` (`0 < usable_yield_ratio <= 1`) · Resp: `{alternative_cost_per_functional_unit, conventional_cost_per_functional_unit, estimated_savings_per_functional_unit, break_even_material_price, unit, currency, status: "ESTIMATE", missing_assumptions[]}` · `422` |

### Enquiries, Samples & Exchanges
| Method | Path | Purpose | Auth / Role & Ownership | Key Request / Response & Errors |
|---|---|---|---|---|
| `POST` | `/enquiries` | Create enquiry from authorised match | Owning `BUYER` member (`ACTIVE` business; match not `INELIGIBLE`; listing `PUBLISHED`) | Req: `{match_id, requested_quantity, quantity_unit, proposed_price?, currency}` · Resp (`201`): `{enquiry_id, status: "SUBMITTED"}` · `403 BUSINESS_NOT_VERIFIED`, `409 MATCH_NOT_ELIGIBLE`, `422` |
| `GET` | `/enquiries` | List enquiries for caller's business | Authenticated `BUYER` or `SUPPLIER` member (scoped to own business) | Resp: `{items[]}` · `401` |
| `PATCH` | `/enquiries/{id}` | Valid enquiry state transition | Participating `BUYER` or `SUPPLIER` per transition table | Req: `{status, proposed_price?, requested_quantity?}` · Resp: Updated enquiry · `403`, `404`, `409 INVALID_STATE_TRANSITION` |
| `POST` | `/enquiries/{id}/samples` | Request sample for evaluation | Participating `BUYER` member | Req: `{sample_reference?}` · Creates `samples` row (`REQUESTED`) & transitions enquiry → `SAMPLE_REQUESTED` · Resp (`201`): `{sample_id, sample_reference, status: "REQUESTED"}` · `403`, `409` |
| `PATCH` | `/samples/{id}` | Update sample dispatch/receipt status | Participating `SUPPLIER` (`REQUESTED` → `DISPATCHED`) or `BUYER`/`LABORATORY` (`DISPATCHED` → `RECEIVED`) | Req: `{status}` · Syncs enquiry to `SAMPLE_RECEIVED` when received · `403`, `404`, `409 INVALID_STATE_TRANSITION` |
| `POST` | `/enquiries/{id}/agreement` | Record commercial agreement | Participating `BUYER` or `SUPPLIER` (after review/acceptance) | Req: `{confirmed_quantity, quantity_unit, agreed_price?, currency}` · Transitions enquiry → `AGREEMENT_REACHED`, creates `exchanges` (`AGREED`) · `403`, `409` |
| `POST` | `/enquiries/{id}/complete` | Record completed exchange | Participating `BUYER` or `SUPPLIER` (requires `confirmed_quantity > 0`, `completion_date`, and evidence/attestation) | Req: `{confirmed_quantity, quantity_unit, completion_date, completion_evidence_path?, baseline_disposal_route?}` · Transitions enquiry & exchange → `COMPLETED`; creates `impact_records` · `403`, `409`, `422` |

### Laboratory Verification
| Method | Path | Purpose | Auth / Role & Ownership | Key Request / Response & Errors |
|---|---|---|---|---|
| `POST` | `/labs/profile` | Register laboratory profile & scope | Authenticated `LABORATORY` business member | Req: `{accreditation_reference?, approved_scope}` · Resp (`201`): `{lab_id, verification_status: "PENDING_VERIFICATION"}` · `403`, `422` |
| `POST` | `/verification-requests` | Request laboratory testing | Owning `SUPPLIER` or participating `BUYER`; target `lab_id` (if supplied) must be `APPROVED` | Req: `{passport_id, lab_id?, enquiry_id?, requested_tests[]}` · Resp (`201`): `{verification_request_id, status: "REQUESTED" | "ASSIGNED"}` · `403`, `422` |
| `GET` | `/lab/requests` | List verification requests assigned to caller's lab | Authenticated `LABORATORY` member (`APPROVED` lab profile; scoped strictly to `lab_id`) | Resp: `{items[]}` · `403` |
| `PATCH` | `/lab/requests/{id}/sample-received` | Acknowledge sample receipt by lab | Assigned `LABORATORY` member | Req: `{received_at?}` · Transitions `ASSIGNED` → `SAMPLE_RECEIVED` · `403`, `404`, `409` |
| `POST` | `/lab/requests/{id}/results` | Submit lab test measurements & report | Assigned `LABORATORY` member (`multipart/form-data` or JSON + uploaded report path); must be within `approved_scope` | Req: `{results: [{attribute_name, result_value?, result_text?, unit?, method, test_date}], report_file?}` · Appends `lab_test_results`, sets attribute `source_type = LAB_SUBMITTED` & `verification_status = LAB_VERIFIED`, audit-logs · `403`, `409`, `422` |

### Analytics, Moderation & Administration
| Method | Path | Purpose | Auth / Role & Ownership | Key Request / Response & Errors |
|---|---|---|---|---|
| `GET` | `/analytics/dashboard` | Role-specific summary metrics | Authenticated user (scoped by role/org) | Resp: `{listings_count, active_requirements, potential_matches, open_enquiries, completed_exchanges, estimated_savings}` · `401` |
| `GET` | `/analytics/impact` | Supported circular impact metrics | Authenticated user (platform aggregate or org-scoped) | Resp: Separates `registered_quantity`, `matched_quantity`, `completed_exchange_quantity`, `supported_diversion_quantity` (excludes unverified AI recommendations) · `401` |
| `POST` | `/reports` | Report suspicious listing or requirement | Authenticated user | Req: `{resource_type, resource_id, reason, details?}` · Resp (`201`): `{report_id, status: "OPEN"}` · `401`, `422` |
| `PATCH` | `/admin/businesses/{id}/verify` | Approve, reject, or request info for business | Platform `ADMIN` (`users.platform_role = ADMIN`) | Req: `{decision: "ACTIVE" | "REJECTED" | "INFO_REQUESTED" | "SUSPENDED", reason}` (`reason` mandatory) · Audit-logged · `403`, `404`, `409`, `422` |
| `PATCH` | `/admin/labs/{id}/verify` | Approve, suspend, or reject laboratory profile | Platform `ADMIN` | Req: `{verification_status: "APPROVED" | "REJECTED" | "SUSPENDED", reason}` · Audit-logged · `403`, `404`, `422` |
| `POST` | `/admin/categories` | Add material category | Platform `ADMIN` | Req: `{code, label, description?, parent_id?}` · Resp (`201`) · `403`, `409`, `422` |
| `PATCH` | `/admin/categories/{code}` | Update/deactivate category | Platform `ADMIN` | Req: `{label?, description?, is_active?}` · `403`, `404`, `422` |
| `GET` | `/admin/reports` | List moderation reports | Platform `ADMIN` | Query: `status?` · Resp: `{items[]}` · `403` |
| `PATCH` | `/admin/reports/{id}` | Resolve or dismiss report | Platform `ADMIN` | Req: `{status: "UNDER_REVIEW" | "RESOLVED_ACTION_TAKEN" | "DISMISSED", resolution_note}` · Audit-logged · `403`, `404`, `422` |
| `POST` | `/admin/materials/{id}/suspend` | Suspend misleading/ineligible listing | Platform `ADMIN` | Req: `{reason}` · Sets `listing_status = SUSPENDED`, blocks new enquiries, audit-logged · `403`, `404`, `422` |
| `POST` | `/admin/verification-requests/{id}/assign` | Assign verification request to approved lab | Platform `ADMIN` (or authorised workflow coordinator) | Req: `{lab_id}` · Sets `status = ASSIGNED` · `403`, `404`, `409`, `422` |
| `GET` | `/admin/audit-logs` | Inspect audit trail | Platform `ADMIN` | Query: `resource_type?`, `organisation_id?`, `page`, `page_size` · Resp: `{items[], total}` · `403` |

---

## Canonical Payload Examples

### Material Create Request (`POST /api/v1/materials`)
```json
{
  "material_name": "Rice Husk",
  "category_code": "AGRICULTURAL_BYPRODUCT",
  "source_process": "Rice Milling",
  "description": "Clean dry rice husk generated weekly from parboiled rice milling.",
  "quantity": 500,
  "unit": "KG",
  "availability_frequency": "WEEKLY",
  "location": "Anuradhapura Industrial Zone",
  "district": "Anuradhapura",
  "storage_conditions": "Covered dry shed",
  "contamination_notes": "No chemical additives",
  "unit_price": 12.5,
  "price_currency": "LKR",
  "attributes": [
    {
      "name": "moisture_content",
      "numeric_value": 12,
      "unit": "PERCENT",
      "source_type": "SUPPLIER_DECLARED"
    }
  ]
}
```

### AI Extraction Response (`POST /api/v1/materials/ai/extract`)
Validates strictly against `contracts/ai-extraction.schema.json` inside the `data` envelope:
```json
{
  "success": true,
  "data": {
    "material_name": "Pineapple Peels",
    "category_code": "FOOD_PROCESSING_BYPRODUCT",
    "source_process": "Fruit Processing",
    "quantity": 300,
    "unit": "KG",
    "availability_frequency": "WEEKLY",
    "attributes": [],
    "missing_fields": ["location", "moisture_content", "storage_condition"],
    "provenance": "AI_EXTRACTED",
    "requires_user_confirmation": true
  }
}
```

### Match Response (`GET /api/v1/matches/{id}`)
Validates strictly against `contracts/match-response.schema.json` inside the `data` envelope:
```json
{
  "success": true,
  "data": {
    "match_id": "550e8400-e29b-41d4-a716-446655440000",
    "eligibility": "PROVISIONAL",
    "score": 82.0,
    "breakdown": {
      "process_compatibility": 90,
      "quality_compatibility": 70,
      "quantity_compatibility": 100,
      "logistics": 80,
      "economics": 75,
      "supply_consistency": 90
    },
    "missing_information": ["Laboratory moisture verification"],
    "explanation": null
  }
}
```

---

## State Transitions Matrix

Controlled enums are defined in `docs/DATABASE_SCHEMA.md`. Required transitions:

| Resource | Previous State | Next State | Authorised Actor | Required Conditions | Reversible? |
|---|---|---|---|---|---|
| `businesses` | `PENDING_VERIFICATION` / `INFO_REQUESTED` | `ACTIVE` / `REJECTED` / `INFO_REQUESTED` | `ADMIN` | Non-empty `reason`; audit-logged | `INFO_REQUESTED` → `ACTIVE`; `ACTIVE` ↔ `SUSPENDED` |
| `material_passports` | `DRAFT` / `PAUSED` | `PUBLISHED` | Owning `SUPPLIER` | Owning business `verification_status = ACTIVE`; positive quantity | Yes (`PUBLISHED` ↔ `PAUSED`) |
| `material_passports` | `DRAFT` / `PUBLISHED` / `PAUSED` | `SUSPENDED` | `ADMIN` | Moderation `reason`; blocks new enquiries | Yes (by `ADMIN` review) |
| `enquiries` | `SUBMITTED` | `RECEIVED` / `UNDER_DISCUSSION` / `REJECTED` / `CANCELLED` | Participating `SUPPLIER` (or `BUYER` for `CANCELLED`) | Listing `PUBLISHED`; participating orgs `ACTIVE` | No once `REJECTED`/`CANCELLED` |
| `enquiries` | `RECEIVED` / `UNDER_DISCUSSION` | `SAMPLE_REQUESTED` | Participating `BUYER` | Via `POST /enquiries/{id}/samples` | No |
| `samples` | `REQUESTED` → `DISPATCHED` → `RECEIVED` → `TESTED` | Next step | `SUPPLIER` (`DISPATCHED`); `BUYER`/`LAB` (`RECEIVED`); `LAB` (`TESTED`) | Valid sample reference | No |
| `enquiries` | `SAMPLE_REQUESTED` / `SAMPLE_RECEIVED` | `TECHNICAL_REVIEW` / `ACCEPTED` / `REJECTED` | Participating `BUYER` | Sample/lab results reviewed | No once `REJECTED` |
| `enquiries` | `ACCEPTED` / `TECHNICAL_REVIEW` | `AGREEMENT_REACHED` | Participating `BUYER` or `SUPPLIER` | Via `POST /enquiries/{id}/agreement` with `confirmed_quantity > 0` | Yes → `CANCELLED` |
| `enquiries` | `AGREEMENT_REACHED` | `COMPLETED` | Participating `BUYER` or `SUPPLIER` | Via `POST /enquiries/{id}/complete` (idempotent; single exchange record; evidence/attestation) | **No** (append-only) |
| `verification_requests` | `REQUESTED` → `ASSIGNED` → `SAMPLE_RECEIVED` → `IN_TESTING` → `RESULTS_SUBMITTED` | Next step | `ADMIN`/workflow (`ASSIGNED`); assigned `LAB` (later steps) | Lab `APPROVED` and test within `approved_scope` | No once `RESULTS_SUBMITTED` |

---

## Error Codes & HTTP Statuses
- **Error codes:** `AUTH_REQUIRED`, `MFA_REQUIRED`, `PERMISSION_DENIED`, `BUSINESS_NOT_VERIFIED`, `MATERIAL_NOT_FOUND`, `REQUIREMENT_NOT_FOUND`, `INVALID_ATTRIBUTE`, `INSUFFICIENT_EVIDENCE`, `MATCH_NOT_ELIGIBLE`, `INVALID_STATE_TRANSITION`, `FILE_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`, `VALIDATION_ERROR`, `RATE_LIMIT_EXCEEDED`.
- **HTTP codes:** `200` success; `201` created; `400` business-rule error; `401` unauthenticated; `403` forbidden/unverified; `404` not found; `409` state conflict/duplicate completion; `422` validation failure; `429` rate limit; `502` upstream AI failure; `500` unexpected error.

All state transitions, ownership checks, and validation rules are enforced by backend services (`backend/app/services/` and `backend/app/security/`).
