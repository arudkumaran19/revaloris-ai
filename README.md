# REVALORIS

REVALORIS is an AI-assisted B2B circular materials marketplace for eligible agricultural and non-hazardous industrial by-products (such as rice husk, coconut husk/coir residue, pineapple peels, and sawdust). The platform connects suppliers, industrial buyers, accredited testing laboratories, and platform administrators through a verified Material Passport, deterministic compatibility matching, laboratory verification workflows, and source-grounded AI assistance.

---

## Architecture & Tech Stack

REVALORIS uses a modular monolith architecture with strict server-side authorization and deterministic business logic:

- **Backend (`backend/`)**: Python 3.12, FastAPI (`0.165.0`), SQLAlchemy (`2.0.58`), Alembic (`1.20.1`), Pydantic v2 (`2.14.4`), psycopg v3, and PyJWT.
- **Database**: PostgreSQL 17 (`docker-compose.yml` publishes `127.0.0.1:5433`; optional local Supabase CLI stack runs on `54321` / `54322`).
- **AI Engine (`backend/app/ai/`)**: Google ADK (`google-adk==2.15.1`) with Gemini (`GEMINI_MODEL`, default `gemini-3.5-flash-lite`) for:
  - Material draft extraction (`POST /api/v1/materials/ai/extract`) producing `AI_EXTRACTED` drafts (`requires_user_confirmation = true`)
  - Match explanation (`POST /api/v1/matches/{match_id}/explain`) persisted to `matches.explanation` with `?regenerate=true` support
  - Source-grounded application discovery & Q&A (`GET /api/v1/applications`, `POST /api/v1/applications/explain`) citing curated `knowledge/sources.json` IDs
  - Circular value sensitivity explanation (`POST /api/v1/value/explain`) paired with deterministic Decimal math
- **Authentication & Private Storage (`supabase/`)**: Supabase Auth (JWT JWKS verification + TOTP `aal2` MFA for `ADMIN` users via `supabase/config.toml`) and private evidence storage (`revaloris-evidence-private`) accessed exclusively through server-issued signed URLs.
- **Frontend (`frontend/`)**: React 19, TypeScript 5.9, Vite 8, Astryx Design System (`@astryxdesign/core@0.7.23`, `@astryxdesign/theme-neutral@0.7.23`, StyleX), Tailwind CSS v4, TanStack React Query v5, React Router v7, Lucide icons, and Three.js (`CircularExchange3D`).

---

## Repository Layout

```text
revaloris_ai/
├── backend/
│   ├── alembic/                  # Database migrations
│   ├── app/
│   │   ├── ai/                   # Google ADK agents, prompts, tools, validators
│   │   ├── api/v1/               # FastAPI routers (materials, matching, enquiries, labs, value, admin)
│   │   ├── core/                 # Settings, logging, rate limiting, exception handlers
│   │   ├── database/             # Engine, base, enums, demo seeders
│   │   ├── models/               # SQLAlchemy 2.0 ORM models
│   │   ├── schemas/              # Pydantic API contracts
│   │   ├── security/             # JWT/JWKS auth, RBAC, admin aal2 MFA enforcement
│   │   └── services/             # Deterministic matching, value math, moderation, evidence, audits
│   ├── scripts/
│   │   ├── export_openapi.py     # Exports FastAPI OpenAPI schema to contracts/openapi.json
│   │   └── seed_demo.py          # Seeds demo accounts, businesses, listings, labs, and matches
│   ├── tests/
│   │   ├── unit/                 # Isolated unit & contract tests (no DB required with --noconftest)
│   │   ├── integration/          # PostgreSQL-backed API & workflow tests
│   │   └── security/             # Auth, RBAC, cross-tenant, and private evidence tests
│   └── pyproject.toml
├── frontend/
│   ├── public/images/            # Material and facility photography
│   ├── src/
│   │   ├── components/           # AppShell, BrandMark, TrustBadge, FeedbackStates, UI primitives
│   │   ├── features/             # Auth, onboarding, materials, applications, requirements, enquiries, labs, value, moderation
│   │   ├── lib/                  # API client, formatters, shared TypeScript contracts
│   │   └── test/                 # Vitest + Testing Library component & workflow suites
│   └── package.json
├── contracts/                    # Shared JSON schemas and exported openapi.json
├── knowledge/                    # Curated material categories, application_profiles.json, sources.json
├── supabase/                     # Local Supabase CLI config (TOTP MFA enabled) & SQL migrations
├── docs/                         # Canonical specs (API_CONTRACTS.md, DATABASE_SCHEMA.md, MATCHING_SPEC.md, etc.)
├── docker-compose.yml            # Local PostgreSQL 17 service (port 5433)
└── package.json                  # npm workspace root (frontend)
```

