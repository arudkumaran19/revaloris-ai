"""Grounded curated application knowledge retrieval tool."""

from __future__ import annotations

from pathlib import Path

from sqlalchemy.orm import Session

from app.ai.schemas import ApplicationDiscoveryResponse
from app.ai.validators.knowledge_validator import (
    is_profile_grounded,
    load_curated_knowledge,
    search_grounded_profiles,
)

NO_GROUNDED_RECORD_NOTICE = (
    "No source-verified application record is currently available in the curated knowledge base."
)
UNVERIFIED_RECORDS_INCLUDED_NOTICE = (
    "Includes unverified draft records pending source verification (admin view only)."
)


def search_application_knowledge(
    category_code: str | None = None,
    material_attributes: list[str] | None = None,
    *,
    material: str | None = None,
    include_unverified: bool = False,
    knowledge_dir: Path | None = None,
    db: Session | None = None,
) -> ApplicationDiscoveryResponse:
    """Retrieve application profiles filtered by grounding policy and optional criteria."""
    bundle = load_curated_knowledge(knowledge_dir=knowledge_dir, db=db)
    profiles = search_grounded_profiles(
        bundle,
        category_code=category_code,
        material=material,
        material_attributes=material_attributes,
        include_unverified=include_unverified,
    )
    grounded_count = sum(1 for profile in profiles if is_profile_grounded(profile, bundle.sources))
    if not profiles:
        notice = NO_GROUNDED_RECORD_NOTICE
    elif include_unverified and grounded_count < len(profiles):
        notice = UNVERIFIED_RECORDS_INCLUDED_NOTICE
    else:
        notice = None
    return ApplicationDiscoveryResponse(
        applications=profiles,
        grounded_count=grounded_count,
        notice=notice,
    )
