"""Material Intelligence Agent for structured material passport draft extraction."""

from __future__ import annotations

from collections.abc import Sequence
from uuid import UUID

from google.adk.agents import LlmAgent

from app.ai.agents.runtime import AgentTextRunner, GoogleADKTextRunner, build_llm_agent
from app.ai.prompts.extraction import build_extraction_instruction, build_extraction_user_message
from app.ai.schemas import (
    LLMExtractionRawOutput,
    MaterialExtractionDraft,
    ToolCategoryItem,
)
from app.ai.validators.extraction_validator import validate_extraction_output


def build_material_intelligence_agent(categories: Sequence[ToolCategoryItem]) -> LlmAgent:
    """Build the ADK Material Intelligence Agent with structured output schema."""
    return build_llm_agent(
        name="material_intelligence_agent",
        description="Extracts structured draft material passport attributes from descriptions.",
        instruction=build_extraction_instruction(categories),
        output_schema=LLMExtractionRawOutput,
        output_key="material_extraction_draft",
    )


async def extract_material_draft(
    *,
    description: str,
    context: str | None,
    categories: Sequence[ToolCategoryItem],
    actor_id: UUID | None = None,
    runner: AgentTextRunner | None = None,
) -> MaterialExtractionDraft:
    """Run Material Intelligence Agent and validate output strictly against schema."""
    agent = build_material_intelligence_agent(categories)
    user_message = build_extraction_user_message(description=description, context=context)
    active_runner = runner or GoogleADKTextRunner()
    raw_text = await active_runner.run(
        agent=agent,
        user_message=user_message,
        actor_id=actor_id,
        resource_id="material_extraction_draft",
    )
    allowed_codes = {category.code for category in categories}
    return validate_extraction_output(raw_text, allowed_category_codes=allowed_codes)
