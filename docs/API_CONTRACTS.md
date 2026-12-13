# API Contracts

Base path: `/api/v1`. Content-Type: `application/json` (except `multipart/form-data` for file uploads).  
Authentication: `Authorization: Bearer <supabase_access_token>` required on all endpoints except `GET /health` (unprefixed root health endpoint returning `{"status": "ok", "service": "revaloris-api"}`).

Production startup requires `APP_ENV=production` with a non-loopback PostgreSQL `DATABASE_URL` using credentials and TLS (`sslmode=require`, `verify-ca`, or `verify-full`), HTTPS Supabase JWKS/issuer URLs, and an HTTPS frontend origin. Platform administrators must authenticate with MFA (`aal2`), enforced server-side (`403 MFA_REQUIRED`). Sliding-window per-caller rate limiting is enforced on `/api/v1/*` routes using `RATE_LIMIT_REQUESTS_PER_MINUTE` (exempting `/health` and CORS `OPTIONS` preflights).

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
| `POST` | `/businesses` | Register business organisation | Authenticated user | Req: `{legal_name, registration_number?, industry_category?, business_type, business_roles[], membership_role, address, district, contact_email, contact_number, representative_name}` · Resp (`201`): `{business_id, verification_status: "PENDING_VERIFICATION"}` · `422` |
| `GET` | `/businesses/me` | List current user's businesses | Authenticated org member | Resp: `{businesses[]}` · `401` |

### Categories & Curated Application Knowledge

| Method | Path | Purpose | Auth / Role & Ownership | Key Request / Response & Errors |
|---|---|---|---|---|
| `GET` | `/categories` | List active material categories | Authenticated user | Resp: `{categories: [{id, code, label, parent_id, is_active}]}` · `401` |
| `GET` | `/applications` | Search curated application profiles | Authenticated user (query: `category_code?`, `material?`) | Resp: `{applications[]}` (only grounded records with `validation_status` in `CANDIDATE_WITH_SOURCES`, `ESTABLISHED_REFERENCE` and non-empty `source_ids`; ungrounded profiles returned only if explicitly filtered for admin review) · `401`, `422` |
| `POST` | `/applications/explain` | Summarize source-grounded application profiles using AI | Authenticated user (body: `{category_code?, material?, material_attributes?}`) | Resp: `{discovery, summary, cited_source_ids[]}` (cites only verified `source_ids` from curated records) · `401`, `422`, `502` |

### Material Passports, AI Extraction & Evidence

