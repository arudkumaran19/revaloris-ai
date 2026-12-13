"""Pydantic schemas for AI agents, tools, and extraction/discovery contracts."""

from __future__ import annotations

from datetime import date
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, PlainSerializer, field_validator, model_validator

from app.database.enums import (
    ApplicationValidationStatus,
    AttributeUnit,
    AvailabilityFrequency,
    MatchEligibilityStatus,
    PlatformRole,
    QuantityUnit,
)

AllowedCategoryCode = Literal[
    "AGRICULTURAL_BYPRODUCT",
    "FOOD_PROCESSING_BYPRODUCT",
    "WOOD_PROCESSING_RESIDUE",
    "TEXTILE_MANUFACTURING_RESIDUE",
    "PAPER_MANUFACTURING_RESIDUE",
    "NON_HAZARDOUS_INDUSTRIAL_RESIDUE",
]


def _serialize_decimal_as_float(value: Decimal) -> float:
    """Serialize validated Decimal quantities cleanly as JSON numbers."""
    return float(value)


NumericJSON = Annotated[
    Decimal,
    PlainSerializer(_serialize_decimal_as_float, return_type=float, when_used="json"),
]


class ActorContext(BaseModel):
    """Authenticated actor context injected by FastAPI, never by an LLM."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    user_id: UUID
    platform_role: PlatformRole | None = None
    supplier_business_ids: frozenset[UUID] = frozenset()
    buyer_business_ids: frozenset[UUID] = frozenset()
    lab_business_ids: frozenset[UUID] = frozenset()


class MaterialExtractionRequest(BaseModel):
    """Input payload for POST /api/v1/materials/ai/extract."""

    model_config = ConfigDict(extra="forbid")

    description: str = Field(min_length=5, max_length=5000)
    context: str | None = Field(default=None, max_length=1000)

    @field_validator("description")
    @classmethod
    def require_non_blank_description(cls, value: str) -> str:
        stripped = value.strip()
        if len(stripped) < 5:
            raise ValueError("description must contain at least 5 non-whitespace characters")
        return stripped

    @field_validator("context")
    @classmethod
    def normalize_optional_context(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None


class MaterialExtractionAttribute(BaseModel):
    """Extracted attribute draft item matching contracts/ai-extraction.schema.json."""

    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=150)
    numeric_value: NumericJSON | None = None
    text_value: str | None = Field(default=None, max_length=1000)
    unit: AttributeUnit | None = None
    source_type: Literal["AI_EXTRACTED"] = "AI_EXTRACTED"

    @model_validator(mode="after")
    def validate_single_value_kind(self) -> MaterialExtractionAttribute:
        if self.numeric_value is None and self.text_value is None:
            raise ValueError("Extracted attribute must include numeric_value or text_value")
        if self.numeric_value is not None and self.text_value is not None:
            raise ValueError("Extracted attribute cannot include both numeric_value and text_value")
        if self.numeric_value is not None and not self.numeric_value.is_finite():
            raise ValueError("numeric_value must be finite")
        return self


class MaterialExtractionDraft(BaseModel):
    """Canonical AI extraction draft matching contracts/ai-extraction.schema.json."""

    model_config = ConfigDict(extra="forbid")

    material_name: str = Field(min_length=1, max_length=255)
    category_code: AllowedCategoryCode | None = None
    source_process: str | None = Field(default=None, max_length=255)
    quantity: NumericJSON | None = Field(default=None, gt=0)
    unit: QuantityUnit | None = None
    availability_frequency: AvailabilityFrequency | None = None
    attributes: list[MaterialExtractionAttribute] = Field(default_factory=list)
    missing_fields: list[str] = Field(default_factory=list)
    provenance: Literal["AI_EXTRACTED"] = "AI_EXTRACTED"
    requires_user_confirmation: Literal[True] = True

    @field_validator("quantity")
    @classmethod
    def require_finite_quantity(cls, value: Decimal | None) -> Decimal | None:
        if value is not None and not value.is_finite():
            raise ValueError("quantity must be finite")
        return value


class LLMExtractionRawAttribute(BaseModel):
    """Raw structured attribute schema returned by Gemini before domain validation."""

    model_config = ConfigDict(extra="forbid")

    name: str
    numeric_value: float | None = None
    text_value: str | None = None
    unit: str | None = None


class LLMExtractionRawOutput(BaseModel):
    """Raw structured extraction schema returned by Gemini before domain validation."""

    model_config = ConfigDict(extra="forbid")

    material_name: str
    category_code: str | None = None
    source_process: str | None = None
    quantity: float | None = None
    unit: str | None = None
    availability_frequency: str | None = None
    attributes: list[LLMExtractionRawAttribute] = Field(default_factory=list)
    missing_fields: list[str] = Field(default_factory=list)


class KnowledgeSourceRecord(BaseModel):
    """Curated literature or institutional reference in knowledge/sources.json."""

    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    publisher: str = Field(min_length=1)
    publication_date: date | None = None
    citation_or_url: str = Field(min_length=1)


class ApplicationProfileRecord(BaseModel):
    """Curated application profile matching contracts/ai-application.schema.json."""

    model_config = ConfigDict(extra="forbid")

    id: str = Field(pattern=r"^APP-[A-Z0-9-]+$")
    category_code: AllowedCategoryCode
    material: str = Field(min_length=1)
    application: str = Field(min_length=1)
    required_properties: list[str] = Field(min_length=1)
    processing_requirements: list[str]
    limitations: list[str]
    source_date: date | None = None
    validation_status: ApplicationValidationStatus
    source_ids: list[str] = Field(default_factory=list)


class ApplicationDiscoveryResponse(BaseModel):
    """Grounded application discovery output returned by AI/API."""

    model_config = ConfigDict(extra="forbid")

    applications: list[ApplicationProfileRecord]
    grounded_count: int = Field(ge=0)
    notice: str | None = None


class LLMApplicationSummaryRaw(BaseModel):
    """Raw structured application summary returned by Gemini from curated records."""

    model_config = ConfigDict(extra="forbid")

    summary: str = Field(min_length=1, max_length=2500)
    cited_source_ids: list[str] = Field(default_factory=list)


class GroundedApplicationExplanation(BaseModel):
    """Validated grounded application discovery response with cited source IDs."""

    model_config = ConfigDict(extra="forbid")

    discovery: ApplicationDiscoveryResponse
    summary: str = Field(min_length=1, max_length=2500)
    cited_source_ids: list[str] = Field(default_factory=list)


class ApplicationExplainRequest(BaseModel):
    """Filter inputs for generating a source-grounded AI application summary."""

    model_config = ConfigDict(extra="forbid")

    category_code: str | None = Field(default=None, max_length=100)
    material: str | None = Field(default=None, max_length=200)
    material_attributes: list[str] | None = Field(default=None, max_length=20)


class LLMMatchExplanationRaw(BaseModel):
    """Raw structured explanation returned by Gemini for an existing match."""

    model_config = ConfigDict(extra="forbid")

    explanation: str = Field(min_length=1, max_length=2000)


class MatchExplanationResponse(BaseModel):
    """Read-only explanation attached to a deterministic stored match."""

    model_config = ConfigDict(extra="forbid")

    match_id: UUID
    eligibility: MatchEligibilityStatus
    score: NumericJSON = Field(ge=0, le=100)
    explanation: str = Field(min_length=1, max_length=2000)
    missing_information: list[str]


class ToolCategoryItem(BaseModel):
    """Minimized material category DTO exposed to AI agents."""

    model_config = ConfigDict(extra="forbid")

    code: str
    label: str


class PassportSummaryForAI(BaseModel):
    """Minimized, non-confidential material passport summary for AI tools."""

    model_config = ConfigDict(extra="forbid")

    passport_id: UUID
    category_code: str
    material_name: str
    source_process: str
    available_quantity: NumericJSON
    quantity_unit: str
    availability_frequency: str
    district: str
    listing_status: str
    verification_status: str
    attributes: list[dict[str, str | float | None]] = Field(default_factory=list)


class RequirementSummaryForAI(BaseModel):
    """Minimized buyer requirement summary for AI tools (no private contacts)."""

    model_config = ConfigDict(extra="forbid")

    requirement_id: UUID
    category_code: str
    intended_application: str
    required_quantity: NumericJSON
    quantity_unit: str
    availability_frequency: str | None = None
    preferred_district: str | None = None
    status: str
