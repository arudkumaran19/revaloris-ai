"""Application Discovery Agent for curated, source-grounded industrial applications."""

from __future__ import annotations

from google.adk.agents import LlmAgent

from app.ai.agents.runtime import build_llm_agent
from app.ai.prompts.application import build_application_instruction
from app.ai.schemas import ApplicationDiscoveryResponse
from app.ai.tools.knowledge_search import search_application_knowledge


def build_application_discovery_agent() -> LlmAgent:
    """Build the ADK Application Discovery Agent."""
    return build_llm_agent(
        name="application_discovery_agent",
        description="Retrieves and explains source-verified material application profiles.",
        instruction=build_application_instruction(),
    )


def discover_grounded_applications(
    category_code: str | None = None,
    material_attributes: list[str] | None = None,
    *,
    material: str | None = None,
    include_unverified: bool = False,
) -> ApplicationDiscoveryResponse:
    """Return strictly source-grounded curated application profiles (or admin unverified view)."""
    return search_application_knowledge(
        category_code=category_code,
        material_attributes=material_attributes,
        material=material,
        include_unverified=include_unverified,
    )