---

## Prerequisites

- **Python 3.12** (`>=3.12,<3.13`) and **`uv`** (recommended for reproducible installs; `venv` + `pip` also supported)
- **Node.js 22.12+** and **npm 10+**
- **Docker Desktop / Docker Engine** (for PostgreSQL 17 and optional local Supabase CLI stack)
- **Git**
- *(Optional)* **Supabase CLI** (`supabase start`) if running Auth & Storage locally instead of a hosted Supabase project
- *(Optional)* **Google Gemini API Key** (`GOOGLE_API_KEY`) for live AI extraction and explanation endpoints

---

## Step-by-Step Local Setup

### 1. Configure Environment Variables

Create the three environment files from their examples (never commit `.env` files):

1. **Root `.env`** (from `.env.example`):
   Set `POSTGRES_PASSWORD` to a local-only password for Docker Compose PostgreSQL.

2. **Backend `backend/.env`** (from `backend/.env.example`):
   ```env
   APP_NAME=REVALORIS API
   APP_ENV=development
   API_V1_PREFIX=/api/v1
   FRONTEND_ORIGIN=http://localhost:3000

   # Match POSTGRES_PASSWORD from root .env (Docker Compose runs on 127.0.0.1:5433)
   DATABASE_URL=postgresql+psycopg://revaloris:YOUR_LOCAL_PASSWORD@127.0.0.1:5433/revaloris

   # Supabase Auth JWT verification & private Storage (server-side only)
   # For local Supabase CLI, use http://127.0.0.1:54321 and local JWKS/service-role key
   SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   SUPABASE_JWKS_URL=https://YOUR_PROJECT.supabase.co/auth/v1/.well-known/jwks.json
   SUPABASE_ISSUER=https://YOUR_PROJECT.supabase.co/auth/v1
   SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
   SUPABASE_STORAGE_BUCKET=revaloris-evidence-private
   MAX_UPLOAD_SIZE_BYTES=10485760
   SIGNED_URL_TTL_SECONDS=300

   # Gemini / Google ADK (server-side only; never expose to frontend)
   GOOGLE_API_KEY=your_gemini_api_key
   GEMINI_MODEL=gemini-3.5-flash-lite

   RATE_LIMIT_REQUESTS_PER_MINUTE=60
   LOG_LEVEL=INFO
   ```
   > **CORS & Port note**: `npm run dev` in `frontend/package.json` runs Vite on port `3000` (`http://localhost:3000`), or you can run `npx vite --port 5173` if `FRONTEND_ORIGIN=http://localhost:5173` is set in `backend/.env`. Ensure `FRONTEND_ORIGIN` matches the active Vite origin.

3. **Frontend `frontend/.env`** (from `frontend/.env.example`):
   ```env
   VITE_API_BASE_URL=http://localhost:8000/api/v1
   VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

### 2. Start PostgreSQL 17 (and Optional Local Supabase)

Start the Docker PostgreSQL database on `127.0.0.1:5433`:

```bash
docker compose up -d db
```

*(Optional)* If using the local Supabase CLI stack for Auth & Storage (includes `[auth.mfa.totp]` enabled in `supabase/config.toml` for `ADMIN` `aal2` MFA):

```bash
supabase start
```

### 3. Install Backend Dependencies, Migrate & Seed

From `backend/`:

```bash
cd backend
uv sync --extra dev
```

*(Without `uv`: `python -m venv .venv`, activate it, and run `pip install -e ".[dev]"`.)*

Apply Alembic database migrations:

```bash
uv run alembic upgrade head
```

Seed demo categories, curated knowledge, sample listings, labs, and sandbox accounts:

```bash
uv run python scripts/seed_demo.py
```

Start the FastAPI backend server:

```bash
uv run uvicorn app.main:app --reload --port 8000
```

- Health check: `http://localhost:8000/health`
- Interactive OpenAPI docs: `http://localhost:8000/docs`

