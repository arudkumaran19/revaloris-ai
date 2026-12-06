"""Pydantic schemas for material category API operations."""

from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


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


class AdminCategoryCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str = Field(pattern=r"^[A-Z][A-Z0-9_]{1,99}$")
    label: str = Field(min_length=2, max_length=255)
    description: str | None = Field(default=None, max_length=2000)
    parent_id: UUID | None = None

    @field_validator("label")
    @classmethod
    def normalize_label(cls, value: str) -> str:
        normalized = value.strip()
        if len(normalized) < 2:
            raise ValueError("Category label must contain at least two characters")
        return normalized

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class AdminCategoryUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    label: str | None = Field(default=None, min_length=2, max_length=255)
    description: str | None = Field(default=None, max_length=2000)
    is_active: bool | None = None

    @model_validator(mode="before")
    @classmethod
    def reject_null_nonnullable_fields(cls, data: object) -> object:
        if isinstance(data, dict):
            for field in ("label", "is_active"):
                if field in data and data[field] is None:
                    raise ValueError(f"{field} cannot be null")
        return data

    @model_validator(mode="after")
    def require_an_update(self) -> "AdminCategoryUpdateRequest":
        if not self.model_fields_set:
            raise ValueError("At least one category field must be provided")
        return self

    @field_validator("label")
    @classmethod
    def normalize_label(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        if len(normalized) < 2:
            raise ValueError("Category label must contain at least two characters")
        return normalized

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class AdminCategoryResponse(BaseModel):
    id: UUID
    code: str
    label: str
    description: str | None
    parent_id: UUID | None
    is_active: bool
