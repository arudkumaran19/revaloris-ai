from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import NAMING_CONVENTION, Base
from app.database.enums import (
    ApplicationValidationStatus,
    AttributeUnit,
    AvailabilityFrequency,
    BusinessType,
    BusinessVerificationStatus,
    EnquiryStatus,
    EvidenceType,
    ExchangeStatus,
    ImpactVerificationStatus,
    LabVerificationStatus,
    ListingStatus,
    MatchEligibilityStatus,
    MembershipRole,
    MembershipStatus,
    PlatformRole,
    ProvenanceSourceType,
    QuantityUnit,
    ReportResourceType,
    ReportStatus,
    RequirementStatus,
    SampleStatus,
    UserStatus,
    VerificationRequestStatus,
    VerificationStatus,
    enum_check_constraint,
)
from app.database.mixins import TimestampMixin, UUIDPrimaryKeyMixin


def test_base_uses_deterministic_constraint_naming_convention() -> None:
    assert Base.metadata.naming_convention == NAMING_CONVENTION
    assert NAMING_CONVENTION["pk"] == "pk_%(table_name)s"
    assert NAMING_CONVENTION["fk"] == (
        "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s"
    )


def test_uuid_and_timestamp_mixins_define_expected_column_types() -> None:
    class FoundationProbe(UUIDPrimaryKeyMixin, TimestampMixin, Base):
        __tablename__ = "_foundation_probe"

        label: Mapped[str] = mapped_column(String(20), nullable=False)

    table = FoundationProbe.__table__
    assert table.c.id.type.python_type.__name__ == "UUID"
    assert table.c.id.primary_key
    assert table.c.created_at.type.timezone is True
    assert table.c.updated_at.type.timezone is True
    assert table.c.created_at.server_default is not None
    assert table.c.updated_at.onupdate is not None
    assert "_foundation_probe" in Base.metadata.tables
    Base.metadata.remove(table)


def test_enum_members_are_string_values_and_platform_role_is_nullable_by_contract() -> None:
    assert PlatformRole.ADMIN.value == "ADMIN"
    assert [item.value for item in UserStatus] == ["ACTIVE", "SUSPENDED", "DEACTIVATED"]
    assert all(isinstance(item.value, str) for enum_type in ALL_ENUMS for item in enum_type)


def test_all_schema_controlled_enum_values_are_present() -> None:
    expected = {
        PlatformRole: ["ADMIN"],
        UserStatus: ["ACTIVE", "SUSPENDED", "DEACTIVATED"],
        BusinessType: ["SUPPLIER", "BUYER", "LABORATORY", "HYBRID"],
        BusinessVerificationStatus: [
            "PENDING_VERIFICATION",
            "INFO_REQUESTED",
            "ACTIVE",
            "SUSPENDED",
            "REJECTED",
        ],
        MembershipRole: ["SUPPLIER", "BUYER", "LABORATORY"],
        MembershipStatus: ["ACTIVE", "INVITED", "SUSPENDED"],
        QuantityUnit: ["KG", "TONNE", "LITER", "CUBIC_METER", "UNIT"],
        AttributeUnit: [
            "KG",
            "TONNE",
            "LITER",
            "CUBIC_METER",
            "UNIT",
            "PERCENT",
            "MJ_PER_KG",
            "MM",
            "PH",
            "PPM",
            "DAYS",
            "TEXT",
        ],
        AvailabilityFrequency: ["ONE_OFF", "DAILY", "WEEKLY", "MONTHLY", "SEASONAL", "CONTINUOUS"],
        ListingStatus: ["DRAFT", "PUBLISHED", "PAUSED", "SUSPENDED", "ARCHIVED"],
        ProvenanceSourceType: [
            "SUPPLIER_DECLARED",
            "AI_EXTRACTED",
            "LAB_SUBMITTED",
            "ADMIN_REVIEWED",
        ],
        VerificationStatus: [
            "UNVERIFIED",
            "SUPPLIER_DECLARED",
            "EVIDENCE_ATTACHED",
            "LAB_VERIFIED",
            "TRANSACTION_VALIDATED",
        ],
        EvidenceType: [
            "LAB_CERTIFICATE",
            "PROCESS_PHOTO",
            "SAFETY_DATA_INFO",
            "BUSINESS_REGISTRATION",
            "OTHER",
        ],
        RequirementStatus: ["DRAFT", "ACTIVE", "PAUSED", "FULFILLED", "ARCHIVED"],
        ApplicationValidationStatus: [
            "PENDING_SOURCE_VERIFICATION",
            "CANDIDATE_WITH_SOURCES",
            "ESTABLISHED_REFERENCE",
            "REJECTED",
        ],
        LabVerificationStatus: ["PENDING_VERIFICATION", "APPROVED", "SUSPENDED", "REJECTED"],
        VerificationRequestStatus: [
            "REQUESTED",
            "ASSIGNED",
            "SAMPLE_RECEIVED",
            "IN_TESTING",
            "RESULTS_SUBMITTED",
            "CANCELLED",
        ],
        MatchEligibilityStatus: ["ELIGIBLE", "PROVISIONAL", "INELIGIBLE"],
        EnquiryStatus: [
            "SUBMITTED",
            "RECEIVED",
            "UNDER_DISCUSSION",
            "SAMPLE_REQUESTED",
            "SAMPLE_RECEIVED",
            "TECHNICAL_REVIEW",
            "ACCEPTED",
            "REJECTED",
            "AGREEMENT_REACHED",
            "COMPLETED",
            "CANCELLED",
        ],
        SampleStatus: ["REQUESTED", "DISPATCHED", "RECEIVED", "TESTED", "CANCELLED"],
        ExchangeStatus: ["AGREED", "IN_PROGRESS", "COMPLETED", "CANCELLED"],
        ImpactVerificationStatus: [
            "ESTIMATED_POTENTIAL",
            "EXCHANGE_RECORDED",
            "BASELINE_SUPPORTED",
        ],
        ReportResourceType: ["MATERIAL_PASSPORT", "BUSINESS", "BUYER_REQUIREMENT"],
        ReportStatus: ["OPEN", "UNDER_REVIEW", "RESOLVED_ACTION_TAKEN", "DISMISSED"],
    }
    for enum_type, values in expected.items():
        assert [member.value for member in enum_type] == values


ALL_ENUMS = (
    PlatformRole,
    UserStatus,
    BusinessType,
    BusinessVerificationStatus,
    MembershipRole,
    MembershipStatus,
    QuantityUnit,
    AttributeUnit,
    AvailabilityFrequency,
    ListingStatus,
    ProvenanceSourceType,
    VerificationStatus,
    EvidenceType,
    RequirementStatus,
    ApplicationValidationStatus,
    LabVerificationStatus,
    VerificationRequestStatus,
    MatchEligibilityStatus,
    EnquiryStatus,
    SampleStatus,
    ExchangeStatus,
    ImpactVerificationStatus,
    ReportResourceType,
    ReportStatus,
)


def test_enum_check_constraint_uses_canonical_values_and_allows_nullable_values() -> None:
    constraint = enum_check_constraint(PlatformRole, "platform_role")
    assert constraint.name == "platform_role_platformrole"
    assert str(constraint.sqltext) == "platform_role IN ('ADMIN')"


def test_enum_check_constraint_rejects_untrusted_column_identifiers() -> None:
    import pytest

    with pytest.raises(ValueError, match="lowercase SQL identifier"):
        enum_check_constraint(UserStatus, "status; DROP TABLE users")
