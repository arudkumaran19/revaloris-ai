"""Grounded curated application knowledge retrieval tool."""

from __future__ import annotations

from pathlib import Path

from app.ai.schemas import ApplicationDiscoveryResponse
from app.ai.validators.knowledge_validator import load_curated_knowledge, search_grounded_profiles

NO_GROUNDED_RECORD_NOTICE = (
    "No source-verified application record is currently available in the curated knowledge base."
)


def search_application_knowledge(
    category_code: str,
    material_attributes: list[str] | None = None,
    *,
    material: str | None = None,
    knowledge_dir: Path | None = None,
) -> ApplicationDiscoveryResponse:
    """Retrieve only source-verified application profiles matching the filters."""
    bundle = load_curated_knowledge(knowledge_dir=knowledge_dir)
    profiles = search_grounded_profiles(
        bundle,
        category_code=category_code,
        material=material,
        material_attributes=material_attributes,
    )
    notice = NO_GROUNDED_RECORD_NOTICE if not profiles else None
    return ApplicationDiscoveryResponse(
        applications=profiles,
        grounded_count=len(profiles),
        notice=notice,
    )
