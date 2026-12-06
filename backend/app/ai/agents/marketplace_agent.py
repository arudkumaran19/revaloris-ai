"""Marketplace Assistant Agent for deterministic match explanation."""

from __future__ import annotations

import json
from typing import Any
from uuid import UUID

from google.adk.agents import LlmAgent
from pydantic import ValidationError

from app.ai.agents.runtime import AgentTextRunner, GoogleADKTextRunner, build_llm_agent
from app.ai.exceptions import AIOutputValidationError
from app.ai.prompts.explanation import build_explanation_instruction, build_explanation_user_message
from app.ai.schemas import LLMMatchExplanationRaw, MatchExplanationResponse
from app.ai.validators.extraction_validator import strip_json_fences
from app.database.enums import MatchEligibilityStatus


def build_marketplace_assistant_agent() -> LlmAgent:
    """Build the ADK Marketplace Assistant Agent."""
    return build_llm_agent(
        name="marketplace_assistant_agent",
        description="Explains stored deterministic match breakdowns and missing evidence.",
        instruction=build_explanation_instruction(),
        output_schema=LLMMatchExplanationRaw,
        output_key="match_explanation",
    )


async def explain_match_payload(
    *,
    match_payload: dict[str, Any],
    actor_id: UUID | None = None,
    runner: AgentTextRunner | None = None,
) -> MatchExplanationResponse:
    """Generate a validated plain-language explanation without changing score/eligibility."""
    agent = build_marketplace_assistant_agent()
    user_message = build_explanation_user_message(match_payload)
    active_runner = runner or GoogleADKTextRunner()
    raw_text = await active_runner.run(
        agent=agent,
        user_message=user_message,
        actor_id=actor_id,
        resource_id=str(match_payload.get("match_id", "-")),
    )
    try:
        parsed = LLMMatchExplanationRaw.model_validate(json.loads(strip_json_fences(raw_text)))
    except (json.JSONDecodeError, ValidationError) as exc:
        raise AIOutputValidationError("AI match explanation failed schema validation") from exc

    return MatchExplanationResponse(
        match_id=UUID(str(match_payload["match_id"])),
        eligibility=MatchEligibilityStatus(str(match_payload["eligibility"])),
        score=match_payload["score"],
        explanation=parsed.explanation,
        missing_information=list(match_payload.get("missing_information", [])),
    )
