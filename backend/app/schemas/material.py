
"""Pydantic schemas for Material Passport API operations."""

from datetime import datetime
from decimal import Decimal
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.database.enums import (
    AttributeUnit,
    AvailabilityFrequency,
    ListingStatus,
    ProvenanceSourceType,
    QuantityUnit,
    VerificationStatus,
)


class MaterialAttributeCreate(BaseModel):
    """Supplier-declared material attribute."""

    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=150)
    numeric_value: Decimal | None = None
    text_value: str | None = Field(default=None, max_length=2000)
    unit: AttributeUnit | None = None
    source_type: Literal[
        ProvenanceSourceType.SUPPLIER_DECLARED
    ] = ProvenanceSourceType.SUPPLIER_DECLARED

    @model_validator(mode="after")
    def validate_attribute_value(self):
        if self.numeric_value is None and self.text_value is None:
            raise ValueError(
                "An attribute must have a numeric_value or text_value"
            )
        if self.numeric_value is not None and self.text_value is not None:
            raise ValueError(
                "An attribute cannot have both numeric_value and text_value"
            )
        return self


class MaterialCreateRequest(BaseModel):
    """Request body for creating a Material Passport draft."""

    model_config = ConfigDict(extra="forbid")


    material_name: str = Field(min_length=2, max_length=255)
    category_code: str = Field(min_length=2, max_length=100)
    source_process: str = Field(min_length=2, max_length=255)
    description: str = Field(min_length=10, max_length=5000)
    quantity: Decimal = Field(gt=0)
    unit: QuantityUnit
    availability_frequency: AvailabilityFrequency
    location: str = Field(min_length=2, max_length=500)
    district: str = Field(min_length=2, max_length=100)
    storage_conditions: str | None = Field(default=None, max_length=2000)
    contamination_notes: str | None = Field(default=None, max_length=2000)
    unit_price: Decimal | None = Field(default=None, ge=0)
    price_currency: str | None = Field(
        default=None, pattern=r"^[A-Z]{3}$"
    )
    attributes: list[MaterialAttributeCreate] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_price_currency(self):
        if self.unit_price is not None and self.price_currency is None:
            raise ValueError(
                "price_currency is required when unit_price is provided"
            )
        if self.unit_price is None and self.price_currency is not None:
            raise ValueError(
                "price_currency cannot be provided without unit_price"
            )
        return self


class MaterialUpdateRequest(BaseModel):
    """Partial update for an owned material listing."""

    model_config = ConfigDict(extra="forbid")

    material_name: str | None = Field(default=None, min_length=2, max_length=255)
    category_code: str | None = Field(default=None, min_length=2, max_length=100)
    source_process: str | None = Field(default=None, min_length=2, max_length=255)
    description: str | None = Field(default=None, min_length=10, max_length=5000)
    quantity: Decimal | None = Field(default=None, gt=0)
    unit: QuantityUnit | None = None
    availability_frequency: AvailabilityFrequency | None = None
    location: str | None = Field(default=None, min_length=2, max_length=500)
    district: str | None = Field(default=None, min_length=2, max_length=100)
    storage_conditions: str | None = Field(default=None, max_length=2000)
    contamination_notes: str | None = Field(default=None, max_length=2000)
    unit_price: Decimal | None = Field(default=None, ge=0)
    price_currency: str | None = Field(default=None, pattern=r"^[A-Z]{3}$")

    @model_validator(mode="before")
    @classmethod
    def reject_null_for_required_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            required_fields = (
                "material_name",
                "category_code",
                "source_process",
                "description",
                "quantity",
                "unit",
                "availability_frequency",
                "location",
                "district",
            )

            for field in required_fields:
                if field in data and data[field] is None:
                    raise ValueError(f"{field} cannot be null")

        return data


class MaterialAttributeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    attribute_id: UUID
    name: str
    numeric_value: Decimal | None
    text_value: str | None
    unit: AttributeUnit | None
    source_type: ProvenanceSourceType
    verification_status: VerificationStatus
    measured_at: datetime | None


class MaterialEvidenceResponse(BaseModel):
    """Safe evidence metadata. Never expose private storage paths."""

    evidence_id: UUID
    evidence_type: str
    mime_type: str
    file_size_bytes: int
    issuer: str | None
    created_at: datetime


class MaterialCreateResponse(BaseModel):
    passport_id: UUID
    listing_status: ListingStatus
    verification_status: VerificationStatus


class MaterialResponse(BaseModel):
    passport_id: UUID
    supplier_business_id: UUID
    category_code: str
    material_name: str
    source_process: str
    description: str
    quantity: Decimal
    unit: QuantityUnit
    availability_frequency: AvailabilityFrequency
    location: str
    district: str
    storage_conditions: str | None
    contamination_notes: str | None
    unit_price: Decimal | None
    price_currency: str | None
    listing_status: ListingStatus
    verification_status: VerificationStatus
    attributes: list[MaterialAttributeResponse] = Field(default_factory=list)
    evidence: list[MaterialEvidenceResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class MaterialListResponse(BaseModel):
    items: list[MaterialResponse]
    total: int
    page: int
    page_size: int
