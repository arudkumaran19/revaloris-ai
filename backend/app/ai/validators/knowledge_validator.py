"""Curated knowledge loader and strict source-grounding validator."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.ai.schemas import ApplicationProfileRecord, KnowledgeSourceRecord, ToolCategoryItem
from app.database.enums import ApplicationValidationStatus
from app.models.application_profile import ApplicationProfile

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


def _load_db_profiles(db: Session | None) -> tuple[ApplicationProfileRecord, ...]:
    if db is None:
        return ()
    rows = db.scalars(
        select(ApplicationProfile).options(selectinload(ApplicationProfile.category))
    ).all()
    records: list[ApplicationProfileRecord] = []
    for row in rows:
        if not isinstance(row, ApplicationProfile) or row.category is None:
            continue
        source_ids = [str(ref) for ref in row.source_references if isinstance(ref, str) and ref]
        records.append(
            ApplicationProfileRecord.model_validate(
                {
                    "id": f"APP-DB-{row.id.hex[:12].upper()}",
                    "category_code": row.category.code,
                    "material": row.material,
                    "application": row.application_name,
                    "required_properties": list(row.required_properties) or ["unspecified"],
                    "processing_requirements": list(row.processing_requirements),
                    "limitations": list(row.limitations),
                    "source_date": row.source_date,
                    "validation_status": row.validation_status,
                    "source_ids": source_ids,
                }
            )
        )
    return tuple(records)


def _profile_content_key(profile: ApplicationProfileRecord) -> tuple[str, str, str]:
    return (
        profile.category_code.strip().upper(),
        profile.material.strip().lower(),
        profile.application.strip().lower(),
    )


def load_curated_knowledge(
    knowledge_dir: Path | None = None,
    *,
    db: Session | None = None,
) -> CuratedKnowledgeBundle:
    """Load and validate categories, sources, and application profiles from knowledge/ and DB."""
    base_dir = knowledge_dir or _default_knowledge_dir()

    raw_categories = json.loads((base_dir / "material_categories.json").read_text(encoding="utf-8"))
    categories = tuple(ToolCategoryItem.model_validate(item) for item in raw_categories)

    raw_sources = json.loads((base_dir / "sources.json").read_text(encoding="utf-8"))
    sources = {
        rec.id: rec for rec in (KnowledgeSourceRecord.model_validate(item) for item in raw_sources)
    }

    raw_profiles = json.loads((base_dir / "application_profiles.json").read_text(encoding="utf-8"))
    json_profiles = [ApplicationProfileRecord.model_validate(item) for item in raw_profiles]
    db_profiles = _load_db_profiles(db)

    seen_ids: set[str] = set()
    seen_keys: set[tuple[str, str, str]] = set()
    merged: list[ApplicationProfileRecord] = []
    for profile in [*json_profiles, *db_profiles]:
        content_key = _profile_content_key(profile)
        if profile.id in seen_ids or content_key in seen_keys:
            continue
        seen_ids.add(profile.id)
        seen_keys.add(content_key)
        merged.append(profile)

    return CuratedKnowledgeBundle(
        categories=categories,
        profiles=tuple(merged),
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
