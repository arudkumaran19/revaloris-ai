"""Canonical controlled vocabulary for REVALORIS database TEXT columns.

When ORM models are added, declare these columns with SQLAlchemy Text and add
enum_check_constraint() to the model table constraints. Do not use SQLAlchemy
Enum for persisted columns: the schema contract requires PostgreSQL TEXT.
"""

from enum import StrEnum


class PlatformRole(StrEnum):
    ADMIN = "ADMIN"


class UserStatus(StrEnum):
    ACTIVE = "ACTIVE"
    SUSPENDED = "SUSPENDED"
    DEACTIVATED = "DEACTIVATED"


class BusinessType(StrEnum):
    SUPPLIER = "SUPPLIER"
    BUYER = "BUYER"
    LABORATORY = "LABORATORY"
    HYBRID = "HYBRID"


class BusinessVerificationStatus(StrEnum):
    PENDING_VERIFICATION = "PENDING_VERIFICATION"
    INFO_REQUESTED = "INFO_REQUESTED"
    ACTIVE = "ACTIVE"
    SUSPENDED = "SUSPENDED"
    REJECTED = "REJECTED"


class MembershipRole(StrEnum):
    SUPPLIER = "SUPPLIER"
    BUYER = "BUYER"
    LABORATORY = "LABORATORY"


class MembershipStatus(StrEnum):
    ACTIVE = "ACTIVE"
    INVITED = "INVITED"
    SUSPENDED = "SUSPENDED"


class QuantityUnit(StrEnum):
    KG = "KG"
    TONNE = "TONNE"
    LITER = "LITER"
    CUBIC_METER = "CUBIC_METER"
    UNIT = "UNIT"


class AttributeUnit(StrEnum):
    KG = "KG"
    TONNE = "TONNE"
    LITER = "LITER"
    CUBIC_METER = "CUBIC_METER"
    UNIT = "UNIT"
    PERCENT = "PERCENT"
    MJ_PER_KG = "MJ_PER_KG"
    MM = "MM"
    PH = "PH"
    PPM = "PPM"
    DAYS = "DAYS"
    TEXT = "TEXT"


class AvailabilityFrequency(StrEnum):
    ONE_OFF = "ONE_OFF"
    DAILY = "DAILY"
    WEEKLY = "WEEKLY"
    MONTHLY = "MONTHLY"
    SEASONAL = "SEASONAL"
    CONTINUOUS = "CONTINUOUS"


class ListingStatus(StrEnum):
    DRAFT = "DRAFT"
    PUBLISHED = "PUBLISHED"
    PAUSED = "PAUSED"
    SUSPENDED = "SUSPENDED"
    ARCHIVED = "ARCHIVED"


class ProvenanceSourceType(StrEnum):
    SUPPLIER_DECLARED = "SUPPLIER_DECLARED"
    AI_EXTRACTED = "AI_EXTRACTED"
    LAB_SUBMITTED = "LAB_SUBMITTED"
    ADMIN_REVIEWED = "ADMIN_REVIEWED"


class VerificationStatus(StrEnum):
    UNVERIFIED = "UNVERIFIED"
    SUPPLIER_DECLARED = "SUPPLIER_DECLARED"
    EVIDENCE_ATTACHED = "EVIDENCE_ATTACHED"
    LAB_VERIFIED = "LAB_VERIFIED"
    TRANSACTION_VALIDATED = "TRANSACTION_VALIDATED"


class EvidenceType(StrEnum):
    LAB_CERTIFICATE = "LAB_CERTIFICATE"
    PROCESS_PHOTO = "PROCESS_PHOTO"
    SAFETY_DATA_INFO = "SAFETY_DATA_INFO"
    BUSINESS_REGISTRATION = "BUSINESS_REGISTRATION"
    OTHER = "OTHER"


