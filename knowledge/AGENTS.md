# Knowledge Base Instructions

Read root `AGENTS.md`, `docs/AI_ARCHITECTURE.md`, `docs/AI_SAFETY.md`, and `docs/DOMAIN_GLOSSARY.md`.

- **Founder 1** owns this directory (`knowledge/*.json`) and `contracts/ai-*.schema.json`.
- Every profile in `knowledge/application_profiles.json` must validate against `contracts/ai-application.schema.json` and use a `category_code` present in `knowledge/material_categories.json`.
- Required profile fields: `id`, `category_code`, `material`, `application`, `required_properties`, `processing_requirements`, `limitations`, `source_date`, `validation_status`, and `source_ids`.
- Every `source_id` in `source_ids` must resolve to a curated record in `knowledge/sources.json` (`{id, title, publisher, publication_date, citation_or_url}`).
- **Never** fabricate scientific references, `source_ids`, or `ESTABLISHED_REFERENCE` status. Profiles without verified `source_ids` must remain `PENDING_SOURCE_VERIFICATION` and are **not eligible** for grounded AI application recommendations.
- Never promote an application to technically proven solely because an LLM suggested it.
- Do not store personal data or confidential supplier data in static knowledge files.
- Keep `category_code` values stable; coordinate any breaking change with Founder 2 (`backend/`) and Founder 3 (`frontend/`).
