"""Active material category lookup tool."""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.ai.schemas import ToolCategoryItem
from app.ai.validators.knowledge_validator import load_curated_knowledge
from app.services.category_service import list_active_categories


def get_material_categories(db: Session | None = None) -> list[ToolCategoryItem]:
    """Return active material categories from DB or curated knowledge fallback."""
    if db is not None:
        rows = list_active_categories(db)
        return [ToolCategoryItem(code=row.code, label=row.label) for row in rows]

    bundle = load_curated_knowledge()
    return list(bundle.categories)
