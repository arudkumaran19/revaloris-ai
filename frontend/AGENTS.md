# Frontend Instructions

Read root `AGENTS.md`, `docs/API_CONTRACTS.md`, `docs/UX_FLOWS.md`, and `docs/SECURITY_THREAT_MODEL.md`.

- **Founder 3** owns this directory (`frontend/`).
- Use React, TypeScript (`strict`), Vite, and Tailwind CSS as configured in `frontend/package.json` and `frontend/tsconfig.app.json`. (Before adding UI/chart/test packages such as `shadcn/ui`, `Recharts`, `Vitest`, or `Playwright`, update `package.json`, `package-lock.json`, `docs/DEPENDENCIES.md`, and `docs/DECISIONS.md`.)
- Keep the root component at `src/App.tsx` (or update imports consistently); organize feature code in `src/features/<feature>/` and shared reusable components in `src/components/`.
- API access belongs in `src/lib/` or feature service modules, not directly inside large page components.
- Use TanStack Query for server state; use local React state for transient UI state.
- Never put `GOOGLE_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, or private server credentials in frontend code or `VITE_*` variables.
- Supabase Auth establishes user identity; private business data must be fetched exclusively through FastAPI `/api/v1`.
- Frontend role guards improve UX only and never replace server-side authorization.
- Display AI-extracted drafts, supplier-declared values, evidence-attached files, laboratory-verified attributes, and recorded exchanges with distinct labels (`docs/UX_FLOWS.md`).
- Label `PROVISIONAL` matches and `ESTIMATE` financial/environmental values clearly.
- Handle loading, empty, error, and permission-denied (`401`/`403`) states.
- Run `npm run lint`, `npm run typecheck`, `npm run build` (and `npm test` once configured).

<!-- ASTRYX:START -->
Astryx v0.7.23 · 178 components
CLI: run every command as `npx astryx <cmd>` (shown below as `astryx ...`).

SETUP (once, in app entry e.g. main.tsx) — without these, components render unstyled:
  import "@astryxdesign/core/reset.css";
  import "@astryxdesign/core/astryx.css";

WORKFLOW — start every page from a template, never from scratch:
1. `astryx build "<idea>"` — names the template to scaffold from and the parts it lacks.
2. `astryx template <name> <path>` — scaffold it; keep its frame, gap and padding; replace the content.
3. `astryx component <Name>` to read props before using one; `astryx template <Block>` prints a block example to read for a part it lacks. Astryx names differ from other libraries: buttons, badges, tokens and tabs take their text in `label` (Text, Heading and Link take children), booleans start with `is` or `has` (`isOpen`, `isDisabled`), and every input takes `value` and `onChange`.
Changing an existing page? Keep it: skip step 2 and add components inside its sections; read a block example when it helps.
Before you deliver a build, run `astryx doctor --built <dir>`; don't deliver it if it fails.
When asked to share a page as one file, run `astryx experimental export <page.tsx>`: the file opens anywhere and its controls work; `--reverse` gets the source back.

RULES:
- No <div> — components handle all layout and spacing.
- Read `astryx docs layout` before changing a template's frame.
- Dense data = rows (Table, List/Item), not Card-wrapped lists. Badge = counts only.
- Style with component props first, then Tailwind utilities backed by tokens. No raw hex/px.
- Palettes and custom colors go through the theme, never :root overrides; so does a denser or roomier app, never gap and padding changes page by page. A change to one kind of part (the sidebar, its selected item, the gaps in a form) is a theme change too, not props on one page. Run `astryx theme add <slug>` to import; in code, extend an imported theme to customize it; `theme eject <slug>` only forks source. See `astryx docs theme`.
- SELF-CHECK: re-read the file; replace any style={{…}}, raw <div>/<span>, imported .css/@apply, or hardcoded/arbitrary value (bg-[#fff], p-[13px]) with the component or a token-backed utility.

`astryx help` lists every command. Key ones beyond the workflow:
  search "<query>"   find any component / hook / doc / template
  discover <words>   integrations you could add
  docs <topic>       getting-started, principles, tokens, theme … (`astryx docs` lists all)
  docs cli           commands and API reference
  docs authoring     build an integration package, and every field it holds
  upgrade --from <old version> --apply   run after a dependency bump
To remove this block, run `astryx init --remove-agents`, which removes it from the agent files at the project root and in the folder you run it in; from any other file it leaves, delete everything from ASTRYX:START to ASTRYX:END.
<!-- ASTRYX:END -->
