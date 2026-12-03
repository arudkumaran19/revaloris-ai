
"""Pydantic schemas for Buyer Requirement API operations."""

from decimal import Decimal
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.database.enums import (
    AvailabilityFrequency,
    QuantityUnit,
    RequirementStatus,
)


class RequirementCreateRequest(BaseModel):
    """Request body for creating a buyer requirement."""

    model_config = ConfigDict(extra="forbid")

    category_code: str = Field(min_length=2, max_length=100)
    intended_application: str = Field(min_length=2, max_length=2000)
    required_quantity: Decimal = Field(gt=0)
    quantity_unit: QuantityUnit
    availability_frequency: AvailabilityFrequency | None = None
    specifications: dict[str, Any]
    conventional_unit_cost: Decimal | None = Field(default=None, ge=0)
    budget_per_unit: Decimal | None = Field(default=None, ge=0)
    currency: str = Field(default="LKR", pattern=r"^[A-Z]{3}$")
    preferred_location: str | None = Field(default=None, max_length=500)
    preferred_district: str | None = Field(default=None, max_length=100)
    status: RequirementStatus = RequirementStatus.DRAFT


class RequirementCreateResponse(BaseModel):
    """Response after creating a buyer requirement."""

    requirement_id: UUID
    status: RequirementStatus


class RequirementResponse(BaseModel):
    """Buyer requirement details."""

    requirement_id: UUID
    category_code: str
    intended_application: str
    required_quantity: Decimal
    quantity_unit: QuantityUnit
    availability_frequency: AvailabilityFrequency | None
    specifications: dict[str, Any]
    conventional_unit_cost: Decimal | None
    budget_per_unit: Decimal | None
    currency: str
    preferred_location: str | None
    preferred_district: str | None
    status: RequirementStatus


class RequirementListResponse(BaseModel):
    """List of requirements belonging to the authenticated buyer."""

    items: list[RequirementResponse]
