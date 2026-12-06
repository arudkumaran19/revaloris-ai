"""Application Discovery Agent for curated, source-grounded industrial applications."""

from __future__ import annotations

import json
from pathlib import Path
from uuid import UUID

from google.adk.agents import LlmAgent
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.ai.agents.runtime import AgentTextRunner, GoogleADKTextRunner, build_llm_agent
from app.ai.exceptions import AIOutputValidationError
from app.ai.prompts.application import (
    build_application_instruction,
    build_application_user_message,
)
from app.ai.schemas import (
    ApplicationDiscoveryResponse,
    GroundedApplicationExplanation,
    LLMApplicationSummaryRaw,
)
from app.ai.tools.knowledge_search import (
    NO_GROUNDED_RECORD_NOTICE,
    search_application_knowledge,
)
from app.ai.validators.extraction_validator import strip_json_fences
from app.ai.validators.knowledge_validator import (
    load_curated_knowledge,
    search_grounded_profiles,
)


def build_application_discovery_agent() -> LlmAgent:
    """Build the ADK Application Discovery Agent."""
    return build_llm_agent(
        name="application_discovery_agent",
        description="Retrieves and explains source-verified material application profiles.",
        instruction=build_application_instruction(),
        output_schema=LLMApplicationSummaryRaw,
        output_key="application_summary",
    )


def discover_grounded_applications(
    category_code: str | None = None,
    material_attributes: list[str] | None = None,
    *,
    material: str | None = None,
    include_unverified: bool = False,
    db: Session | None = None,
) -> ApplicationDiscoveryResponse:
    """Return strictly source-grounded curated application profiles (or admin unverified view)."""
    return search_application_knowledge(
        category_code=category_code,
        material_attributes=material_attributes,
        material=material,
        include_unverified=include_unverified,
        db=db,
    )


async def explain_grounded_applications(
    *,
    category_code: str | None = None,
    material_attributes: list[str] | None = None,
    material: str | None = None,
    knowledge_dir: Path | None = None,
    actor_id: UUID | None = None,
    runner: AgentTextRunner | None = None,
) -> GroundedApplicationExplanation:
    """Summarize strictly source-grounded application profiles citing verified source_ids."""
    bundle = load_curated_knowledge(knowledge_dir=knowledge_dir)
    profiles = search_grounded_profiles(
        bundle,
        category_code=category_code,
        material=material,
        material_attributes=material_attributes,
        include_unverified=False,
    )
    if not profiles:
        discovery = ApplicationDiscoveryResponse(
            applications=[],
            grounded_count=0,
            notice=NO_GROUNDED_RECORD_NOTICE,
        )
        return GroundedApplicationExplanation(
            discovery=discovery,
            summary=NO_GROUNDED_RECORD_NOTICE,
            cited_source_ids=[],
        )

    discovery = ApplicationDiscoveryResponse(
        applications=profiles,
        grounded_count=len(profiles),
        notice=None,
    )
    allowed_source_ids = {
        sid for profile in profiles for sid in profile.source_ids if sid in bundle.sources
    }
    agent = build_application_discovery_agent()
    user_message = build_application_user_message(
        category_code=category_code or "ALL",
        profiles=profiles,
        sources=bundle.sources,
    )
    active_runner = runner or GoogleADKTextRunner()
    raw_text = await active_runner.run(
        agent=agent,
        user_message=user_message,
        actor_id=actor_id,
        resource_id=category_code or "applications",
    )
    try:
        parsed = LLMApplicationSummaryRaw.model_validate(json.loads(strip_json_fences(raw_text)))
    except (json.JSONDecodeError, ValidationError) as exc:
        raise AIOutputValidationError("AI application summary failed schema validation") from exc

    cited = [sid.strip() for sid in parsed.cited_source_ids if sid.strip()]
    if not cited or any(sid not in allowed_source_ids for sid in cited):
        raise AIOutputValidationError(
            "AI application summary must cite only verified source_ids from curated records"
        )

    return GroundedApplicationExplanation(
        discovery=discovery,
        summary=parsed.summary.strip(),
        cited_source_ids=list(dict.fromkeys(cited)),
    )
