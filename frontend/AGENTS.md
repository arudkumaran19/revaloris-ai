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
