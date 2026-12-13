"""Pydantic contracts for laboratory profiles and verification workflows."""

from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.database.enums import AttributeUnit, LabVerificationStatus, VerificationRequestStatus


class LabScopeEntry(BaseModel):
    """A laboratory's supported attribute, methods, and material categories."""

    model_config = ConfigDict(extra="forbid")

    attribute_name: str = Field(min_length=1, max_length=150)
    methods: list[str] = Field(min_length=1)
    category_codes: list[str] = Field(min_length=1)

    @field_validator("attribute_name")
    @classmethod
    def normalize_attribute_name(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Attribute name cannot be blank")
        return normalized

    @field_validator("methods", "category_codes")
    @classmethod
    def normalize_scope_values(cls, values: list[str]) -> list[str]:
        normalized = [value.strip() for value in values]
        if any(not value for value in normalized):
            raise ValueError("Scope values cannot be blank")
        if len({value.casefold() for value in normalized}) != len(normalized):
            raise ValueError("Scope values must be unique")
        return normalized


class LabProfileCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    business_id: UUID | None = None
    accreditation_reference: str | None = Field(default=None, max_length=255)
    approved_scope: list[LabScopeEntry] = Field(min_length=1)

    @model_validator(mode="after")
    def validate_unique_scope_entries(self) -> "LabProfileCreateRequest":
        scope_keys = {
            (entry.attribute_name.casefold(), category.casefold())
            for entry in self.approved_scope
            for category in entry.category_codes
        }
        total_scope_keys = sum(len(entry.category_codes) for entry in self.approved_scope)
        if len(scope_keys) != total_scope_keys:
            raise ValueError("Each attribute/category scope combination must be unique")
        if self.accreditation_reference is not None:
            self.accreditation_reference = self.accreditation_reference.strip() or None
        return self


class LabProfileResponse(BaseModel):
    lab_id: UUID
    verification_status: LabVerificationStatus


class LabProfileVerificationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    verification_status: LabVerificationStatus
    reason: str = Field(min_length=1, max_length=2000)

    @field_validator("verification_status")
    @classmethod
    def require_admin_decision(
        cls,
        value: LabVerificationStatus,
    ) -> LabVerificationStatus:
        if value == LabVerificationStatus.PENDING_VERIFICATION:
            raise ValueError("An admin decision cannot set PENDING_VERIFICATION")
        return value

    @field_validator("reason")
    @classmethod
    def require_nonblank_reason(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Reason cannot be blank")
        return normalized


class LabAssignmentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    lab_id: UUID


class VerificationRequestCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    passport_id: UUID
    lab_id: UUID | None = None
    enquiry_id: UUID | None = None
    requested_tests: list[str] = Field(min_length=1, max_length=100)

    @field_validator("requested_tests")
    @classmethod
    def normalize_requested_tests(cls, values: list[str]) -> list[str]:
        normalized = [value.strip() for value in values]
        if any(not value for value in normalized):
            raise ValueError("Requested tests cannot contain blank attributes")
        if len({value.casefold() for value in normalized}) != len(normalized):
            raise ValueError("Requested tests must be unique")
        return normalized


class VerificationRequestResponse(BaseModel):
    verification_request_id: UUID
    passport_id: UUID
    lab_id: UUID | None
    enquiry_id: UUID | None
    requested_tests: list[str]
    status: VerificationRequestStatus
    assigned_at: datetime | None
    sample_received_at: datetime | None
    created_at: datetime
    updated_at: datetime


class VerificationRequestListResponse(BaseModel):
    items: list[VerificationRequestResponse]


class SampleReceivedRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    received_at: datetime | None = None

    @field_validator("received_at")
    @classmethod
    def require_timezone_aware(
        cls,
        value: datetime | None,
    ) -> datetime | None:
        if value is not None and value.utcoffset() is None:
            raise ValueError("received_at must include a timezone")
        return value


class LabTestResultInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    attribute_name: str = Field(min_length=1, max_length=150)
    result_value: Decimal | None = None
    result_text: str | None = Field(default=None, max_length=5000)
    unit: AttributeUnit | None = None
    method: str = Field(min_length=1, max_length=255)
    test_date: date

    @field_validator("attribute_name", "method")
    @classmethod
    def normalize_required_text(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Value cannot be blank")
        return normalized

    @field_validator("result_value")
    @classmethod
    def require_finite_result(cls, value: Decimal | None) -> Decimal | None:
        if value is not None and not value.is_finite():
            raise ValueError("Result value must be finite")
        return value

    @field_validator("result_text")
    @classmethod
    def normalize_result_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        if not normalized:
            raise ValueError("Text result cannot be blank")
        return normalized

    @model_validator(mode="after")
    def validate_result_representation(self) -> "LabTestResultInput":
        if (self.result_value is None) == (self.result_text is None):
            raise ValueError("Provide exactly one of result_value or result_text")
        if self.result_value is not None and (self.unit is None or self.unit == AttributeUnit.TEXT):
            raise ValueError("Numeric results require a measurable unit")
        if self.result_text is not None and self.unit not in {None, AttributeUnit.TEXT}:
            raise ValueError("Text results may only use the TEXT unit")
        return self


class LabResultsSubmissionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    results: list[LabTestResultInput] = Field(min_length=1, max_length=100)
    report_path: str | None = Field(default=None, min_length=1)

    @field_validator("report_path")
    @classmethod
    def normalize_report_path(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        if not normalized:
            raise ValueError("report_path cannot be blank")
        return normalized

    @model_validator(mode="after")
    def reject_duplicate_attributes(self) -> "LabResultsSubmissionRequest":
        attribute_names = [result.attribute_name.casefold() for result in self.results]
        if len(set(attribute_names)) != len(attribute_names):
            raise ValueError("A result submission cannot repeat an attribute")
        return self


class LabTestResultResponse(BaseModel):
    result_id: UUID
    attribute_name: str
    result_value: Decimal | None
    result_text: str | None
    unit: AttributeUnit | None
    method: str
    test_date: date
    submitted_by: UUID
    created_at: datetime
    report_attached: bool


class LabResultsSubmissionResponse(BaseModel):
    verification_request_id: UUID
    status: VerificationRequestStatus
    results: list[LabTestResultResponse]


class LabRecommendationItem(BaseModel):
    lab_id: UUID
    business_id: UUID
    legal_name: str
    accreditation_reference: str | None
    matched_attributes: list[str]
    methods_by_attribute: dict[str, list[str]]
    uncovered_attributes: list[str]


class LabRecommendationResponse(BaseModel):
    category_code: str
    recommendations: list[LabRecommendationItem]
