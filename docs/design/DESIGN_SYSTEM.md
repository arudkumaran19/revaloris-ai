# REVALORIS Enterprise Design System

## 1. Visual Direction & Design Principles

REVALORIS uses a **calm, authoritative, evidence-first B2B enterprise aesthetic** grounded in Sri Lankan agricultural and industrial circularity:

- **Clarity Over Decoration**: Surface separation relies on crisp hairline borders (`#e3e7e3`) and warm neutral canvas contrast (`#f7f8f6` canvas with `#ffffff` cards). Shadows are reserved strictly for overlays, modals, drawers, and toasts.
- **Trust & Provenance Discipline**: Visual semantics distinguish supplier claims, AI drafts, attached evidence, laboratory verification, and financial estimates without ambiguity.
- **Zero-Pill Noise**: Static labels, table metadata, and navigation counts avoid decorative pill bloat. Semantic badges (`TrustBadge`) are reserved strictly for genuine lifecycle, provenance, and verification states.
- **Tabular Precision**: Every financial amount, quantity, match score, and date uses `tabular-nums` (`font-variant-numeric: tabular-nums`) and explicit units.

## 2. Color Tokens

Defined in `frontend/src/styles/index.css`:

| Semantic Token | Alias | Hex | Usage |
| --- | --- | --- | --- |
| `--color-bg` | `--surface-canvas` | `#f7f8f6` | Application background canvas |
| `--color-surface-muted` | `--surface-subtle` | `#f1f4f1` | Table headers, secondary panels, subtle hover fills |
| `--color-surface` | `--surface-card` | `#ffffff` | Primary cards, forms, modals |
| `--color-border` | `--border-subtle` | `#e3e7e3` | Card outlines, section dividers |
| `--color-border-strong` | `--border-strong` | `#c7d1ca` | Input borders, interactive card hover states |
| `--color-text-primary` | `--ink-primary` | `#14221d` | Headings, primary data values, labels |
| `--color-text-secondary` | `--ink-secondary` | `#43534c` | Body descriptions, secondary table cells |
| `--color-text-muted` | `--ink-muted` | `#5f7068` | Hints, timestamps, muted icons |
| `--color-primary` | `--accent-primary` | `#164e36` | Primary CTAs, active nav accent, verified bars |
| `--color-primary-hover` | `--accent-hover` | `#0f3b28` | Primary button hover |
| `--color-secondary` | `--accent-soft` | `#eaf2ee` | Secondary buttons, active sidebar indicator tint |
| `--color-focus` | `--accent-ring` | `#1d6b4a` | Keyboard `:focus-visible` ring |
| `--status-verified-*` | - | `#145338` / `#ecf6f0` / `#b8dac6` | `LAB_VERIFIED`, `ACTIVE`, `ELIGIBLE`, `PUBLISHED`, `COMPLETED` |
| `--status-warning-*` | - | `#8c5008` / `#fef7ec` / `#f0d2a2` | `AI_EXTRACTED`, `PROVISIONAL`, `PENDING_VERIFICATION`, `ESTIMATE` |
| `--status-danger-*` | - | `#9f1239` / `#fff1f2` / `#fecdd3` | `INELIGIBLE`, `SUSPENDED`, `REJECTED`, error alerts |
| `--status-info-*` | - | `#1e4b63` / `#f0f6fa` / `#c5dae6` | Informational banners and neutral operational guidance |

## 3. Typography

- **Editorial Brand Display (`--font-display`)**: `Fraunces` (serif), used strictly on public landing hero and editorial headings to establish institutional credibility without interfering with dashboard readability.
- **Workspace UI & Body (`--font-sans`)**: `Plus Jakarta Sans`, used for all authenticated workspace headings, navigation, forms, tables, and body copy.
- **Technical Identifiers (`--font-mono`)**: `IBM Plex Mono`, used for category codes, UUID references, MFA codes, and audit actions.

## 4. Core Component Primitives

| Component | Path | Purpose |
| --- | --- | --- |
| `AppShell` | `frontend/src/components/AppShell.tsx` | Responsive grouped sidebar with active organisation scope, unboxed role metadata, sticky top header, and mobile slide-over drawer |
| `PageHeader` | `frontend/src/components/ui/PageHeader.tsx` | Breadcrumbs, page title, concise description, optional status badge, right-aligned action cluster |
| `Button` | `frontend/src/components/ui/Button.tsx` | Single-line (`whitespace-nowrap shrink-0`) variants (`primary`, `secondary`, `outline`, `ghost`, `danger`), sizes (`sm`, `md`, `lg`), loading spinner |
| `StatusBanner` | `frontend/src/components/ui/StatusBanner.tsx` | Unified semantic inline banner (`success`, `warning`, `info`, `neutral`) replacing ad-hoc status and boundary notices |
| `TrustBadge` | `frontend/src/components/TrustBadge.tsx` | Controlled semantic status indicator for verification, provenance, eligibility, and estimate states |
| `MetricCard` | `frontend/src/components/EnterprisePrimitives.tsx` | Tabular KPI summary card with optional tone (`default`, `accent`, `warning`) |
| `CircularScoreRing` | `frontend/src/components/EnterprisePrimitives.tsx` | SVG progress ring for 0 to 100 composite match scores and circular exchange rates |
| `CompositorBar` | `frontend/src/components/EnterprisePrimitives.tsx` | GPU-composited (`scaleX`) horizontal bar for 0 to 100 match dimensions and volume separation |
| `StepProgress` | `frontend/src/components/EnterprisePrimitives.tsx` | Dynamic lifecycle progress strip (`done`, `active`, `pending`) |
| `DataTable` | `frontend/src/components/ui/DataTable.tsx` | Accessible responsive table with crisp uppercase column headers, caption, and empty-state slot |
| `TabBar` | `frontend/src/components/ui/TabBar.tsx` | WAI-ARIA `tablist`/`tab` segmented switcher with single-line labels and optional item counts |
| `ConfirmDialog` | `frontend/src/components/ui/ConfirmDialog.tsx` | Accessible modal confirmation dialog for irreversible actions (publishing, suspending, attesting exchanges) |
| `ToastProvider` | `frontend/src/components/ui/Toast.tsx` | Non-intrusive `aria-live="polite"` notifications for real API mutation outcomes |
| `FeedbackStates` | `frontend/src/components/FeedbackStates.tsx` | Skeleton `LoadingState` (`inline`, `metrics`, `cards`, `table`), `EmptyState`, `AccessRestrictedNotice`, and retryable `ErrorAlert` |

## 5. Motion & Accessibility Rules

- All animations use calibrated deceleration curves (`cubic-bezier(0.23, 1, 0.32, 1)`) and GPU-composited properties (`transform`, `opacity`).
- `@media (prefers-reduced-motion: reduce)` eliminates non-essential animations and transitions.
- Interactive touch controls enforce minimum `36px` (`min-h-9`) desktop and `44px` (`min-h-11`) mobile touch targets.
- All UI copy and documentation strictly avoid em dashes (Unicode U+2014) and maintain plain, unambiguous enterprise phrasing.
