# REVALORIS Functional and Logic Audit

This audit catalogs verified functional, calculation, workflow, and state-transition defects discovered by inspecting the REVALORIS backend and frontend source code.

## Summary Matrix

| Issue ID | Severity | Layer | Summary | Status |
| --- | --- | --- | --- | --- |
| FUNC-01 | P1 | Frontend | Match score breakdown bars use weight (`30`, `25`, etc.) as `max` instead of `100`, overflowing bars and misrepresenting sub-scores | Fixed |
| FUNC-02 | P1 | Frontend + Seed | Requirement creation sends `specifications: { max_moisture_percent }` instead of `required_attributes`, so buyer quality constraints are ignored by the matching engine | Fixed |
| FUNC-03 | P1 | Frontend | Duplicate `QueryClientProvider` and `AuthProvider` mounted in both `main.tsx` and `App.tsx`, duplicating auth listeners and `/users/me` fetches | Fixed |
| FUNC-04 | P1 | Backend | `matching_service.py` appends `HAZARD_REFERENCE_MISSING` whenever `gate_missing` is non-empty even when `restricted_classification` is `False` | Fixed |
| FUNC-05 | P1 | Backend | `lab_verification_service.submit_lab_results` appends `LAB_VERIFIED` attributes but never updates `MaterialPassport.verification_status` to `LAB_VERIFIED` | Fixed |
| FUNC-06 | P1 | Backend | Workflow deadlock: `lab_verification_service.submit_lab_results` requires `LAB_CERTIFICATE` uploaded by an assigned lab member, but `evidence_service.upload_material_evidence` only allowed owning suppliers | Fixed |
| FUNC-07 | P1 | Backend | `analytics_service.get_dashboard_analytics` subtracts `agreed_price` from `conventional_unit_cost` without checking matching currency or unit | Fixed |
| FUNC-08 | P1 | Frontend | Membership checks across `AppShell`, `OverviewPage`, `MaterialsPage`, `EnquiriesPage`, and `LabWorkspacePage` omit `m.status === 'ACTIVE'` | Fixed |
| FUNC-09 | P1 | Frontend | `AppShell` and `OverviewPage` omit `BUYER` from `/labs` navigation, blocking buyers from submitting verification requests | Fixed |
| FUNC-10 | P1 | Frontend | `LabWorkspacePage` renders a hardcoded static `StepProgress` regardless of actual verification request status | Fixed |
| FUNC-11 | P1 | Frontend | `EnquiriesPage` shows supplier-only and buyer-only buttons without role gating and misses valid backend transitions (`UNDER_DISCUSSION`, `TECHNICAL_REVIEW`, `REJECTED`, `CANCELLED`) | Fixed |
| FUNC-12 | P2 | Frontend | Hardcoded date `'2026-12-06'` used as initial default in `EnquiriesPage` and `LabWorkspacePage` | Fixed |
| FUNC-13 | P2 | Frontend | `MaterialsPage` uses `window.open(...)` for evidence downloads (blocked in iframes) and does not expose `PATCH /api/v1/materials/{id}` editing | Fixed |
| FUNC-14 | P2 | Frontend | `ModerationPage` omits UI controls for existing backend admin endpoints (`POST /admin/materials/{id}/suspend`, `POST /admin/categories`, `PATCH /admin/categories/{code}`) | Fixed |
| FUNC-15 | P2 | Backend | `demo_seed.py` seeds weighted point contributions (`26, 22, 15...`) into `Match.breakdown` instead of 0 to 100 dimension scores per `contracts/match-response.schema.json` | Fixed |
| FUNC-16 | P2 | Frontend | `OnboardingPage` does not synchronize `businessRoles` when `businessType` changes, causing unintended role mismatches | Fixed |

---

## Detailed Findings

### FUNC-01 (P1): Match Score Breakdown Progress Bar Scale Mismatch
- **Location**: `frontend/src/features/requirements/RequirementsPage.tsx` (lines 519 to 543)
- **Root Cause**: `matching_service.py` and `contracts/match-response.schema.json` define every breakdown dimension (`process_compatibility`, `quality_compatibility`, `quantity_compatibility`, `logistics`, `economics`, `supply_consistency`) on a `0` to `100` scale. The frontend passed each dimension's weight (`30`, `25`, `15`, `10`, `15`, `5`) as `max`, causing any score above `30` (for example `60/100`) to clamp to 100% bar fill and display misleadingly as `60.0/30`.
- **Fix**: Pass `max={100}` to `CompositorBar`, display `score / 100`, and show the dimension's percentage weight clearly in the label (for example `Process compatibility (30%)`).

### FUNC-02 (P1): Buyer Requirement Quality Constraints Ignored by Matching Engine
- **Location**: `frontend/src/features/requirements/RequirementsPage.tsx` (lines 83 to 86) and `backend/app/database/demo_seed.py` (line 509)
- **Root Cause**: `matching_service.score_quality()` reads `specifications.get("required_attributes", [])` expecting objects with `name`, `max`, `unit`, `critical`, and optional `required_verification_status`. Both `RequirementsPage` and `demo_seed.py` sent `{"max_moisture_percent": ...}`, which `score_quality()` ignored completely.
- **Fix**: Emit canonical `required_attributes: [{ name: "moisture_content", max: Number(maxMoisture), unit: "PERCENT", critical: true, ...(requireLabVerified ? { required_verification_status: "LAB_VERIFIED" } : {}) }]` in both `RequirementsPage` and `demo_seed.py`.