### 4. Install Frontend Dependencies & Start Dev Server

From the repository root (workspace-aware) or inside `frontend/`:

```bash
npm install
npm run dev
```

Or inside `frontend/`:

```bash
cd frontend
npm install
npm run dev
```

- Frontend application: `http://localhost:3000` (or `http://127.0.0.1:5173` when launched with `--port 5173`)

### 5. Local Sandbox Accounts

Running `uv run python scripts/seed_demo.py` creates demo categories, sample listings, requirements, lab scopes, and sandbox users (default password `Revaloris!2026` in local sandbox):

- `enterprise@revaloris.example`: Active multi-role account (`SUPPLIER`, `BUYER`, `LABORATORY`)
- `admin@revaloris.example`: Platform `ADMIN` + multi-role memberships (enforces `aal2` TOTP MFA via Supabase Auth on admin routes)

---

## Verification, Linting & Testing

### Backend Checks

1. **Lint, formatting, and static typechecking** (inside `backend/`):
   ```bash
   uv run ruff check .
   uv run ruff format --check .
   uv run mypy app
   ```

2. **Fast isolated unit & contract tests (no database required)**:
   ```bash
   uv run pytest --noconftest tests/unit/ -q
   ```

3. **Full PostgreSQL integration & security suite**:
   Backend integration tests require a dedicated `_test` PostgreSQL database (never the `5433` dev DB) configured with:
   - `TEST_DATABASE_URL` (e.g. `postgresql+psycopg://revaloris:PASSWORD@127.0.0.1:5434/revaloris_test`)
   - `TEST_DATABASE_NAME=revaloris_test`
   - `TEST_DATABASE_MODE=local` (or `github-runner` on `127.0.0.1:5432` in CI)

   ```bash
   uv run pytest
   ```

4. **Re-exporting the OpenAPI Contract** (required whenever API routes or schemas change):
   ```bash
   uv run python scripts/export_openapi.py
   ```
   `tests/unit/test_openapi_contract.py` verifies `contracts/openapi.json` matches the live FastAPI app and has zero sensitive fields.

### Frontend Checks

From `frontend/` (or via root workspace scripts):

```bash
cd frontend
npx astryx doctor   # Verify Astryx Design System CSS, theme, and props (24 checks)
npm run lint        # ESLint
npm run typecheck   # TypeScript (tsc -b --pretty)
npm test            # Vitest unit & component suite (51 tests)
npm run build       # Production Vite bundle
```

---

## API Surface Overview (`/api/v1`)

All business routes are served under `API_V1_PREFIX=/api/v1` (see `docs/API_CONTRACTS.md` and `contracts/openapi.json` for full schemas):

- **Identity & Businesses**: `GET /users/me`, `POST /businesses`, `GET /businesses/me`, `GET /categories`
- **Materials, AI Extraction & Evidence**: `POST /materials/ai/extract`, `POST /materials`, `GET /materials` (redacts `evidence` for unverified callers), `GET /materials/{passport_id}`, `PATCH /materials/{passport_id}` (resets `LAB_VERIFIED` on spec edits), `POST /materials/{passport_id}/publish`, `POST /materials/{passport_id}/evidence`, `GET /evidence/{evidence_id}/download-url`
- **Grounded Applications**: `GET /applications`, `POST /applications/explain`
- **Requirements & Deterministic Matching**: `GET /requirements`, `POST /requirements`, `POST /requirements/{requirement_id}/matches`, `GET /matches/{match_id}`, `POST /matches/{match_id}/explain` (persisted & cached unless `?regenerate=true`)
- **Enquiries, Samples & Exchanges**: `POST /enquiries`, `GET /enquiries`, `PATCH /enquiries/{enquiry_id}`, `POST /enquiries/{enquiry_id}/samples`, `PATCH /samples/{sample_id}`, `POST /enquiries/{enquiry_id}/agreement`, `POST /enquiries/{enquiry_id}/complete`
- **Laboratories**: `GET /labs/recommend`, `POST /labs/profile`, `POST /verification-requests`, `GET /lab/requests`, `PATCH /lab/requests/{id}/sample-received`, `PATCH /lab/requests/{id}/testing`, `POST /lab/requests/{id}/results`
- **Circular Value & Analytics**: `POST /value/calculate`, `POST /value/explain`, `GET /analytics/dashboard`, `GET /analytics/impact`
- **Admin Governance (`ADMIN` + `aal2` MFA)**: `GET /admin/businesses`, `PATCH /admin/businesses/{id}/verify`, `GET /admin/labs`, `PATCH /admin/labs/{id}/verify`, `GET /admin/verification-requests`, `POST /admin/verification-requests/{id}/assign`, `GET /admin/reports`, `PATCH /admin/reports/{id}`, `POST /admin/categories`, `PATCH /admin/categories/{code}`, `POST /admin/materials/{id}/suspend`, `POST /admin/materials/{id}/restore`, `GET /admin/audit-logs`

