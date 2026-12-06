# System Architecture

Canonical architecture overview owned by **Founder 2** (with Founders 1 and 3).

## Decision
Modular monolith (`ADR-001`): React + TypeScript + Vite + Tailwind CSS frontend, FastAPI backend, PostgreSQL database, managed Supabase Auth and private Supabase Storage, Gemini + Google ADK in backend.

## Component Boundaries
- **Frontend (`frontend/`):** presentation, forms, Supabase Auth session handling, authenticated FastAPI API calls. Root entry component is `frontend/src/App.tsx`.
- **FastAPI API (`backend/app/api/v1/`):** request routing, schema validation, calling application services.
- **Security (`backend/app/security/`):** Supabase JWT verification, `users.platform_role` / `business_members` resolution, RBAC, and resource ownership enforcement.
- **Services (`backend/app/services/`):** canonical business rules, deterministic matching (`docs/MATCHING_SPEC.md`), circular value calculator, state machine transitions, and transactional workflows.
- **Models (`backend/app/models/`):** SQLAlchemy persistence models aligned with `docs/DATABASE_SCHEMA.md` and Alembic migrations (`backend/alembic/`).
- **AI subsystem (`backend/app/ai/`):** Gemini + Google ADK extraction, grounded knowledge retrieval, and natural-language explanations (`docs/AI_ARCHITECTURE.md`).
- **Knowledge base (`knowledge/`):** curated category taxonomy, compatibility weights, application profiles, and source registry.
- **PostgreSQL:** canonical source of truth for marketplace state.
- **Supabase Storage:** private object storage bucket accessed exclusively via FastAPI using `SUPABASE_SERVICE_ROLE_KEY` to store uploads and issue short-lived signed download URLs.

## Data Flow
`Browser -> Supabase Auth -> access token -> FastAPI -> verify JWT (JWKS/issuer) -> resolve user/business membership -> authorize resource -> service -> PostgreSQL / private Supabase Storage`

AI flow:
`API -> authorised minimal context -> ADK agent -> allowlisted read/compute tool -> validated service/retrieval -> Pydantic validation -> user review in UI -> explicit user submit to REST API`

## Hard Boundaries
- AI never becomes the source of truth for marketplace state.
- AI cannot bypass application services or perform direct DB/ORM writes.
- Frontend never queries private marketplace tables directly via Supabase PostgREST.
- Matching and circular value calculations are deterministic Python services (`docs/MATCHING_SPEC.md`), never LLM-computed.
- Evidence upload and signed-download routes are deferred; when implemented, evidence and lab report files must be private and accessed only via backend-authorized signed URLs.
- Audit events (`audit_logs`) are written for privileged and state-changing operations.
- Excluded from MVP: payments/escrow, logistics dispatch, blockchain, carbon-credit marketplace, autonomous certification, ERP integrations, microservices, Kubernetes, Next.js, Redux, LangChain, and vector databases.

## Local vs Cloud Environment Topology
- **Local development:** Local PostgreSQL 17 via `docker-compose.yml` (host port `5433`, bound to localhost) + hosted development Supabase project for Auth (configured via `backend/.env` and `frontend/.env`). Evidence storage routes are not implemented. `supabase/config.toml` is reserved for optional local Supabase CLI policy/storage testing; Alembic (`backend/alembic/`) is the sole migration history for application tables (`supabase/migrations/README.md`).
- **Deployment:** Frontend on Vercel, Backend on Render (or equivalent), PostgreSQL/Auth/Storage on Supabase, `GOOGLE_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` stored in backend host secret manager only.

## Scaling Path
Keep domain modules cleanly isolated inside the monolith. Extract a service only when traffic, ownership, or deployment constraints justify it.
