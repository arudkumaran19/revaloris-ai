"""Pydantic schemas for enquiry creation and retrieval."""

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.database.enums import EnquiryStatus, QuantityUnit


class EnquiryCreateRequest(BaseModel):
    """Request body for creating an enquiry from an existing match."""

    model_config = ConfigDict(extra="forbid")

    match_id: UUID
    requested_quantity: Decimal = Field(gt=0)
    quantity_unit: QuantityUnit
    proposed_price: Decimal | None = Field(default=None, ge=0)
    currency: str = Field(pattern=r"^[A-Z]{3}$")

    @field_validator("requested_quantity", "proposed_price")
    @classmethod
    def require_finite_decimal(cls, value: Decimal | None) -> Decimal | None:
        if value is not None and not value.is_finite():
            raise ValueError("Value must be finite")
        return value


class EnquiryStatusUpdateRequest(BaseModel):
    """Request a documented enquiry transition and optional commercial updates."""

    model_config = ConfigDict(extra="forbid")

    status: EnquiryStatus
    requested_quantity: Decimal | None = Field(default=None, gt=0)
    proposed_price: Decimal | None = Field(default=None, ge=0)

    @field_validator("requested_quantity", "proposed_price")
    @classmethod
    def require_finite_update_values(
        cls,
        value: Decimal | None,
    ) -> Decimal | None:
        if value is not None and not value.is_finite():
            raise ValueError("Value must be finite")
        return value

    @model_validator(mode="after")
    def reject_null_requested_quantity(self) -> "EnquiryStatusUpdateRequest":
        if "requested_quantity" in self.model_fields_set and self.requested_quantity is None:
            raise ValueError("Requested quantity cannot be null")
        return self


class EnquiryCreateResponse(BaseModel):
    """Response after an enquiry has been created."""

    enquiry_id: UUID
    status: EnquiryStatus


class EnquiryResponse(BaseModel):
    """An enquiry visible to one of its participating businesses."""

    enquiry_id: UUID
    match_id: UUID
    buyer_business_id: UUID
    supplier_business_id: UUID
    requested_quantity: Decimal
    quantity_unit: QuantityUnit
    proposed_price: Decimal | None
    currency: str
    status: EnquiryStatus
    created_at: datetime
    updated_at: datetime


class EnquiryListResponse(BaseModel):
    """Enquiries scoped to the caller's active buyer or supplier memberships."""

    items: list[EnquiryResponse]
