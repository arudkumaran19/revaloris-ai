"""Top-level Google ADK orchestrator composing REVALORIS AI agents."""

from __future__ import annotations

from collections.abc import Sequence

from google.adk.agents import LlmAgent

from app.ai.agents.application_agent import build_application_discovery_agent
from app.ai.agents.marketplace_agent import build_marketplace_assistant_agent
from app.ai.agents.material_agent import build_material_intelligence_agent
from app.ai.schemas import ToolCategoryItem
from app.core.config import settings


def build_orchestrator_agent(categories: Sequence[ToolCategoryItem]) -> LlmAgent:
    """Build the controlled REVALORIS root orchestrator agent."""
    material_agent = build_material_intelligence_agent(categories)
    application_agent = build_application_discovery_agent()
    marketplace_agent = build_marketplace_assistant_agent()
    return LlmAgent(
        name="revaloris_ai_orchestrator",
        model=settings.gemini_model.strip(),
        description="Routes REVALORIS AI tasks across extraction, discovery, and explanation.",
        instruction=(
            "Route material description parsing to material_intelligence_agent, "
            "curated application lookup to application_discovery_agent, and "
            "deterministic match explanations to marketplace_assistant_agent. "
            "Never compute match scores, certify materials, or bypass user confirmation."
        ),
        sub_agents=[material_agent, application_agent, marketplace_agent],
    )
