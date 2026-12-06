"""Pydantic request and response schemas for sample management."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.database.enums import SampleStatus


class SampleCreateRequest(BaseModel):
    """Request a traceable sample for an enquiry."""

    model_config = ConfigDict(extra="forbid")

    sample_reference: str | None = Field(default=None, min_length=1)

    @field_validator("sample_reference")
    @classmethod
    def normalize_sample_reference(cls, value: str | None) -> str | None:
        if value is None:
            return None
        reference = value.strip()
        if not reference:
            raise ValueError("Sample reference must not be blank")
        return reference


class SampleStatusUpdateRequest(BaseModel):
    """Set a sample's next lifecycle status."""

    model_config = ConfigDict(extra="forbid")

    status: SampleStatus


class SampleCreateResponse(BaseModel):
    """Response after a sample has been requested."""

    sample_id: UUID
    sample_reference: str
    status: SampleStatus


class SampleResponse(BaseModel):
    """A sample status update with traceability timestamps."""

    sample_id: UUID
    enquiry_id: UUID
    sample_reference: str
    status: SampleStatus
    dispatched_at: datetime | None
    received_at: datetime | None
    created_at: datetime