### FUNC-03 (P1): Duplicate QueryClientProvider and AuthProvider Mounting
- **Location**: `frontend/src/main.tsx` and `frontend/src/App.tsx`
- **Root Cause**: Both `main.tsx` and `App.tsx` instantiated separate `QueryClient` instances and mounted `AuthProvider`. Every page mount subscribed twice to `supabase.auth.onAuthStateChange`, issued duplicate `/api/v1/users/me` calls, and split React Query cache invalidation.
- **Fix**: Remove the duplicate `QueryClientProvider` and `AuthProvider` wrappers from `frontend/src/main.tsx`, keeping a single root provider tree in `App.tsx` (so component tests importing `App` continue working cleanly).

### FUNC-04 (P1): False `HAZARD_REFERENCE_MISSING` Warning in Matching Engine
- **Location**: `backend/app/services/matching_service.py` (lines 1216 to 1218)
- **Root Cause**: `provisional = material.restricted_classification is None or bool(gate_missing)` followed by `if provisional: missing.append(HAZARD_REFERENCE_MISSING)`. When `restricted_classification` was explicitly `False` (known safe) and another gate produced `gate_missing`, the engine falsely reported that no hazard classification reference existed.
- **Fix**: Append `HAZARD_REFERENCE_MISSING` only when `material.restricted_classification is None`.

### FUNC-05 (P1): Material Passport Verification Status Not Promoted on Lab Result Submission
- **Location**: `backend/app/services/lab_verification_service.py` (lines 641 to 666)
- **Root Cause**: `submit_lab_results()` persisted `LabTestResult` rows and appended `LAB_VERIFIED` `MaterialAttribute` rows without updating `passport.verification_status`, leaving lab-tested passports permanently stuck at `SUPPLIER_DECLARED` or `EVIDENCE_ATTACHED`.
- **Fix**: Set `passport.verification_status = VerificationStatus.LAB_VERIFIED.value` when verified laboratory results are committed (while continuing to preserve supplier-declared attributes untouched).

### FUNC-06 (P1): Laboratory Certificate Upload Deadlock
- **Location**: `backend/app/services/evidence_service.py` (lines 165 to 169) vs `backend/app/services/lab_verification_service.py` (lines 587 to 610)
- **Root Cause**: `submit_lab_results()` verifies that an attached `report_path` references a `MaterialEvidence` record of type `LAB_CERTIFICATE` uploaded by an active `LABORATORY` member of the assigned lab. However, `upload_material_evidence()` rejected every caller except `_is_active_supplier_owner()`, making it impossible for an assigned laboratory to upload its certificate through the API.
- **Fix**: Allow an assigned approved laboratory reviewer (`_is_assigned_lab_reviewer`) to upload `EvidenceType.LAB_CERTIFICATE` for their assigned passport while keeping all other evidence types restricted to the owning supplier and preserving cross-tenant isolation.

### FUNC-07 (P1): Currency and Unit Mismatch Risk in Dashboard Savings Estimate
- **Location**: `backend/app/services/analytics_service.py` (lines 111 to 138)
- **Root Cause**: `get_dashboard_analytics()` computed `(conventional_unit_cost - agreed_price) * confirmed_quantity` without verifying that `Exchange.currency == BuyerRequirement.currency` and `Exchange.quantity_unit == BuyerRequirement.quantity_unit`. Mixing `KG` and `TONNE` or `LKR` and `USD` produced silently corrupted savings figures.
- **Fix**: Include `Exchange.currency`, `BuyerRequirement.currency`, `Exchange.quantity_unit`, and `BuyerRequirement.quantity_unit` in the query. Skip mismatched currencies and convert compatible mass/volume unit pairs (`KG`/`TONNE`, `LITER`/`CUBIC_METER`) using exact `Decimal` factors before computing the unit price difference.

### FUNC-08 through FUNC-16 (P1/P2): Role Gating, Workflow Completeness, and State Integrity
- Filtered membership role checks by `m.status === 'ACTIVE'` across `AppShell`, `OverviewPage`, `MaterialsPage`, `EnquiriesPage`, and `LabWorkspacePage`.
- Added `'BUYER'` role access to `/labs` navigation in `AppShell` and `OverviewPage`.
- Replaced hardcoded `StepProgress` in `LabWorkspacePage` with dynamic status tracking derived from the active verification request.
- Added role-contextual enquiry actions (`RECEIVED`, `UNDER_DISCUSSION`, `REJECTED`, `CANCELLED`, `TECHNICAL_REVIEW`, `ACCEPTED`) and default UTC date initialization (`new Date().toISOString().slice(0, 10)`).
- Wired `PATCH /api/v1/materials/{id}` editing in `MaterialsPage`, replaced `window.open` with iframe-safe link download handling, and added admin material suspension and category creation/toggling panels in `ModerationPage`.
- Updated `demo_seed.py` breakdown values to `0` to `100` dimension scores preserving the `84.50` composite score.
