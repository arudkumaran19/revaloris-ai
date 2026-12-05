"""Traceable samples associated with marketplace enquiries."""

from datetime import datetime
from uuid import UUID

from sqlalchemy import DateTime, ForeignKey, Index, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.database.enums import SampleStatus, enum_check_constraint
from app.database.mixins import UUIDPrimaryKeyMixin
from app.models.enquiry import Enquiry
from app.models.verification_request import VerificationRequest


class Sample(UUIDPrimaryKeyMixin, Base):
    """A sample requested during an enquiry's evaluation workflow."""

    __tablename__ = "samples"
    __table_args__ = (
        Index("ix_samples_enquiry_id", "enquiry_id"),
        Index("ix_samples_status", "status"),
        Index("ix_samples_verification_request_id", "verification_request_id"),
        enum_check_constraint(SampleStatus, "status"),
    )

    enquiry_id: Mapped[UUID] = mapped_column(
        ForeignKey("enquiries.id", ondelete="RESTRICT"),
        nullable=False,
    )
    verification_request_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("verification_requests.id", ondelete="SET NULL"),
        nullable=True,
    )
    sample_reference: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    status: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default=SampleStatus.REQUESTED.value,
        server_default=SampleStatus.REQUESTED.value,
    )
    dispatched_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    received_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    enquiry: Mapped[Enquiry] = relationship()
    verification_request: Mapped[VerificationRequest | None] = relationship()