class RequirementStatus(StrEnum):
    DRAFT = "DRAFT"
    ACTIVE = "ACTIVE"
    PAUSED = "PAUSED"
    FULFILLED = "FULFILLED"
    ARCHIVED = "ARCHIVED"


class ApplicationValidationStatus(StrEnum):
    PENDING_SOURCE_VERIFICATION = "PENDING_SOURCE_VERIFICATION"
    CANDIDATE_WITH_SOURCES = "CANDIDATE_WITH_SOURCES"
    ESTABLISHED_REFERENCE = "ESTABLISHED_REFERENCE"
    REJECTED = "REJECTED"


class LabVerificationStatus(StrEnum):
    PENDING_VERIFICATION = "PENDING_VERIFICATION"
    APPROVED = "APPROVED"
    SUSPENDED = "SUSPENDED"
    REJECTED = "REJECTED"


class VerificationRequestStatus(StrEnum):
    REQUESTED = "REQUESTED"
    ASSIGNED = "ASSIGNED"
    SAMPLE_RECEIVED = "SAMPLE_RECEIVED"
    IN_TESTING = "IN_TESTING"
    RESULTS_SUBMITTED = "RESULTS_SUBMITTED"
    CANCELLED = "CANCELLED"


class MatchEligibilityStatus(StrEnum):
    ELIGIBLE = "ELIGIBLE"
    PROVISIONAL = "PROVISIONAL"
    INELIGIBLE = "INELIGIBLE"


class EnquiryStatus(StrEnum):
    SUBMITTED = "SUBMITTED"
    RECEIVED = "RECEIVED"
    UNDER_DISCUSSION = "UNDER_DISCUSSION"
    SAMPLE_REQUESTED = "SAMPLE_REQUESTED"
    SAMPLE_RECEIVED = "SAMPLE_RECEIVED"
    TECHNICAL_REVIEW = "TECHNICAL_REVIEW"
    ACCEPTED = "ACCEPTED"
    REJECTED = "REJECTED"
    AGREEMENT_REACHED = "AGREEMENT_REACHED"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


class SampleStatus(StrEnum):
    REQUESTED = "REQUESTED"
    DISPATCHED = "DISPATCHED"
    RECEIVED = "RECEIVED"
    TESTED = "TESTED"
    CANCELLED = "CANCELLED"


class ExchangeStatus(StrEnum):
    AGREED = "AGREED"
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


class ImpactVerificationStatus(StrEnum):
    ESTIMATED_POTENTIAL = "ESTIMATED_POTENTIAL"
    EXCHANGE_RECORDED = "EXCHANGE_RECORDED"
    BASELINE_SUPPORTED = "BASELINE_SUPPORTED"


class ReportResourceType(StrEnum):
    MATERIAL_PASSPORT = "MATERIAL_PASSPORT"
    BUSINESS = "BUSINESS"
    BUYER_REQUIREMENT = "BUYER_REQUIREMENT"


class ReportStatus(StrEnum):
    OPEN = "OPEN"
    UNDER_REVIEW = "UNDER_REVIEW"
    RESOLVED_ACTION_TAKEN = "RESOLVED_ACTION_TAKEN"
    DISMISSED = "DISMISSED"


def enum_check_constraint(enum_type: type[StrEnum], column_name: str):
    """Build a named CHECK constraint for a TEXT column using a controlled enum.

    SQL identifiers are restricted to conventional unquoted identifiers because
    the column names are defined by the application's schema, never user input.
    SQL CHECK semantics allow NULL, which is required for nullable platform_role.
    """

    import re

    from sqlalchemy import CheckConstraint

    if not re.fullmatch(r"[a-z][a-z0-9_]*", column_name):
        raise ValueError("column_name must be a lowercase SQL identifier")

    allowed_values = ", ".join(f"'{member.value}'" for member in enum_type)
    return CheckConstraint(
        f"{column_name} IN ({allowed_values})",
        name=f"{column_name}_{enum_type.__name__.lower()}",
    )
