# REVALORIS UI and UX Audit

This audit evaluates every public and authenticated route across layout clarity, visual hierarchy, information density, workflow completeness, form ergonomics, data visualization accuracy, responsiveness, and accessibility.

## 1. Cross-Cutting Findings

1. **Duplicate Provider Tree (`main.tsx` + `App.tsx`)**: Caused double loading flashes and redundant API requests on session changes. Fixed by consolidating providers into `App.tsx`.
2. **Stale/Inaccurate Status Representations**:
   - `AppShell` displayed a green `ACTIVE` indicator whenever any membership existed, even if `INVITED` or `SUSPENDED`.
   - `LabWorkspacePage` displayed a static 3-step `StepProgress` (`Assigned: done, Sample received: done, Testing in progress: active`) regardless of actual request state.
   - `RequirementsPage` breakdown bars overflowed because `max` was set to dimension weights (`30`, `25`, etc.) instead of `100`.
3. **Missing Workflows for Existing Backend Features**:
   - Suppliers could create and publish material passports, but could not edit existing drafts or listings (`PATCH /materials/{id}`).
   - Buyers were hidden from `/labs` navigation even though they are authorized to request lab verification.
   - Admins had no UI on `/moderation` to suspend non-compliant listings (`POST /admin/materials/{id}/suspend`) or manage active material categories (`POST/PATCH /admin/categories`), even though both backend endpoints and `moderationApi.ts` helpers already existed.
   - Enquiry action buttons did not adapt to whether the active user belonged to the supplier or buyer organisation, leading to dead-end 403 clicks.
4. **Hardcoded Placeholder Dates**: `EnquiriesPage` and `LabWorkspacePage` defaulted completion and test dates to `'2026-12-06'` instead of today's UTC date.

## 2. Route-by-Route Evaluation & Improvements

| Route | Key Audit Findings | Implemented UX Improvements |
| --- | --- | --- |
| `/` (Public `AuthGate` + `AuthFormPanel`) | Strong editorial typography and real Sri Lankan feedstock photography. Clear trust separation table. When Supabase env vars are missing, setup banner could more clearly list required `VITE_*` keys without exposing secrets. | Preserved authentic photography, hero framing, interactive sector filter, and password/recovery flows. Refined configuration notice and micro-copy consistency (zero em dashes). |
| `/` (`OverviewPage`) | Membership role shortcuts ignored `ACTIVE` status and omitted `/labs` for buyers. | Filtered active memberships accurately, added buyer lab-testing shortcut, refined metric hints and clarity. |
| `/onboarding` (`OnboardingPage`) | Changing `Primary business type` did not sync default `businessRoles` checkboxes, leading to easy submission mistakes. | Auto-syncs sensible default roles when `businessType` changes while preserving full checkbox control; maintains clear 3-step verification progress. |
| `/materials` (`MaterialsPage`) | No edit action for owned passports; `window.open` used for evidence download; `isSupplier` did not filter `ACTIVE` status. | Added inline Edit Listing panel wired to `PATCH /api/v1/materials/{id}`, iframe-safe evidence download trigger, active-status filtering, and clearer provenance grouping. |
| `/requirements` (`RequirementsPage`) | Critical breakdown bar scale bug (`max` = weight instead of `100`) and ignored `max_moisture_percent` spec payload. | Fixed breakdown bars to `0..100` scale with weight labels; upgraded requirement form to emit canonical `required_attributes` with optional `LAB_VERIFIED` requirement toggle; displayed structured spec constraints cleanly on requirement cards. |
| `/enquiries` (`EnquiriesPage`) | Unfiltered role buttons caused 403s when supplier clicked buyer actions or vice versa; hardcoded date; missing `UNDER_DISCUSSION`, `TECHNICAL_REVIEW`, `REJECTED`, `CANCELLED` transitions. | Added active party role detection (`isSupplierParty` / `isBuyerParty`), contextual transition actions matching backend `ENQUIRY_TRANSITIONS`, and dynamic UTC date default. |
| `/labs` (`LabWorkspacePage`) | Hardcoded static `StepProgress`; hardcoded test date; omitted optional `enquiry_id`, `result_text`, and `LAB_CERTIFICATE` evidence upload flow. | Replaced static progress with real per-request status steps, defaulted test date to today's UTC date, added optional `result_text` and lab certificate PDF upload wired to `POST /materials/{id}/evidence` + `report_path` autofill. |
| `/moderation` (`ModerationPage`) | Missing Material Listing Suspension and Material Category Management panels; resolution note hardcoded as `Admin action: ...`. | Added interactive resolution note input for reports, Material Listing Suspension form (`POST /admin/materials/{id}/suspend`), and Material Category Governance panel (`POST/PATCH /admin/categories`) with live taxonomy table. |
| `/value` (`ValueCalculatorPage`) | Clean FR-10 breakdown and scenario presets; strong `ESTIMATE` labeling. | Verified numeric formatting, accessible fieldsets, and responsive two-column grid. |
| `/applications` (`ApplicationsPage`) | Grounded profiles with expandable processing/limitations and source citations. | Verified keyboard-accessible progressive disclosure and clear distinction between `Verified reference` and `Pending source verification`. |
| `/categories` (`CategoriesPage`) | Clean searchable taxonomy table. | Verified responsive horizontal scrolling and empty state. |

## 3. Accessibility & Responsive Standards Verified

- Keyboard focus rings (`:focus-visible`) enforced globally via `#1d6b4a` outline.
- Mobile drawer trigger meets 44x44px touch target minimum (`min-h-11 min-w-11`).
- Form inputs use a 16px mobile floor (`1rem`) to prevent iOS Safari auto-zoom, stepping down to `0.875rem` on `sm+`.
- `prefers-reduced-motion: reduce` disables keyframe animations and transitions globally.
- Zero horizontal overflow across 360px, 768px, 1280px, and 1440px viewports.
