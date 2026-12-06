"""Request and response schemas for agreement, completion, and recorded impact."""

from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.database.enums import ExchangeStatus, ImpactVerificationStatus, QuantityUnit


class ExchangeAgreementRequest(BaseModel):
    """Agreed commercial quantity and optional price for an enquiry."""

    model_config = ConfigDict(extra="forbid")

    confirmed_quantity: Decimal = Field(gt=0)
    quantity_unit: QuantityUnit
    agreed_price: Decimal | None = Field(default=None, ge=0)
    currency: str = Field(pattern=r"^[A-Z]{3}$")

    @field_validator("confirmed_quantity", "agreed_price")
    @classmethod
    def require_finite_decimal(cls, value: Decimal | None) -> Decimal | None:
        if value is not None and not value.is_finite():
            raise ValueError("Value must be finite")
        return value


class ExchangeCompletionRequest(BaseModel):
    """Completion attestation for the quantity agreed by both participants."""

    model_config = ConfigDict(extra="forbid")

    confirmed_quantity: Decimal = Field(gt=0)
    quantity_unit: QuantityUnit
    completion_date: date
    completion_evidence_path: str | None = Field(default=None, min_length=1)
    baseline_disposal_route: str | None = Field(default=None, min_length=1)

    @field_validator("confirmed_quantity")
    @classmethod
    def require_finite_quantity(cls, value: Decimal) -> Decimal:
        if not value.is_finite():
            raise ValueError("Quantity must be finite")
        return value

    @field_validator("completion_evidence_path", "baseline_disposal_route")
    @classmethod
    def strip_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        if not normalized:
            raise ValueError("Value cannot be blank")
        return normalized


class ExchangeResponse(BaseModel):
    """Public exchange fields without exposing a private storage path."""

    exchange_id: UUID
    enquiry_id: UUID
    confirmed_quantity: Decimal
    quantity_unit: QuantityUnit
    agreed_price: Decimal | None
    currency: str
    status: ExchangeStatus
    completion_date: date | None
    evidence_attached: bool
    created_at: datetime
    updated_at: datetime


class ImpactRecordResponse(BaseModel):
    """Persisted exchange quantity and its explicit verification state."""

    impact_record_id: UUID
    material_quantity: Decimal
    quantity_unit: QuantityUnit
    baseline_disposal_route: str | None
    evidence_attached: bool
    verification_status: ImpactVerificationStatus
    created_at: datetime


class ExchangeCompletionResponse(BaseModel):
    """Exchange and linked impact record returned after completion."""

    exchange: ExchangeResponse
    impact_record: ImpactRecordResponse
