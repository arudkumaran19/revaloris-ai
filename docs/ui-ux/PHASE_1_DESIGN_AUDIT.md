# Phase 1: Design & UX Audit

Date: 2026-12-09
Target: `http://localhost:5173/` (branch baseline `main` at `afc9323`)
Viewports inspected: Desktop `1440x900`, Mobile `390x844`
Accounts tested: Unauthenticated, `supplier@revaloris.example`, `buyer@revaloris.example`, `lab@revaloris.example`

## Route Inventory

1. `/` (Public Landing + Portal) via `AuthGate.tsx`
2. `/auth` UI state (Dedicated Sign in / Create account / Forgot / Recovery) via `AuthGate.tsx` + `AuthFormPanel.tsx`
3. MFA Verification (`aal2` step-up) via `MfaChallengeCard.tsx`
4. `/` (Authenticated Overview Dashboard) via `OverviewAndCategoriesPage.tsx` (`OverviewPage`)
5. `/materials` (Materials & AI Drafts) via `MaterialsPage.tsx`
6. `/applications` (Application Discovery) via `ApplicationsPage.tsx`
7. `/categories` (Material Taxonomy) via `OverviewAndCategoriesPage.tsx` (`CategoriesPage`)
8. `/requirements` (Buyer Matching) via `RequirementsPage.tsx`
9. `/value` (Circular Value Calculator) via `ValueCalculatorPage.tsx`
10. `/enquiries` (Enquiries & Exchanges) via `EnquiriesPage.tsx`
11. `/labs` (Laboratory Workspace) via `LabWorkspacePage.tsx`
12. `/onboarding` (Business Onboarding) via `OnboardingPage.tsx`
13. `/moderation` (Platform Moderation & Audit) via `ModerationPage.tsx`

## Route-by-Route Findings

| Route | Severity | Observed Issue | Planned Fix |
|---|---|---|---|
| Public `/` (`AuthGate.tsx`) | Medium | Forced `min-h-[calc(100svh-4rem)]` stretches short sections (`#how-it-works`, `#trust-tiers`) with excess vertical whitespace; `#portal` duplicates authentication affordances at page bottom. | Size hero cleanly to first viewport; tighten content sections to natural vertical rhythm; streamline portal band to calm access entry without duplicating form chrome. |
| Auth (`AuthGate.tsx`, `AuthFormPanel.tsx`) | High | Dedicated auth reuses `/images/hero-agriculture.jpg` from landing page and long promotional copy; `Create account` displays 4 `"Primary organisation focus"` cards (`orgFocus`) that are not persisted by `signUp()`. | Replace duplicated photo panel with a calm centered authentication layout; remove unpersisted role-focus cards from registration and clarify onboarding follows email confirmation. |
| MFA (`MfaChallengeCard.tsx`) | Low | Uses generic `Leaf` icon badge instead of `BrandMark`; mixes inline MFA explanation with technical `aal2` wording. | Standardize on `BrandMark` and calm enterprise copy. |
| App Shell (`AppShell.tsx`) | High | `Laboratory Workspace` truncates as `"Laboratory Works..."` next to `Verify` badge; long org names truncate in sidebar footer; all roles see identical navigation items including unauthorized `Buyer Matching` and `Laboratory Workspace`. | Widen desktop sidebar to `272px`, shorten concise nav labels, format org footer cleanly without harsh single-line clipping, and scope role-specific links dynamically while keeping URL routes safely guarded. |
| Overview (`OverviewPage`) | High | `Open Enquiries: 0` renders with amber warning styling; `CircularScoreRing` renders `"9 Rate"` without `%` and `"0Rate"` without spacing; `Verified account` badge labels an organisation instead of a user; shows zeroed buyer metrics to suppliers. | Use warning styling only when action is pending; fix `%` suffix and spacing inside `CircularScoreRing`; tailor KPI subcopy by active memberships and clarify entity status labels. |
| Materials (`MaterialsPage.tsx`) | Medium | Cards vary in height (`557px` to `740px`) in 2-col grids; inactive tabs show residual tint on transition; dense metadata lines. | Extract reusable `TabBar` component, unify card density, surface AI vs declared vs verified labels cleanly without clutter. |
| Applications (`ApplicationsPage.tsx`) | High | Displays 8 cards containing 4 duplicated entries across two rows; always-expanded technical lists (`579-616` chars/card) with raw snake_case property identifiers; filter bar leaves empty column 3 for non-admins; badge wraps awkwardly on longer titles. | Group secondary processing steps and limitations under clean progressive disclosure (`Details`), deduplicate repeated records cleanly in presentation if returned with matching IDs/profiles or clarify scope, convert snake_case keys to readable labels, and adjust filter grid cleanly for non-admins. |
| Taxonomy (`CategoriesPage`) | Medium | Bare 3-column table without category count feedback or filter count context. | Add compact taxonomy toolbar showing matched/total count, clearer column widths, and refined table header typography. |
| Buyer Matching (`RequirementsPage.tsx`) | Critical | Supplier visiting `/requirements` sees red error banner `Action restricted by server authorization (PERMISSION_DENIED)` with only a `Try again` button and still sees an enabled `+ New requirement` button. Raw snake_case match dimension names if unmapped. | Distinguish expected `403` role/onboarding restrictions from system errors with a structured Access Restriction panel and recovery links (`/onboarding`, `/materials`); hide creation CTA when user lacks active buyer membership. |
| Value Calculator (`ValueCalculatorPage.tsx`) | Medium | All 10 numeric/select fields sit in an ungrouped flat 2x5 form grid without logical cost grouping. | Group fields into Baseline & Unit, Direct & Processing Costs, and Logistics & Storage; add clear estimate summary and assumptions clarity above/within results. |
| Enquiries (`EnquiriesPage.tsx`) | Medium | Single active enquiry sits in left half of 2-col grid leaving blank right half; tools tab combines unrelated sample receipt and exchange completion settings into one mixed box. | Improve responsive single/multi-card grid alignment and separate enquiry creation from sample chain-of-custody controls cleanly. |
| Lab Workspace (`LabWorkspacePage.tsx`) | High | Large `169.6px` `/images/lab-testing.jpg` banner above tabs pushes queue cards and `Submit lab result` CTA below the `900px` desktop fold; displays raw snake_case `RESULTS_SUBMITTED` and `moisture_content`. | Remove promotional laboratory photography banner from operational workspace; replace with a compact 1-line chain-of-custody rail, bring Assigned Queue & Result Submission immediately above the fold, and format status/attribute labels cleanly. |
| Organisations (`OnboardingPage.tsx`) | Medium | Single registered organisation occupies half-width with empty column; `StepProgress` green pills blend together without clear step separation. | Refine `StepProgress` active vs completed styling and use responsive 1-col / multi-col grid matching record count cleanly. |
| Moderation (`ModerationPage.tsx`) | Low | Clean KPIs and tables already structured; align button density, focus rings, and form spacing to updated Phase 3 primitives. | Standardize spacing, label rhythm, and `TabBar` / filter bar alignment. |

## Screenshot Evidence (Host-Verified Browser Audit)

- `final_step_24.png` (Supplier `/` at `1440x900`): Verified sidebar label truncation, warning tint on `0` open enquiries, and `9 Rate` ring formatting.
- `final_step_43.png` (Supplier `/requirements` at `1440x900`): Verified red `PERMISSION_DENIED` error box with non-functional `Try again` recovery and active `+ New requirement` CTA.
- `final_step_59.png` (Lab `/labs` at `1440x900`): Verified large top lab photo pushing queue & submit action below `900px` viewport fold, plus raw `RESULTS_SUBMITTED` badge.
