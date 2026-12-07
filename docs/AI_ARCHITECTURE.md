# Gemini and Google ADK Architecture

Canonical AI subsystem specification owned by **Founder 1** (`backend/app/ai/`).

## Purpose
Use Gemini for language understanding, structured extraction, knowledge-grounded explanations, and guided user interaction. Use Google ADK for controlled orchestration. Use deterministic Python services (`backend/app/services/`) for matching scores (`docs/MATCHING_SPEC.md`), circular value calculations, and persistent state changes.

## Agents
1. **Material Intelligence Agent:** Parse supplier description, propose `category_code` and `attributes`, identify `missing_fields`, and return a draft payload validating against `contracts/ai-extraction.schema.json`.
2. **Application Discovery Agent:** Retrieve curated application profiles from `knowledge/application_profiles.json` / `application_profiles` and explain required tests, processing requirements, and limitations, strictly citing verified `source_ids`.
3. **Marketplace Assistant:** Explain existing deterministic matches (`POST /api/v1/matches/{id}/explain`), compare requirement fields, explain circular value estimates, and guide users through enquiry workflows.

## Canonical Tool Contracts (Read-Only & Compute for 15-Day MVP)

All tools use typed Pydantic inputs and outputs. `actor_context` is injected by the FastAPI backend from the verified JWT and organisation membership, and **never** accepted from model-generated arguments.

| Tool Name | Arguments | Return Schema / Purpose | Permission |
|---|---|---|---|
| `get_material_categories()` | `()` | Active category `{code, label}` list from `material_categories` | Read |
| `extract_material_attributes(description, context)` | `description: str`, `context: str | None` | Validates against `contracts/ai-extraction.schema.json` (`provenance = "AI_EXTRACTED"`, `requires_user_confirmation = true`) | Compute |
| `search_application_knowledge(category_code, material_attributes)` | `category_code: str`, `material_attributes: list[str] | None` | Returns only grounded records (`validation_status` in `CANDIDATE_WITH_SOURCES`, `ESTABLISHED_REFERENCE`, non-empty `source_ids`) matching `contracts/ai-application.schema.json`; returns empty list + explicit notice if no grounded source exists | Read |
| `get_authorised_material_passport(passport_id, actor_context)` | `passport_id: UUID`, `actor_context: ActorContext` | Returns passport only if caller owns it or it is `PUBLISHED` and caller is authorised | Read |
| `get_authorised_requirement(requirement_id, actor_context)` | `requirement_id: UUID`, `actor_context: ActorContext` | Returns buyer requirement strictly scoped to caller's `buyer_business_id` (or `ADMIN`) | Read |
| `calculate_material_matches(passport_id, requirement_id, actor_context)` | `passport_id: UUID`, `requirement_id: UUID`, `actor_context: ActorContext` | Calls `matching_service`; returns `MatchResponse` (`contracts/match-response.schema.json`) | Compute |
| `calculate_circular_value(cost_inputs, actor_context)` | `cost_inputs: ValueCalculatorInput`, `actor_context: ActorContext` | Calls `value_service` using functional-unit formula $C_a = (C_m + C_t + C_p + C_q + C_h + C_s) / Y$; returns `ESTIMATE` | Compute |
| `explain_match(match_id, actor_context)` | `match_id: UUID`, `actor_context: ActorContext` | Reads stored deterministic `MatchResponse` for authorised actor and produces plain-language explanation without altering `score` or `eligibility` | Read / Compute |

### Deferred Write Tools (15-Day MVP Decision)
Write-capable ADK tools (`create_passport_draft`, `submit_enquiry`) are **explicitly deferred** for the 15-day MVP. Persistent writes must occur only when the authenticated human user reviews the draft/explanation in the UI and submits directly through standard FastAPI endpoints (`POST /api/v1/materials`, `POST /api/v1/enquiries`). No `confirmation_token` mechanism is implemented in the MVP.

## Tool Rules
- Typed Pydantic input and output on every tool; reject extra fields (`extra="forbid"`).
- Narrow single-purpose tools; no unrestricted SQL/ORM session access inside `backend/app/ai/`.
- No arbitrary HTTP, shell, or filesystem tools.
- Read tools enforce organisation-level access via `actor_context`.
- Agents cannot approve businesses, verify lab results, certify materials, change verification/impact status, or complete exchanges.

## Extraction Output Contract
Must validate against `contracts/ai-extraction.schema.json`:
- `material_name`, `category_code` (from `knowledge/material_categories.json` or `null`), `source_process`, `quantity`, `unit`, `availability_frequency`, `attributes` (each with `source_type = "AI_EXTRACTED"`), `missing_fields`, `provenance = "AI_EXTRACTED"`, `requires_user_confirmation = true`.

## Application Discovery Grounding Rule
- Only surface profiles whose `source_ids` resolve to `knowledge/sources.json` and whose `validation_status` is `CANDIDATE_WITH_SOURCES` or `ESTABLISHED_REFERENCE`.
- If all profiles for a material are `PENDING_SOURCE_VERIFICATION` or `source_ids` is empty, the agent must state explicitly: *"No source-verified application record is currently available in the curated knowledge base."*

## Model Configuration
Read `GEMINI_MODEL` from environment configuration (`backend/app/core/config.py`). Do not hard-code model IDs inside agent or prompt files. Verify the configured model is enabled for `GOOGLE_API_KEY` before demo day. Do not pin `google-genai` separately in `pyproject.toml`; let `google-adk` resolve its compatible SDK dependency.

## Evaluation Matrix
Test coverage required in `backend/tests/`:
- Clear-text extraction validating against `contracts/ai-extraction.schema.json`.
- Ambiguous descriptions and missing quantity/unit (`null` + `missing_fields`).
- Contradictory fields.
- Prompt injection in descriptions and uploaded text.
- Unknown material category (`category_code: null`).
- Unsupported or ungrounded application request (must not fabricate `source_ids`).
- Malformed structured output, timeout, and provider error handling.
- Tool permission boundaries (cross-tenant `actor_context` rejection).
