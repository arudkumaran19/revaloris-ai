"""Append-only laboratory measurements and report references."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.database.enums import AttributeUnit, enum_check_constraint
from app.database.mixins import UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.user import User
    from app.models.verification_request import VerificationRequest


class LabTestResult(UUIDPrimaryKeyMixin, Base):
    """One immutable lab result for a requested material attribute."""

    __tablename__ = "lab_test_results"
    __table_args__ = (
        CheckConstraint(
            "(result_value IS NOT NULL AND result_text IS NULL) OR "
            "(result_value IS NULL AND result_text IS NOT NULL)",
            name="exactly_one_result_value",
        ),
        CheckConstraint(
            "result_value IS NULL OR unit IS NOT NULL",
            name="numeric_result_requires_unit",
        ),
        UniqueConstraint("verification_request_id", "attribute_name"),
        Index("ix_lab_test_results_verification_request_id", "verification_request_id"),
        Index("ix_lab_test_results_submitted_by", "submitted_by"),
        enum_check_constraint(AttributeUnit, "unit"),
    )

    verification_request_id: Mapped[UUID] = mapped_column(
        ForeignKey("verification_requests.id", ondelete="RESTRICT"),
        nullable=False,
    )
    attribute_name: Mapped[str] = mapped_column(Text, nullable=False)
    result_value: Mapped[Decimal | None] = mapped_column(Numeric, nullable=True)
    result_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    unit: Mapped[str | None] = mapped_column(Text, nullable=True)
    method: Mapped[str] = mapped_column(Text, nullable=False)
    test_date: Mapped[date] = mapped_column(Date, nullable=False)
    report_path: Mapped[str | None] = mapped_column(Text, nullable=True)
    submitted_by: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    verification_request: Mapped[VerificationRequest] = relationship(back_populates="results")
    submitter: Mapped[User] = relationship()
