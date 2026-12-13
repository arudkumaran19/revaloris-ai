"""Pydantic contracts for administrative decisions and user reports."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.database.enums import (
    BusinessType,
    BusinessVerificationStatus,
    LabVerificationStatus,
    ListingStatus,
    ReportResourceType,
    ReportStatus,
    VerificationRequestStatus,
)


class BusinessVerificationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    decision: BusinessVerificationStatus
    reason: str = Field(min_length=1, max_length=2000)

    @field_validator("decision")
    @classmethod
    def reject_pending_decision(
        cls,
        value: BusinessVerificationStatus,
    ) -> BusinessVerificationStatus:
        if value == BusinessVerificationStatus.PENDING_VERIFICATION:
            raise ValueError("An admin decision cannot set PENDING_VERIFICATION")
        return value

    @field_validator("reason")
    @classmethod
    def require_nonblank_reason(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Reason cannot be blank")
        return normalized


class BusinessVerificationResponse(BaseModel):
    business_id: UUID
    verification_status: BusinessVerificationStatus


class ReportCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    resource_type: ReportResourceType
    resource_id: UUID
    reason: str = Field(min_length=1, max_length=2000)
    details: str | None = Field(default=None, max_length=5000)

    @field_validator("reason")
    @classmethod
    def require_nonblank_reason(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Reason cannot be blank")
        return normalized

    @field_validator("details")
    @classmethod
    def normalize_optional_details(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class ReportCreateResponse(BaseModel):
    report_id: UUID
    status: ReportStatus


class ReportStatusUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: ReportStatus
    resolution_note: str = Field(min_length=1, max_length=2000)

    @field_validator("status")
    @classmethod
    def reject_open_as_admin_decision(cls, value: ReportStatus) -> ReportStatus:
        if value == ReportStatus.OPEN:
            raise ValueError("An admin decision cannot reopen a report")
        return value

    @field_validator("resolution_note")
    @classmethod
    def require_nonblank_resolution_note(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Resolution note cannot be blank")
        return normalized


class AdminReportResponse(BaseModel):
    report_id: UUID
    reporter_id: UUID
    resource_type: ReportResourceType
    resource_id: UUID
    reason: str
    details: str | None
    status: ReportStatus
    reviewed_by: UUID | None
    resolution_note: str | None
    created_at: datetime
    reviewed_at: datetime | None


class AdminReportListResponse(BaseModel):
    items: list[AdminReportResponse]
    total: int


class MaterialSuspensionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    reason: str = Field(min_length=1, max_length=2000)

    @field_validator("reason")
    @classmethod
    def require_nonblank_reason(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Reason cannot be blank")
        return normalized


class MaterialSuspensionResponse(BaseModel):
    passport_id: UUID
    listing_status: ListingStatus


class AuditLogResponse(BaseModel):
    audit_log_id: UUID
    actor_id: UUID | None
    organisation_id: UUID | None
    action: str
    resource_type: str
    resource_id: UUID | None
    timestamp: datetime
    metadata: dict[str, Any]


class AuditLogListResponse(BaseModel):
    items: list[AuditLogResponse]
    total: int


class AdminBusinessQueueItem(BaseModel):
    business_id: UUID
    legal_name: str
    business_type: BusinessType
    registration_number: str
    district: str
    verification_status: BusinessVerificationStatus
    created_at: datetime


class AdminBusinessListResponse(BaseModel):
    items: list[AdminBusinessQueueItem]
    total: int


class AdminLabQueueItem(BaseModel):
    lab_id: UUID
    business_id: UUID
    legal_name: str
    accreditation_reference: str | None
    verification_status: LabVerificationStatus
    created_at: datetime


class AdminLabListResponse(BaseModel):
    items: list[AdminLabQueueItem]
    total: int


class AdminVerificationRequestItem(BaseModel):
    verification_request_id: UUID
    passport_id: UUID
    material_name: str
    lab_id: UUID | None
    requested_tests: list[str]
    status: VerificationRequestStatus
    created_at: datetime


class AdminVerificationRequestListResponse(BaseModel):
    items: list[AdminVerificationRequestItem]
    total: int
