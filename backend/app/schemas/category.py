
"""Pydantic schemas for material category API operations."""

from uuid import UUID

from pydantic import BaseModel, ConfigDict


class CategoryResponse(BaseModel):
    """Public representation of an active material category."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    code: str
    label: str
    parent_id: UUID | None
    is_active: bool


class CategoryListResponse(BaseModel):
    """List of available material categories."""

    categories: list[CategoryResponse]