| Method | Path | Purpose | Auth / Role & Ownership | Key Request / Response & Errors |
|---|---|---|---|---|
| `POST` | `/materials` | Create passport draft | Authenticated `SUPPLIER` member (allowed while `PENDING_VERIFICATION` or `ACTIVE`; rejected if `SUSPENDED`/`REJECTED`) | Req: Material create payload (below) · Resp (`201`): `{passport_id, listing_status: "DRAFT", verification_status}` · `403`, `422` |
| `GET` | `/materials` | Search published listings (or own org drafts via `?mine=true`) | Authenticated user; public/buyer search returns only `listing_status = PUBLISHED` | Query: `category_code?`, `district?`, `q?`, `mine?`, `page`, `page_size` · Resp: `{items[], total, page, page_size}` · `401` |
| `GET` | `/materials/{id}` | Get passport details | Owning supplier member or platform `ADMIN` (buyer and assigned-lab reads are not implemented) | Resp: Full passport + `attributes[]` (each with `source_type` and `verification_status`) + `evidence[]` · `403`, `404` |
| `PATCH` | `/materials/{id}` | Update owned draft/listing | Owning `SUPPLIER` member (`listing_status` not `SUSPENDED`/`ARCHIVED`) | Req: Partial update fields · Resp: Updated passport · `403`, `404`, `409`, `422` |
| `POST` | `/materials/{id}/publish` | Publish eligible listing | Owning `SUPPLIER` member; business MUST be `ACTIVE` | Req: `{}` · Transitions `DRAFT`/`PAUSED` → `PUBLISHED` · `403 BUSINESS_NOT_VERIFIED`, `409 INVALID_STATE_TRANSITION`, `422` |
| `POST` | `/materials/ai/extract` | AI-assisted draft extraction | Authenticated `SUPPLIER` member | Req: `{"description": "...", "context?": "..."}` · Resp `data`: validates against `contracts/ai-extraction.schema.json` · `401`, `422`, `429`, `502` |
| `POST` | `/materials/{id}/evidence` | Upload private supporting evidence | Owning active `SUPPLIER` member, or assigned `APPROVED` `LABORATORY` member uploading `LAB_CERTIFICATE` (`multipart/form-data`: `file`, `evidence_type`, `issuer?`) | Enforces max size (10 MB), MIME allowlist (`application/pdf`, `image/png`, `image/jpeg`), and magic-byte validation; stores in private bucket under UUID path; never exposes `file_path`; audit-logged · `403`, `404`, `409`, `413`, `415`, `422` |
| `GET` | `/evidence/{id}/download-url` | Generate short-lived signed download URL | Owning supplier, `ACTIVE` buyer (for `PUBLISHED` passport, excluding `BUSINESS_REGISTRATION`), assigned lab, or `ADMIN` | Resp: `{evidence_id, download_url, expires_in_seconds, expires_at, mime_type, evidence_type}` · Audit-logged · `403`, `404` |

### Buyer Requirements, Matching & Value Calculator

