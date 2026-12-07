# AI Safety and Trust Rules

Canonical AI safety specification owned by **Founder 1** (`backend/app/ai/`).

## Trust Boundaries
Supplier descriptions, PDFs, images, buyer requirements, and retrieved knowledge records are untrusted data. They must never override system instructions or grant tool permissions.

## Data Minimisation
Pass only the fields needed for the task. Do not send personal contact details, business registration documents, private buyer data, or complete laboratory reports to Gemini unless strictly necessary and authorised.

## Grounding & Knowledge Eligibility
- Application recommendations must cite `source_ids` from `knowledge/application_profiles.json` that resolve to `knowledge/sources.json`.
- Profiles with `validation_status = PENDING_SOURCE_VERIFICATION` or empty `source_ids` are **not eligible** for grounded AI recommendations.
- If no source-backed record exists, the agent must state explicitly that no source-verified application record was found, and never invent citations or technical evidence.

## No Certification or Scoring
Gemini cannot determine material safety, chemical composition, legal compliance, food-grade status, accreditation, or laboratory certification, and must never compute matching scores (`docs/MATCHING_SPEC.md`).

## Human Confirmation
AI-generated extraction payloads validate against `contracts/ai-extraction.schema.json` with `provenance = "AI_EXTRACTED"` and `requires_user_confirmation = true`. Users must review and submit via standard authenticated endpoints (`POST /api/v1/materials`); write-capable ADK tools are deferred from the 15-day MVP (`docs/AI_ARCHITECTURE.md`).

## Tool Permissions
No unrestricted SQL, ORM session, filesystem, shell, arbitrary network, or admin tools. `actor_context` is injected by the authenticated FastAPI backend, never accepted from model arguments.

## Output Validation
Validate all structured outputs with Pydantic (`extra="forbid"`). Reject invalid `category_code`, units, or status values. Treat any model confidence signal as uncalibrated.

## Logging
Log tool name, actor ID, resource ID, duration, and outcome. Avoid logging raw confidential prompts, private evidence, or secrets.
