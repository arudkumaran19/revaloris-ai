"""Laboratory verification requests for material passports."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.database.enums import VerificationRequestStatus, enum_check_constraint
from app.database.mixins import TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.enquiry import Enquiry
    from app.models.lab_profile import LabProfile
    from app.models.lab_test_result import LabTestResult
    from app.models.material_passport import MaterialPassport
    from app.models.user import User


class VerificationRequest(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """A scoped, traceable laboratory request and its workflow state."""

    __tablename__ = "verification_requests"
    __table_args__ = (
        CheckConstraint(
            "jsonb_typeof(requested_tests) = 'array' AND jsonb_array_length(requested_tests) > 0",
            name="requested_tests_nonempty_array",
        ),
        Index("ix_verification_requests_passport_id", "passport_id"),
        Index("ix_verification_requests_lab_id", "lab_id"),
        Index("ix_verification_requests_enquiry_id", "enquiry_id"),
        Index("ix_verification_requests_requested_by", "requested_by"),
        Index("ix_verification_requests_status", "status"),
        enum_check_constraint(VerificationRequestStatus, "status"),
    )

    passport_id: Mapped[UUID] = mapped_column(
        ForeignKey("material_passports.id", ondelete="RESTRICT"),
        nullable=False,
    )
    lab_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("lab_profiles.id", ondelete="SET NULL"),
        nullable=True,
    )
    enquiry_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("enquiries.id", ondelete="SET NULL"),
        nullable=True,
    )
    requested_by: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    requested_tests: Mapped[list[str]] = mapped_column(JSONB, nullable=False)
    status: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default=VerificationRequestStatus.REQUESTED.value,
        server_default=VerificationRequestStatus.REQUESTED.value,
    )
    assigned_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    sample_received_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    passport: Mapped[MaterialPassport] = relationship()
    lab_profile: Mapped[LabProfile | None] = relationship()
    enquiry: Mapped[Enquiry | None] = relationship()
    requester: Mapped[User] = relationship(foreign_keys=[requested_by])
    results: Mapped[list[LabTestResult]] = relationship(back_populates="verification_request")
