# REVALORIS Enterprise Design Direction

## 1. Brand & Product Positioning

REVALORIS is an auditable B2B circular materials marketplace connecting upstream agro-industrial suppliers, manufacturing buyers, testing laboratories, and platform compliance administrators. The visual system communicates industrial precision, regulatory restraint, and verifiable chain of custody.

## 2. Core Design Principles

1. **Clarity before decoration**: Every section, badge, and metric must justify its presence through operational utility.
2. **Function before visual novelty**: Operational views (`Labs`, `Requirements`, `Materials`, `Moderation`) prioritize task queues, structured inputs, and verifiable evidence ahead of imagery.
3. **Truth-preserving UX**: Never visually merge supplier declarations, AI-extracted drafts, uploaded documents, laboratory-verified values, or economic estimates.
4. **Progressive disclosure**: Present key decision criteria first; place secondary technical constraints and deep metadata in expandable panels.
5. **Calm restraint**: Generous structured spacing, crisp 1px borders (`#e3e7e3`), and minimal elevation reserved strictly for overlays and dialogs.
6. **Honest authorization states**: Separate role/onboarding restrictions from server/network errors and always present a concrete next action.

## 3. Enterprise Benchmarks & Patterns Applied

- **Linear**: Tight operational density, clean 1px hairlines, restrained sidebar grouping, keyboard-friendly disclosure controls.
- **Stripe**: Structured multi-section forms, clear field grouping, tabular numerals for financial/volume outputs, unambiguous error recovery.
- **Ramp**: Purposeful KPI hierarchy highlighting actionable pending items without decorative vanity metrics.

## 4. Visual System Tokens

### Palette
- **Primary Brand**: Deep Forest `#164e36` (`--accent-primary`), Hover `#0f3b28`, Dark Surface `#0f2e21`
- **Supporting Soft Tint**: Sage `#eaf2ee` (`--accent-soft`)
- **Canvas & Surfaces**: Warm Off-White `#f7f8f6` (`--surface-canvas`), Subtle `#f1f4f1`, Clean White `#ffffff`
- **Typography Ink**: Primary Charcoal `#14221d`, Secondary `#43534c`, Muted `#5f7068`
- **Borders**: Hairline `#e3e7e3`, Control Border `#c7d1ca`
- **Semantic Statuses**:
  - Verified / Active / Attested: `#145338` on `#ecf6f0` (`#b8dac6` border)
  - Draft / Provisional / Estimate / Pending: `#8c5008` on `#fef7ec` (`#f0d2a2` border)
  - Restricted / Rejected / Error: `#9f1239` on `#fff1f2` (`#fecdd3` border)

### Typography Scale
- **Display Font**: `Newsreader` (public marketing headings only)
- **Primary UI Sans**: `Plus Jakarta Sans`
- **Technical / Monospace**: `IBM Plex Mono` (`tabular-nums` for scores, quantities, prices, and timestamps)
- **Scale**:
  - Marketing Hero `h1`: `44px` to `56px` (`leading-[1.08]`, `-0.025em`)
  - Marketing Section `h2`: `28px` to `34px`
  - Workspace Page `h1`: `24px` (`sm:text-[28px] sm:leading-[1.2]`)
  - Section Heading `h2`: `17px` to `18px` (`font-semibold`)
  - Card Heading `h3`: `15px` to `16px`
  - Body Copy: `14px` (`leading-relaxed`)
  - Form Labels: `12px` (`font-medium`)
  - Metadata / Captions: `12px`

### Spacing & Layout Grid
- Scale: `4, 8, 12, 16, 20, 24, 32, 40, 48, 64 px`
- Desktop Sidebar Width: `272px` (`lg:w-[272px]`)
- Top Bar Height: `56px` (`h-14`) inside authenticated workspace, `64px` (`h-16`) on public navigation
- Max Content Container: `max-w-6xl` (`1152px`)

## 5. Content & Accessibility Standard

- Sentence case across all headings, navigation items, buttons, tabs, and table headers.
- Active, direct copy tailored to business users; zero generic marketing filler.
- Strict zero em-dash policy across all UI strings, tooltips, alt text, and docs.
- Minimum `44x44px` interactive touch targets for mobile controls, `16px` mobile input floor to prevent iOS auto-zoom, semantic landmarks, visible focus rings, and `prefers-reduced-motion` support.
