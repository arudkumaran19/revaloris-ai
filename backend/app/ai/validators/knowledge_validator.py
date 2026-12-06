"""Curated knowledge loader and strict source-grounding validator."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

from app.ai.schemas import ApplicationProfileRecord, KnowledgeSourceRecord, ToolCategoryItem
from app.database.enums import ApplicationValidationStatus

GROUNDED_VALIDATION_STATUSES = frozenset(
    {
        ApplicationValidationStatus.CANDIDATE_WITH_SOURCES.value,
        ApplicationValidationStatus.ESTABLISHED_REFERENCE.value,
    }
)


def _default_knowledge_dir() -> Path:
    return Path(__file__).resolve().parents[4] / "knowledge"


@dataclass(frozen=True)
class CuratedKnowledgeBundle:
    """Validated in-memory snapshot of curated JSON knowledge."""

    categories: tuple[ToolCategoryItem, ...]
    profiles: tuple[ApplicationProfileRecord, ...]
    sources: dict[str, KnowledgeSourceRecord]


def load_curated_knowledge(knowledge_dir: Path | None = None) -> CuratedKnowledgeBundle:
    """Load and validate categories, sources, and application profiles from knowledge/."""
    base_dir = knowledge_dir or _default_knowledge_dir()

    raw_categories = json.loads((base_dir / "material_categories.json").read_text(encoding="utf-8"))
    categories = tuple(ToolCategoryItem.model_validate(item) for item in raw_categories)

    raw_sources = json.loads((base_dir / "sources.json").read_text(encoding="utf-8"))
    sources = {
        rec.id: rec for rec in (KnowledgeSourceRecord.model_validate(item) for item in raw_sources)
    }

    raw_profiles = json.loads((base_dir / "application_profiles.json").read_text(encoding="utf-8"))
    profiles = tuple(ApplicationProfileRecord.model_validate(item) for item in raw_profiles)

    return CuratedKnowledgeBundle(
        categories=categories,
        profiles=profiles,
        sources=sources,
    )


def is_profile_grounded(
    profile: ApplicationProfileRecord,
    sources: dict[str, KnowledgeSourceRecord],
) -> bool:
    """Return True only when a profile has approved status and resolving source_ids."""
    if profile.validation_status.value not in GROUNDED_VALIDATION_STATUSES:
        return False
    if not profile.source_ids:
        return False
    return all(source_id in sources for source_id in profile.source_ids)


def search_grounded_profiles(
    bundle: CuratedKnowledgeBundle,
    *,
    category_code: str | None = None,
    material: str | None = None,
    material_attributes: list[str] | None = None,
    include_unverified: bool = False,
) -> list[ApplicationProfileRecord]:
    """Return curated application profiles matching optional filters and grounding policy."""
    normalized_cat = category_code.strip().upper() if category_code else None
    normalized_mat = material.strip().lower() if material else None
    normalized_attrs = {
        attr.strip().lower() for attr in (material_attributes or []) if attr.strip()
    }

    matches: list[ApplicationProfileRecord] = []
    for profile in bundle.profiles:
        if not include_unverified and not is_profile_grounded(profile, bundle.sources):
            continue
        if normalized_cat and profile.category_code != normalized_cat:
            continue
        if normalized_mat and normalized_mat not in profile.material.lower():
            continue
        if normalized_attrs:
            profile_props = {prop.lower() for prop in profile.required_properties}
            if not normalized_attrs.intersection(profile_props):
                continue
        matches.append(profile)
    return matches
