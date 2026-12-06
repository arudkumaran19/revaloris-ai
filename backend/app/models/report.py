"""User-submitted moderation reports for marketplace resources."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base
from app.database.enums import ReportResourceType, ReportStatus, enum_check_constraint
from app.database.mixins import UUIDPrimaryKeyMixin


class Report(UUIDPrimaryKeyMixin, Base):
    """A report is private moderation input, visible only to platform admins."""

    __tablename__ = "reports"
    __table_args__ = (
        CheckConstraint(
            "status = 'OPEN' OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)",
            name="review_fields_required",
        ),
        Index("ix_reports_status_created_at", "status", "created_at"),
        Index("ix_reports_resource", "resource_type", "resource_id"),
        enum_check_constraint(ReportResourceType, "resource_type"),
        enum_check_constraint(ReportStatus, "status"),
    )

    reporter_id: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    resource_type: Mapped[str] = mapped_column(Text, nullable=False)
    resource_id: Mapped[UUID] = mapped_column(nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    details: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default=ReportStatus.OPEN.value,
        server_default=ReportStatus.OPEN.value,
    )
    reviewed_by: Mapped[UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=True,
    )
    resolution_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
