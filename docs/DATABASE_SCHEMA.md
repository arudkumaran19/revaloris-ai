# Database Schema Reference

This is the canonical PostgreSQL schema specification for REVALORIS, managed by **Founder 2** via SQLAlchemy and Alembic (`backend/alembic/`).

## Conventions
- UUID primary keys (`UUID PK`).
- UTC timestamps (`TIMESTAMPTZ`).
- PostgreSQL `NUMERIC`/`DECIMAL` for money, prices, scores, and measured quantities (never binary floating point).
- Foreign keys and explicit indexes on categories, statuses, organisations, districts, and foreign-key columns.
- Controlled status and type values use explicit enums defined in [Controlled Enums](#controlled-enums).
- All organisation-owned resources carry an owning `business_id` (e.g., `supplier_business_id`, `buyer_business_id`) or an unambiguous foreign-key ownership path.

## Core Tables

### `users`
- `id UUID PK`
- `auth_uid TEXT UNIQUE NOT NULL` (Supabase Auth `sub`)
- `email TEXT UNIQUE NOT NULL`
- `full_name TEXT NOT NULL`
- `platform_role TEXT NULL` (`ADMIN` or `NULL`; platform administrators are identified here rather than via `business_members`)
- `status TEXT NOT NULL` (`UserStatus`, default `ACTIVE`)
- `created_at TIMESTAMPTZ NOT NULL`
- `updated_at TIMESTAMPTZ NOT NULL`

### `businesses`
- `id UUID PK`
- `legal_name TEXT NOT NULL`
- `registration_number TEXT NULL`
- `industry_category TEXT NULL`
- `business_type TEXT NOT NULL` (`BusinessType`)
- `business_roles JSONB NOT NULL` (array of org roles, e.g. `["SUPPLIER"]`, `["BUYER"]`, `["LABORATORY"]`)
- `address TEXT NOT NULL`
- `district TEXT NOT NULL`
- `contact_email TEXT NOT NULL`
- `contact_number TEXT NOT NULL`
- `representative_name TEXT NOT NULL`
- `registration_document_path TEXT NULL` (private Supabase Storage object path)
- `verification_status TEXT NOT NULL` (`BusinessVerificationStatus`, default `PENDING_VERIFICATION`)
- `verification_reason TEXT NULL`
- `created_at TIMESTAMPTZ NOT NULL`
- `updated_at TIMESTAMPTZ NOT NULL`

### `business_members`
- `id UUID PK`
- `business_id UUID NOT NULL FK -> businesses.id`
- `user_id UUID NOT NULL FK -> users.id`
- `role TEXT NOT NULL` (`MembershipRole`)
- `status TEXT NOT NULL` (`MembershipStatus`, default `ACTIVE`)
- `created_at TIMESTAMPTZ NOT NULL`
- Unique constraint: `(business_id, user_id)`

### `material_categories`
- `id UUID PK`
- `code TEXT UNIQUE NOT NULL` (matches `knowledge/material_categories.json`, e.g. `AGRICULTURAL_BYPRODUCT`)
- `label TEXT NOT NULL`
- `description TEXT NULL`
- `parent_id UUID NULL FK -> material_categories.id`
- `is_active BOOLEAN NOT NULL DEFAULT TRUE`

### `material_passports`
- `id UUID PK`
- `supplier_business_id UUID NOT NULL FK -> businesses.id`
- `category_id UUID NOT NULL FK -> material_categories.id`
- `material_name TEXT NOT NULL`
- `source_process TEXT NOT NULL`
- `description TEXT NOT NULL`
- `available_quantity NUMERIC NOT NULL` (> 0)
- `quantity_unit TEXT NOT NULL` (`QuantityUnit`)
- `availability_frequency TEXT NOT NULL` (`AvailabilityFrequency`)
- `location TEXT NOT NULL`
- `district TEXT NOT NULL`
- `storage_conditions TEXT NULL`
- `contamination_notes TEXT NULL`
- `unit_price NUMERIC NULL` (>= 0; required for deterministic Economics `E` evaluation when comparing commercial cost)
- `price_currency TEXT NULL` (explicit ISO-4217 code, e.g. `LKR`, `USD`, required when `unit_price` is set)
- `listing_status TEXT NOT NULL` (`ListingStatus`, default `DRAFT`)
- `verification_status TEXT NOT NULL` (`VerificationStatus`, default `SUPPLIER_DECLARED`)
- `created_at TIMESTAMPTZ NOT NULL`
- `updated_at TIMESTAMPTZ NOT NULL`

### `material_attributes`
- `id UUID PK`
- `passport_id UUID NOT NULL FK -> material_passports.id`
- `attribute_name TEXT NOT NULL`
- `numeric_value NUMERIC NULL`
- `text_value TEXT NULL`
- `unit TEXT NULL` (`AttributeUnit`)
- `source_type TEXT NOT NULL` (`ProvenanceSourceType`, indicating **where the claim originated**: `SUPPLIER_DECLARED`, `AI_EXTRACTED`, `LAB_SUBMITTED`, `ADMIN_REVIEWED`)
- `measured_at TIMESTAMPTZ NULL`
- `measurement_method TEXT NULL`
- `verification_status TEXT NOT NULL` (`VerificationStatus`, indicating **evidence level**: `UNVERIFIED`, `SUPPLIER_DECLARED`, `EVIDENCE_ATTACHED`, `LAB_VERIFIED`, `TRANSACTION_VALIDATED`)
- `created_at TIMESTAMPTZ NOT NULL`

> **Provenance vs. Verification Rule:** `source_type` records origin (`AI_EXTRACTED` is provenance); `verification_status` records verification strength. AI extraction must write `source_type = 'AI_EXTRACTED'` and `verification_status = 'UNVERIFIED'`. It must **never** set `LAB_VERIFIED` or `TRANSACTION_VALIDATED`.

### `material_evidence`
- `id UUID PK`
- `passport_id UUID NOT NULL FK -> material_passports.id`
- `file_path TEXT NOT NULL` (private Supabase Storage path)
- `evidence_type TEXT NOT NULL` (`EvidenceType`)
- `mime_type TEXT NOT NULL`
- `file_size_bytes BIGINT NOT NULL`
- `issuer TEXT NULL`
- `uploaded_by UUID NOT NULL FK -> users.id`
- `created_at TIMESTAMPTZ NOT NULL`

### `buyer_requirements`
- `id UUID PK`
- `buyer_business_id UUID NOT NULL FK -> businesses.id`
- `category_id UUID NOT NULL FK -> material_categories.id`
- `intended_application TEXT NOT NULL`
- `required_quantity NUMERIC NOT NULL` (> 0)
- `quantity_unit TEXT NOT NULL` (`QuantityUnit`)
- `availability_frequency TEXT NULL` (`AvailabilityFrequency`)
- `specifications JSONB NOT NULL` (structured keys: `required_attributes[]` with `name`/`min`/`max`/`unit`/`critical`, `contamination_constraints[]`, `required_evidence[]`)
- `conventional_unit_cost NUMERIC NULL` (>= 0; baseline conventional raw-material cost per functional unit for Economics `E` comparison)
- `budget_per_unit NUMERIC NULL` (>= 0)
- `currency TEXT NOT NULL` (default `LKR`)
- `preferred_location TEXT NULL`
- `preferred_district TEXT NULL`
- `status TEXT NOT NULL` (`RequirementStatus`, default `DRAFT`)
- `created_at TIMESTAMPTZ NOT NULL`
- `updated_at TIMESTAMPTZ NOT NULL`

### `application_profiles`
- `id UUID PK`
- `category_id UUID NOT NULL FK -> material_categories.id`
- `material TEXT NOT NULL`
- `application_name TEXT NOT NULL`
- `required_properties JSONB NOT NULL`
- `processing_requirements JSONB NOT NULL`
- `limitations JSONB NOT NULL`
- `source_references JSONB NOT NULL` (array of `source_ids` resolving to curated source records)
- `source_date DATE NULL`
- `validation_status TEXT NOT NULL` (`ApplicationValidationStatus`, default `PENDING_SOURCE_VERIFICATION`)

### `lab_profiles`
- `id UUID PK`
- `business_id UUID UNIQUE NOT NULL FK -> businesses.id`
- `accreditation_reference TEXT NULL`
- `approved_scope JSONB NOT NULL` (supported tests, methods, and categories)
- `verification_status TEXT NOT NULL` (`LabVerificationStatus`, default `PENDING_VERIFICATION`)
- `created_at TIMESTAMPTZ NOT NULL`
- `updated_at TIMESTAMPTZ NOT NULL`
- CHECK: `approved_scope` is a non-empty JSON array
- Index: `verification_status`

### `verification_requests`
- `id UUID PK`
- `passport_id UUID NOT NULL FK -> material_passports.id`
- `lab_id UUID NULL FK -> lab_profiles.id` (assigned laboratory; nullable until assigned)
- `enquiry_id UUID NULL FK -> enquiries.id` (optional link when triggered by an enquiry/sample)
- `requested_by UUID NOT NULL FK -> users.id`
- `requested_tests JSONB NOT NULL`
- `status TEXT NOT NULL` (`VerificationRequestStatus`, default `REQUESTED`)
- `assigned_at TIMESTAMPTZ NULL`
- `sample_received_at TIMESTAMPTZ NULL`
- `created_at TIMESTAMPTZ NOT NULL`
- `updated_at TIMESTAMPTZ NOT NULL`
- CHECK: `requested_tests` is a non-empty JSON array
- Indexes: `passport_id`, `lab_id`, `enquiry_id`, `requested_by`, `status`

### `lab_test_results`
- `id UUID PK`
- `verification_request_id UUID NOT NULL FK -> verification_requests.id`
- `attribute_name TEXT NOT NULL`
- `result_value NUMERIC NULL`
- `result_text TEXT NULL`
- `unit TEXT NULL` (`AttributeUnit`)
- `method TEXT NOT NULL`
- `test_date DATE NOT NULL`
- `report_path TEXT NULL` (private Supabase Storage object path)
- `submitted_by UUID NOT NULL FK -> users.id`
- `created_at TIMESTAMPTZ NOT NULL`
- CHECK: exactly one of `result_value` and `result_text` is non-null; numeric values require a unit
- UNIQUE: `(verification_request_id, attribute_name)`; indexes on `verification_request_id` and `submitted_by`

### `matches`
- `id UUID PK`
- `matching_run_id UUID NOT NULL` (internal identifier grouping one immutable matching run; not returned in `MatchResponse`)
- `passport_id UUID NOT NULL FK -> material_passports.id`
- `requirement_id UUID NOT NULL FK -> buyer_requirements.id`
- `score NUMERIC(5,2) NOT NULL` (0.00–100.00; 0.00 when `INELIGIBLE`)
- `breakdown JSONB NOT NULL` (`process_compatibility`, `quality_compatibility`, `quantity_compatibility`, `logistics`, `economics`, `supply_consistency`)
- `eligibility_status TEXT NOT NULL` (`MatchEligibilityStatus`)
- `missing_information JSONB NOT NULL` (array of strings)
- `explanation TEXT NULL`
- `created_at TIMESTAMPTZ NOT NULL`
- Unique constraint: `(matching_run_id, passport_id)`; a later run creates new rows and never overwrites prior snapshots.
- Indexes: `matching_run_id`, `passport_id`, and `requirement_id`.

### `enquiries`
- `id UUID PK`
- `match_id UUID NOT NULL FK -> matches.id`
- `supplier_business_id UUID NOT NULL FK -> businesses.id`
- `buyer_business_id UUID NOT NULL FK -> businesses.id`
- `requested_quantity NUMERIC NOT NULL` (> 0)
- `quantity_unit TEXT NOT NULL` (`QuantityUnit`)
- `proposed_price NUMERIC NULL` (>= 0)
- `currency TEXT NOT NULL` (default `LKR`)
- `status TEXT NOT NULL` (`EnquiryStatus`, default `SUBMITTED`)
- `created_at TIMESTAMPTZ NOT NULL`
- `updated_at TIMESTAMPTZ NOT NULL`
- Constraints: `requested_quantity > 0`; `proposed_price IS NULL OR proposed_price >= 0`; controlled `quantity_unit` and `status` values.
- Indexes: `match_id`, `supplier_business_id`, `buyer_business_id`, and `status`.

### `samples`
- `id UUID PK`
- `enquiry_id UUID NOT NULL FK -> enquiries.id`
- `verification_request_id UUID NULL FK -> verification_requests.id ON DELETE SET NULL`
- `sample_reference TEXT UNIQUE NOT NULL`
- `status TEXT NOT NULL` (`SampleStatus`, default `REQUESTED`)
- `dispatched_at TIMESTAMPTZ NULL`
- `received_at TIMESTAMPTZ NULL`
- `created_at TIMESTAMPTZ NOT NULL`
- Constraints: controlled `status` values; unique `sample_reference`.
- Indexes: `enquiry_id`, `status`, `verification_request_id`; the unique reference constraint also indexes `sample_reference`.

### `exchanges`
- `id UUID PK`
- `enquiry_id UUID UNIQUE NOT NULL FK -> enquiries.id`
- `confirmed_quantity NUMERIC NOT NULL` (> 0)
- `quantity_unit TEXT NOT NULL` (`QuantityUnit`)
- `agreed_price NUMERIC NULL` (>= 0)
- `currency TEXT NOT NULL` (default `LKR`)
- `completion_evidence_path TEXT NULL` (private storage attestation/evidence path)
- `status TEXT NOT NULL` (`ExchangeStatus`, default `AGREED`)
- `completion_date DATE NULL`
- `created_at TIMESTAMPTZ NOT NULL`
- `updated_at TIMESTAMPTZ NOT NULL`
- Constraints: one exchange per enquiry; positive quantity; nonnegative optional price; controlled `quantity_unit` and `status`.
- Indexes: `status`; the unique enquiry constraint also indexes `enquiry_id`.

### `impact_records`
- `id UUID PK`
- `exchange_id UUID UNIQUE NOT NULL FK -> exchanges.id`
- `material_quantity NUMERIC NOT NULL` (> 0)
- `quantity_unit TEXT NOT NULL` (`QuantityUnit`)
- `baseline_disposal_route TEXT NULL`
- `evidence_reference TEXT NULL`
- `verification_status TEXT NOT NULL` (`ImpactVerificationStatus`, default `EXCHANGE_RECORDED`)
- `created_at TIMESTAMPTZ NOT NULL`
- Constraints: one impact record per exchange; positive quantity; controlled `quantity_unit` and `verification_status`.
- Indexes: `verification_status`; the unique exchange constraint also indexes `exchange_id`.

The agreement's `confirmed_quantity` is immutable after creation. Completion must report the same quantity and unit; partial completion is not supported. Completion atomically updates the exchange and enquiry and inserts the sole impact record. `EXCHANGE_RECORDED` records the attested exchange quantity only; without an approved baseline methodology and factors, it does not represent calculated or verified environmental impact.

### `reports`
- `id UUID PK`
- `reporter_id UUID NOT NULL FK -> users.id`
- `resource_type TEXT NOT NULL` (`ReportResourceType`)
- `resource_id UUID NOT NULL`
- `reason TEXT NOT NULL`
- `details TEXT NULL`
- `status TEXT NOT NULL` (`ReportStatus`, default `OPEN`)
- `reviewed_by UUID NULL FK -> users.id`
- `resolution_note TEXT NULL`
- `created_at TIMESTAMPTZ NOT NULL`
- `reviewed_at TIMESTAMPTZ NULL`
- Constraints: controlled `resource_type` and `status` values; non-`OPEN` reports require both `reviewed_by` and `reviewed_at`.
- Indexes: `(status, created_at)`; `(resource_type, resource_id)`.
- Report contents, including reasons and internal resolution notes, are readable only by platform administrators. Reports transition `OPEN → UNDER_REVIEW → RESOLVED_ACTION_TAKEN | DISMISSED`; terminal states are immutable.

### `audit_logs`
- `id UUID PK`
- `actor_id UUID NULL FK -> users.id`
- `organisation_id UUID NULL FK -> businesses.id`
- `action TEXT NOT NULL`
- `resource_type TEXT NOT NULL`
- `resource_id UUID NULL`
- `timestamp TIMESTAMPTZ NOT NULL`
- `metadata JSONB NOT NULL`
- Indexes: `actor_id`, `organisation_id`, `(resource_type, resource_id)`, `timestamp`

---

## Controlled Enums

| Enum Name | Allowed Values | Used On |
|---|---|---|
| `PlatformRole` | `ADMIN` (or `NULL`) | `users.platform_role` |
| `UserStatus` | `ACTIVE`, `SUSPENDED`, `DEACTIVATED` | `users.status` |
| `BusinessType` | `SUPPLIER`, `BUYER`, `LABORATORY`, `HYBRID` | `businesses.business_type` |
| `BusinessVerificationStatus` | `PENDING_VERIFICATION`, `INFO_REQUESTED`, `ACTIVE`, `SUSPENDED`, `REJECTED` | `businesses.verification_status` |
| `MembershipRole` | `SUPPLIER`, `BUYER`, `LABORATORY` | `business_members.role` |
| `MembershipStatus` | `ACTIVE`, `INVITED`, `SUSPENDED` | `business_members.status` |
| `QuantityUnit` | `KG`, `TONNE`, `LITER`, `CUBIC_METER`, `UNIT` | `material_passports`, `buyer_requirements`, `enquiries`, `exchanges`, `impact_records` |
| `AttributeUnit` | `KG`, `TONNE`, `LITER`, `CUBIC_METER`, `UNIT`, `PERCENT`, `MJ_PER_KG`, `MM`, `PH`, `PPM`, `DAYS`, `TEXT` | `material_attributes.unit`, `lab_test_results.unit` |
| `AvailabilityFrequency` | `ONE_OFF`, `DAILY`, `WEEKLY`, `MONTHLY`, `SEASONAL`, `CONTINUOUS` | `material_passports`, `buyer_requirements` |
| `ListingStatus` | `DRAFT`, `PUBLISHED`, `PAUSED`, `SUSPENDED`, `ARCHIVED` | `material_passports.listing_status` |
| `ProvenanceSourceType` | `SUPPLIER_DECLARED`, `AI_EXTRACTED`, `LAB_SUBMITTED`, `ADMIN_REVIEWED` | `material_attributes.source_type` |
| `VerificationStatus` | `UNVERIFIED`, `SUPPLIER_DECLARED`, `EVIDENCE_ATTACHED`, `LAB_VERIFIED`, `TRANSACTION_VALIDATED` | `material_passports.verification_status`, `material_attributes.verification_status` |
| `EvidenceType` | `LAB_CERTIFICATE`, `PROCESS_PHOTO`, `SAFETY_DATA_INFO`, `BUSINESS_REGISTRATION`, `OTHER` | `material_evidence.evidence_type` |
| `RequirementStatus` | `DRAFT`, `ACTIVE`, `PAUSED`, `FULFILLED`, `ARCHIVED` | `buyer_requirements.status` |
| `ApplicationValidationStatus` | `PENDING_SOURCE_VERIFICATION`, `CANDIDATE_WITH_SOURCES`, `ESTABLISHED_REFERENCE`, `REJECTED` | `application_profiles.validation_status` |
| `LabVerificationStatus` | `PENDING_VERIFICATION`, `APPROVED`, `SUSPENDED`, `REJECTED` | `lab_profiles.verification_status` |
| `VerificationRequestStatus` | `REQUESTED`, `ASSIGNED`, `SAMPLE_RECEIVED`, `IN_TESTING`, `RESULTS_SUBMITTED`, `CANCELLED` | `verification_requests.status` |
| `MatchEligibilityStatus` | `ELIGIBLE`, `PROVISIONAL`, `INELIGIBLE` | `matches.eligibility_status` |
| `EnquiryStatus` | `SUBMITTED`, `RECEIVED`, `UNDER_DISCUSSION`, `SAMPLE_REQUESTED`, `SAMPLE_RECEIVED`, `TECHNICAL_REVIEW`, `ACCEPTED`, `REJECTED`, `AGREEMENT_REACHED`, `COMPLETED`, `CANCELLED` | `enquiries.status` |
| `SampleStatus` | `REQUESTED`, `DISPATCHED`, `RECEIVED`, `TESTED`, `CANCELLED` | `samples.status` |
| `ExchangeStatus` | `AGREED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED` | `exchanges.status` |
| `ImpactVerificationStatus` | `ESTIMATED_POTENTIAL`, `EXCHANGE_RECORDED`, `BASELINE_SUPPORTED` | `impact_records.verification_status` |
| `ReportResourceType` | `MATERIAL_PASSPORT`, `BUSINESS`, `BUYER_REQUIREMENT` | `reports.resource_type` |
| `ReportStatus` | `OPEN`, `UNDER_REVIEW`, `RESOLVED_ACTION_TAKEN`, `DISMISSED` | `reports.status` |

## Important Constraints
- Quantities (`available_quantity`, `required_quantity`, `requested_quantity`, `confirmed_quantity`, `material_quantity`) must be strictly positive (`> 0`).
- Monetary values (`unit_price`, `conventional_unit_cost`, `budget_per_unit`, `proposed_price`, `agreed_price`) must be non-negative (`>= 0`) with an explicit currency code (`LKR`, `USD`, etc.).
- `material_attributes` and `lab_test_results` must store either `numeric_value`/`result_value` or `text_value`/`result_text` (not both null).
- `source_type` and `verification_status` are mandatory on `material_attributes`.
- `lab_test_results` require `method`, `test_date`, and `submitted_by` and are **append-only** (never overwrite historical lab results).
- `exchanges` completion (`status = COMPLETED`) requires `confirmed_quantity > 0`, `completion_date`, and `completion_evidence_path` (or documented attestation).
- Only `exchanges` with `status = COMPLETED` may generate `impact_records` contributing to verified recovery totals.
- Organisation-level access control must be enforced in backend services (`backend/app/security/` and `backend/app/services/`) on every read and write.