---

## CI/CD Workflows

- **Backend CI (`.github/workflows/backend-ci.yml`)**: Runs on `backend/**` and `contracts/**` changes with a PostgreSQL 17 service (`127.0.0.1:5432/revaloris_test`), executing `ruff check .`, `ruff format --check .`, `mypy app`, Alembic migrations, and the full `pytest` unit, integration, and security suite.
- **Frontend CI (`.github/workflows/frontend-ci.yml`)**: Runs on `frontend/**` changes with Node 22.12, executing ESLint, TypeScript `typecheck`, `vitest run`, and `vite build`.

---

## Product & Security Guardrails

- **FastAPI is the sole business-data API**: Browser code authenticates with Supabase Auth (`VITE_SUPABASE_ANON_KEY`) and must never query private PostgreSQL tables directly or receive `SUPABASE_SERVICE_ROLE_KEY` or `GOOGLE_API_KEY`.
- **AI Firewall & Provenance**:
  - AI extraction creates drafts (`provenance = "AI_EXTRACTED"`, `verification_status = "UNVERIFIED"`, `requires_user_confirmation = true`), never verified facts.
  - Editing technical specs on a `LAB_VERIFIED` Material Passport automatically resets `verification_status` to `SUPPLIER_DECLARED` and logs an audit event.
  - Application recommendations cite only verified `source_ids` from `knowledge/sources.json` and curated records in `knowledge/application_profiles.json`.
- **Deterministic Matching & Economics**:
  - Compatibility scores (`M = 0.30P + 0.25Q + 0.15V + 0.10L + 0.15E + 0.05S`) and mandatory safety/eligibility gates are computed deterministically in `backend/app/services/matching_service.py` (`docs/MATCHING_SPEC.md`). Unknown critical or hazard attributes keep matches `PROVISIONAL`.
  - Circular Value Calculator calculations use Python `Decimal` math (`backend/app/services/value_service.py`), marked as `ESTIMATE`.
- **Laboratory & Exchange Integrity**:
  - Lab result submissions require an `IN_TESTING` assigned request and a registered private `LAB_CERTIFICATE` `report_path` uploaded by an active member of the assigned lab.
  - Exchange completion enforces counterparty confirmation (`COUNTERPARTY_CONFIRMATION_REQUIRED`) and decrements `ONE_OFF` listing inventory atomically.
  - Private evidence downloads require `ACTIVE` verified organisation status or assigned `APPROVED` lab reviewer access and are served via short-lived signed URLs.

---

## Documentation & Ownership Index

Canonical ownership is defined in `docs/TEAM-OWNERSHIP.md`:

- **Founder 1**: `backend/app/ai/`, `knowledge/`, `contracts/ai-*.schema.json`, and AI tests.
- **Founder 2**: `backend/app/api/`, `core/`, `models/`, `schemas/`, `services/`, `database/`, `security/`, `backend/alembic/`, `contracts/openapi.json`, and `contracts/match-response.schema.json`.
- **Founder 3**: `frontend/`, `.github/workflows/`, root config/deployment files, `backend/tests/security/`, and `supabase/` alignment.

Key specifications in `docs/`:
- `AGENTS.md` and `docs/AGENT_REFERENCE_INDEX.md` (contributor and coding-agent rules)
- `docs/PRODUCT_BRIEF.md` & `docs/PRD.md`
- `docs/ARCHITECTURE.md` & `docs/AI_ARCHITECTURE.md`
- `docs/DATABASE_SCHEMA.md` & `docs/API_CONTRACTS.md`
- `docs/MATCHING_SPEC.md` & `docs/SECURITY_THREAT_MODEL.md`
- `docs/DECISIONS.md` (recorded ADRs and dependency rules)
