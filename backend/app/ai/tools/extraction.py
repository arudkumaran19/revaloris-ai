"""Material attribute extraction tool wrapper."""

from __future__ import annotations

from collections.abc import Sequence

from app.ai.agents.material_agent import AgentTextRunner, extract_material_draft
from app.ai.schemas import MaterialExtractionDraft, ToolCategoryItem
from app.ai.tools.categories import get_material_categories


async def extract_material_attributes(
    description: str,
    context: str | None = None,
    *,
    categories: Sequence[ToolCategoryItem] | None = None,
    runner: AgentTextRunner | None = None,
) -> MaterialExtractionDraft:
    """Extract a validated MaterialExtractionDraft from an untrusted supplier description."""
    active_categories = list(categories) if categories is not None else get_material_categories()
    return await extract_material_draft(
        description=description,
        context=context,
        categories=active_categories,
        runner=runner,
    )