| Method | Path | Purpose | Auth / Role & Ownership | Key Request / Response & Errors |
|---|---|---|---|---|
| `POST` | `/requirements` | Create buyer requirement (`DRAFT` or `ACTIVE`) | Authenticated `BUYER` member (`ACTIVE` business required to set `status = ACTIVE`; `PENDING_VERIFICATION` may only save `DRAFT`) | Req: `{category_code, intended_application, required_quantity, quantity_unit, availability_frequency?, specifications, conventional_unit_cost?, budget_per_unit?, currency, preferred_location?, preferred_district?, status?}` · Resp (`201`): `{requirement_id, status}` · `403 BUSINESS_NOT_VERIFIED`, `422` |
| `GET` | `/requirements` | List own business requirements | Authenticated `BUYER` member (filtered strictly to caller's `buyer_business_id`) | Resp: `{items[]}` · `401`, `403` |
| `POST` | `/requirements/{id}/matches` | Deterministically calculate & store candidate matches | Owning `BUYER` member (business `ACTIVE`, requirement `ACTIVE`) | Resp: `{requirement_id, matches: [MatchResponse]}` · `403`, `404`, `409` |
| `GET` | `/matches/{id}` | Get match details and breakdown | Owning buyer, matched supplier (for `PUBLISHED` passport), or `ADMIN` | Resp `data`: validates against `contracts/match-response.schema.json` · `403`, `404` |
| `POST` | `/matches/{id}/explain` | AI natural-language explanation of an existing match | Owning buyer or matched supplier | Req: `{}` · Uses stored deterministic breakdown + missing info only · Resp: `MatchResponse` with non-null `explanation` · `403`, `404`, `429` |
| `POST` | `/value/calculate` | Deterministic Circular Value Calculator (`FR-10`) | Authenticated user | Req: `{conventional_cost_per_unit, material_cost, transport_cost, processing_cost, testing_cost, handling_cost, storage_cost, usable_yield_ratio, unit, currency}` · Resp: `{alternative_cost_per_functional_unit, conventional_cost_per_functional_unit, estimated_savings_per_functional_unit, break_even_material_price, calculation_breakdown, unit, currency, status: "ESTIMATE", missing_assumptions[]}` · `422` |
| `POST` | `/value/explain` | Deterministic sensitivity deltas + read-only AI value summary | Authenticated user | Req: `ValueCalculationRequest` · Resp: `{calculation, primary_cost_driver, sensitivities[], explanation}` · `401`, `422`, `502` |

Calculator inputs are all required, finite, and non-negative monetary values, except
`usable_yield_ratio`, which must satisfy `0 < Y <= 1`. All six alternative cost components are
per input unit; `conventional_cost_per_unit` is per functional unit. The `unit` field is one
shared `QuantityUnit` basis for input and functional output. `currency` is one uppercase
three-letter code shared by every cost; no unit or currency conversion is performed.

The calculation uses the documented FR-10 formula:
`C_a = (C_m + C_t + C_p + C_q + C_h + C_s) / Y`; savings are
`C_conventional - C_a`. Break-even material price is derived as
`Y * C_conventional - (C_t + C_p + C_q + C_h + C_s)` per input unit. A negative result is
returned as-is with an explanation that no non-negative material price reaches break-even.
`calculation_breakdown` reports each input as `USER_PROVIDED_UNVERIFIED_ESTIMATE`, the
intermediate cost totals, and that explanation when applicable.

Missing/null inputs are rejected with `422`; none are treated as zero. Decimal values are not
rounded to currency minor units and serialize as decimal strings. The response is always
labelled `ESTIMATE`; `missing_assumptions[]` states that submitted costs and yield were not
independently verified.

### Enquiries, Samples & Exchanges

| Method | Path | Purpose | Auth / Role & Ownership | Key Request / Response & Errors |
|---|---|---|---|---|
| `POST` | `/enquiries` | Create enquiry from authorised match | Owning `BUYER` member with an `ACTIVE` business; supplier business must also be `ACTIVE`; match not `INELIGIBLE`; listing `PUBLISHED` | Req: `{match_id, requested_quantity, quantity_unit, proposed_price?, currency}` · Resp (`201`): `{enquiry_id, status: "SUBMITTED"}` · `403 BUSINESS_NOT_VERIFIED`, `404`, `409 MATCH_NOT_ELIGIBLE`, `422` |
| `GET` | `/enquiries` | List enquiries visible to the caller's businesses | Active `BUYER` or `SUPPLIER` membership; scoped to those businesses | Resp: `{items: [{enquiry_id, match_id, buyer_business_id, supplier_business_id, requested_quantity, quantity_unit, proposed_price?, currency, status, created_at, updated_at}]}` · `401`, `403` |
| `PATCH` | `/enquiries/{id}` | Apply a documented enquiry state transition | Active participating `BUYER` or `SUPPLIER` with the role required by the transition table | Req: `{status, proposed_price?, requested_quantity?}` · Response: updated enquiry · `403`, `404`, `409 INVALID_STATE_TRANSITION`, `422` |
| `POST` | `/enquiries/{id}/samples` | Request sample for evaluation | Active `BUYER` member of the enquiry's buyer business; enquiry status `RECEIVED` or `UNDER_DISCUSSION` | Req: `{sample_reference?}` · Creates `samples` row (`REQUESTED`) & transitions enquiry → `SAMPLE_REQUESTED` · Resp (`201`): `{sample_id, sample_reference, status: "REQUESTED"}` · `404`, `409 INVALID_STATE_TRANSITION`, `422` |
| `PATCH` | `/samples/{id}` | Dispatch or receive a sample | Active participating `SUPPLIER` (`REQUESTED` → `DISPATCHED`) or `BUYER` (`DISPATCHED` → `RECEIVED`) | Req: `{status}` · Syncs enquiry to `SAMPLE_RECEIVED` when received · `403`, `404`, `409 INVALID_STATE_TRANSITION` |
| `POST` | `/enquiries/{id}/agreement` | Record commercial agreement | Active participating `BUYER` or `SUPPLIER`; enquiry must be `ACCEPTED` or `TECHNICAL_REVIEW` | Req: `{confirmed_quantity, quantity_unit, agreed_price?, currency}` · Positive finite quantity, nonnegative optional price, uppercase 3-letter currency · Atomically transitions enquiry → `AGREEMENT_REACHED` and creates one `AGREED` exchange · Resp (`201`): exchange ID, terms, status, timestamps · `404`, `409`, `422` |
| `POST` | `/enquiries/{id}/complete` | Record completed exchange | Active participating `BUYER` or `SUPPLIER`; exchange must be `AGREED` | Req: `{confirmed_quantity, quantity_unit, completion_date, completion_evidence_path?, baseline_disposal_route?}` · Quantity and unit must exactly match agreement; path, when supplied, must reference registered evidence for the matched passport. The authenticated request is the completion attestation when no path is supplied. Atomically transitions enquiry & exchange → `COMPLETED` and creates one `EXCHANGE_RECORDED` impact row · Identical retries return the existing records; conflicting retries return `409` · Resp: `{exchange, impact_record}` · `404`, `409`, `422` |

Enquiry creation derives buyer and supplier businesses from the stored match; callers cannot supply or override either owner. The linked buyer requirement and material passport must exist. The buyer must have an active `BUYER` membership in the requirement's business, and both participating businesses must be `ACTIVE`. The requirement's current status is not rechecked; the stored match must not be `INELIGIBLE`, and the passport must currently be `PUBLISHED`. `requested_quantity` must be positive and `quantity_unit` must be a `QuantityUnit`; no inventory cap, unit conversion, or reservation is applied. `currency` is stored as declared (uppercase three-letter format); no currency matching or conversion is performed. GET results include only records for the caller's active `BUYER`/`SUPPLIER` memberships; platform administrators have no global enquiry-list bypass.

Sample requests accept an optional non-blank `sample_reference`; when omitted, the API generates one. Sample ownership is derived through the enquiry, match, and material passport; callers cannot supply business or passport IDs. No sample quantity is defined by the current contract. Supplier dispatch and buyer receipt update sample state; an assigned laboratory acknowledges receipt on the verification request, and successful result submission moves its linked sample from `RECEIVED` to `TESTED`. `CANCELLED` has no documented sample transition. The supplier can move a `SUBMITTED` enquiry to `RECEIVED` or `UNDER_DISCUSSION` through the enquiry PATCH endpoint, after which the buyer can request a sample. Generic PATCH cannot set workflow-managed states such as `SAMPLE_REQUESTED`, `SAMPLE_RECEIVED`, `AGREEMENT_REACHED`, or `COMPLETED`. Buyer review transitions from `SAMPLE_REQUESTED` or `SAMPLE_RECEIVED` require a linked sample in `RECEIVED` or `TESTED` state. Optional commercial updates are accepted only alongside an allowed transition; requested quantity must remain positive and proposed price nonnegative. No sample GET/list or standalone exchange GET route is defined in this contract.

An exchange starts at `AGREED` and the documented completion operation moves it directly to `COMPLETED`; the existing `IN_PROGRESS` and `CANCELLED` enum values have no API transition in this scope. Dispatch, delivery, cancellation, dispute, and refund workflows are not implemented. Agreement creation and completion are transactional and audit-logged. Completion records only the completed exchange quantity and any supplied baseline/evidence references. There is no approved disposal baseline method, conversion factor, or emissions formula, so the impact row remains `EXCHANGE_RECORDED`; no environmental savings or diversion claim is calculated or returned. A registered evidence path is private and is not included in the response.

### Laboratory Verification

| Method | Path | Purpose | Auth / Role & Ownership | Key Request / Response & Errors |
|---|---|---|---|---|
| `GET` | `/labs/recommend` | Recommend approved active labs for category & attributes | Authenticated user | Query: `category_code`, `attributes[]` · Resp: `{category_code, recommendations[]}` · `401`, `422` |
| `POST` | `/labs/profile` | Register laboratory profile & scope | Authenticated `LABORATORY` business member | Req: `{accreditation_reference?, approved_scope}` · Resp (`201`): `{lab_id, verification_status: "PENDING_VERIFICATION"}` · `403`, `409`, `422` |
| `POST` | `/verification-requests` | Request laboratory testing | Owning `SUPPLIER` or participating `BUYER`; target `lab_id` (if supplied) must be `APPROVED` and cover every requested test | Req: `{passport_id, lab_id?, enquiry_id?, requested_tests[]}` · An `enquiry_id` requires exactly one unassigned `RECEIVED` sample and associates it with the request · Resp (`201`): full `VerificationRequestResponse` (`verification_request_id`, `passport_id`, nullable `lab_id`/`enquiry_id`, `requested_tests`, `status`, timestamps) · `403`, `404`, `409`, `422` |
| `GET` | `/lab/requests` | List verification requests assigned to caller's lab | Authenticated `LABORATORY` member (`APPROVED` lab profile; scoped strictly to `lab_id`) | Resp: `{items: VerificationRequestResponse[]}` · `403` |
| `PATCH` | `/lab/requests/{id}/sample-received` | Acknowledge sample receipt by lab | Assigned `LABORATORY` member | Req: `{received_at?}` · Transitions `ASSIGNED` → `SAMPLE_RECEIVED`; Resp: `VerificationRequestResponse` · `403`, `404`, `409` |
| `PATCH` | `/lab/requests/{id}/testing` | Start testing | Assigned `LABORATORY` member | Transitions `SAMPLE_RECEIVED` → `IN_TESTING`; Resp: `VerificationRequestResponse` · `403`, `404`, `409` |
| `POST` | `/lab/requests/{id}/results` | Submit lab test measurements & reference a report | Assigned `LABORATORY` member; attributes and methods must be within `approved_scope` | JSON Req: `{results: [{attribute_name, exactly one of result_value/result_text, unit?, method, test_date}], report_path?}` · Numeric values require a non-`TEXT` unit; text values may omit unit or use `TEXT`. Any `report_path` must identify a registered private `LAB_CERTIFICATE` uploaded by an active member of the assigned laboratory; this endpoint does not upload files. Resp: `{verification_request_id, status, results: [{result_id, attribute_name, result_value, result_text, unit, method, test_date, submitted_by, created_at, report_attached}]}`. Appends lab results and new verified passport attributes; audit-logs · `403`, `404`, `409`, `422` |

`approved_scope` is an array of `{attribute_name, methods[], category_codes[]}` entries. A profile starts at `PENDING_VERIFICATION`; only an administrator can approve it. Supplying an approved `lab_id` while creating a request assigns it immediately; otherwise it remains `REQUESTED` until an administrator assigns it. Assigned labs can only see or mutate their own requests and must retain an active `LABORATORY` membership. Results are append-only and cannot replace an existing result for the same requested attribute. Each result creates a distinct `LAB_SUBMITTED` passport attribute and promotes the passport `verification_status` to `LAB_VERIFIED`; supplier declarations and AI-extracted attributes are not promoted or overwritten. A successful result submission changes a linked sample from `RECEIVED` to `TESTED`. Assigned approved laboratories can upload `LAB_CERTIFICATE` files via `POST /materials/{id}/evidence` prior to submitting results. Enquiry acceptance/rejection remains available under its existing workflow after sample receipt; whether lab results must be a prerequisite requires a founder decision and is not changed by this implementation.

### Analytics, Moderation & Administration

| Method | Path | Purpose | Auth / Role & Ownership | Key Request / Response & Errors |
|---|---|---|---|---|
| `GET` | `/analytics/dashboard` | Role-specific summary metrics | Authenticated user (scoped by role/org) | Resp: `{listings_count, active_requirements, potential_matches, open_enquiries, completed_exchanges, estimated_savings}` · `401` |
| `GET` | `/analytics/impact` | Supported circular impact metrics | Authenticated user (platform aggregate or org-scoped) | Resp: Separates `registered_quantity`, `matched_quantity`, `completed_exchange_quantity`, `supported_diversion_quantity` (excludes unverified AI recommendations) · `401` |
| `POST` | `/reports` | Report suspicious listing, business, or requirement | Authenticated user | Req: `{resource_type, resource_id, reason, details?}` · Resp (`201`, in `data`): `{report_id, status: "OPEN"}` · Target must exist · `401`, `404`, `422` |
| `PATCH` | `/admin/businesses/{id}/verify` | Approve, reject, or request info for business | Platform `ADMIN` (`users.platform_role = ADMIN`) | Req: `{decision: "ACTIVE" | "REJECTED" | "INFO_REQUESTED" | "SUSPENDED", reason}` (`reason` mandatory) · Resp: `{business_id, verification_status}` · Audit-logged · `403`, `404`, `409`, `422` |
| `PATCH` | `/admin/labs/{id}/verify` | Approve, suspend, or reject laboratory profile | Platform `ADMIN` | Req: `{verification_status: "APPROVED" | "REJECTED" | "SUSPENDED", reason}` · Resp: `{lab_id, verification_status}` · Audit-logged · `403`, `404`, `409`, `422` |
| `POST` | `/admin/categories` | Add material category | Platform `ADMIN` | Req: `{code, label, description?, parent_id?}` · Resp (`201`, in `data`): category fields · `403`, `409`, `422` |
| `PATCH` | `/admin/categories/{code}` | Update/deactivate material category | Platform `ADMIN` | Req: `{label?, description?, is_active?}` (at least one field) · Resp: category fields · `403`, `404`, `422` |
| `GET` | `/admin/reports` | List moderation reports | Platform `ADMIN` | Query: `status?` · Resp (in `data`): `{items[], total}` · Report contents are admin-only · `403` |
| `PATCH` | `/admin/reports/{id}` | Review, resolve, or dismiss report | Platform `ADMIN` | Req: `{status: "UNDER_REVIEW" | "RESOLVED_ACTION_TAKEN" | "DISMISSED", resolution_note}` · Transitions: `OPEN → UNDER_REVIEW → RESOLVED_ACTION_TAKEN | DISMISSED`; terminal states cannot be reopened · `403`, `404`, `409`, `422` |
| `GET` | `/admin/businesses` | List businesses for verification triage | Platform `ADMIN` | Query: `verification_status?` · Resp: `{items[], total}` · `403`, `422` |
| `GET` | `/admin/labs` | List lab profiles for accreditation review | Platform `ADMIN` | Query: `verification_status?` · Resp: `{items[], total}` · `403`, `422` |
| `GET` | `/admin/verification-requests` | List verification requests for lab assignment | Platform `ADMIN` | Query: `status?` · Resp: `{items[], total}` · `403`, `422` |
| `POST` | `/admin/materials/{id}/suspend` | Suspend misleading/ineligible listing | Platform `ADMIN` | Req: `{reason}` · Only `PUBLISHED` can transition to `SUSPENDED`; blocks new enquiries, audit-logged · Resp: `{passport_id, listing_status}` · `403`, `404`, `409`, `422` |
| `POST` | `/admin/materials/{id}/restore` | Restore a suspended material listing to `PAUSED` | Platform `ADMIN` | Req: `{reason}` · Only `SUSPENDED` can transition to `PAUSED`; audit-logged · Resp: `{passport_id, listing_status}` · `403`, `404`, `409`, `422` |
| `POST` | `/admin/verification-requests/{id}/assign` | Assign an unassigned verification request | Platform `ADMIN`; target lab must be `APPROVED` and cover all requested tests | Req: `{lab_id}` · Transitions `REQUESTED` → `ASSIGNED`; Resp: `VerificationRequestResponse` · `403`, `404`, `409`, `422` |
| `GET` | `/admin/audit-logs` | Read platform audit events | Platform `ADMIN` | Query: `resource_type?`, `organisation_id?`, `page` (default `1`), `page_size` (default `50`, max `100`) · Resp: `{items[], total}` · `403`, `422` |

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
| `samples` | `REQUESTED` → `DISPATCHED` → `RECEIVED` | Next step | Active participating `SUPPLIER` (`DISPATCHED`); active participating `BUYER` (`RECEIVED`) | Valid unique sample reference; enquiry must be `SAMPLE_REQUESTED` | No |
| `enquiries` | `SAMPLE_REQUESTED` / `SAMPLE_RECEIVED` | `TECHNICAL_REVIEW` / `ACCEPTED` / `REJECTED` | Participating `BUYER` | Via `PATCH /enquiries/{id}`; linked sample must be `RECEIVED` or `TESTED` | No once `REJECTED` |
| `enquiries` | `ACCEPTED` / `TECHNICAL_REVIEW` | `AGREEMENT_REACHED` | Participating `BUYER` or `SUPPLIER` | Via `POST /enquiries/{id}/agreement` with `confirmed_quantity > 0` | Yes → `CANCELLED` |
| `enquiries` | `AGREEMENT_REACHED` | `COMPLETED` | Participating `BUYER` or `SUPPLIER` | Via `POST /enquiries/{id}/complete` (idempotent; single exchange record; evidence/attestation) | **No** (append-only) |
| `verification_requests` | `REQUESTED` → `ASSIGNED` → `SAMPLE_RECEIVED` → `IN_TESTING` → `RESULTS_SUBMITTED` | Next step | Request creator may assign an approved lab at creation; `ADMIN` may assign a pending request; assigned `LAB` handles remaining steps | Lab `APPROVED` and test within `approved_scope` | No once `RESULTS_SUBMITTED` |

No cancellation route or actor/transition rule is defined for the `CANCELLED` enum value, so this API does not expose cancellation.

---

## Error Codes & HTTP Statuses

- **Error codes:** `AUTH_REQUIRED`, `MFA_REQUIRED`, `PERMISSION_DENIED`, `BUSINESS_NOT_VERIFIED`, `MATERIAL_NOT_FOUND`, `REQUIREMENT_NOT_FOUND`, `INVALID_ATTRIBUTE`, `INSUFFICIENT_EVIDENCE`, `MATCH_NOT_ELIGIBLE`, `INVALID_STATE_TRANSITION`, `FILE_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`, `VALIDATION_ERROR`, `RATE_LIMIT_EXCEEDED`.
- **HTTP codes:** `200` success; `201` created; `400` business-rule error; `401` unauthenticated; `403` forbidden/unverified/MFA required; `404` not found; `409` state conflict/duplicate completion; `413` file too large; `415` unsupported media type; `422` validation failure; `429` rate limit exceeded; `502` upstream AI failure; `500` unexpected error.

All state transitions, ownership checks, and validation rules are enforced by backend services (`backend/app/services/` and `backend/app/security/`).

## Runtime OpenAPI Conformance

The generated `GET /openapi.json` document (mirrored to static `contracts/openapi.json` via `backend/scripts/export_openapi.py`) is built from the registered FastAPI application. The current runtime contains 45 operations: 44 authenticated `/api/v1` operations and the public `GET /health`. Each operation has a unique operation ID and a declared tag. API success responses use the standard `{success: true, data: ...}` envelope; application errors use `{success: false, error: {code, message}}`. OpenAPI represents the latter as the default response and, where request validation can produce it, as `422`. `/health` is intentionally unwrapped.

All catalogue endpoints listed above are registered in the FastAPI application and exported in `contracts/openapi.json`.

`GET /materials/{id}` currently authorizes only the owning supplier membership and platform administrators. Buyer and assigned-laboratory detail access was described in earlier contract text but is not implemented; any expansion requires an approved authorization change. `GET /admin/audit-logs` is implemented and included above. These observations describe the current API implementation; they do not silently approve or remove deferred product requirements.
