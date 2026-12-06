"""Accreditation scope and approval state for a laboratory business."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any
from uuid import UUID

from sqlalchemy import CheckConstraint, ForeignKey, Index, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.database.enums import LabVerificationStatus, enum_check_constraint
from app.database.mixins import TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.business import Business


class LabProfile(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """A laboratory's proposed testing scope and administrator approval."""

    __tablename__ = "lab_profiles"
    __table_args__ = (
        UniqueConstraint("business_id"),
        CheckConstraint(
            "jsonb_typeof(approved_scope) = 'array' AND jsonb_array_length(approved_scope) > 0",
            name="approved_scope_nonempty_array",
        ),
        Index("ix_lab_profiles_verification_status", "verification_status"),
        enum_check_constraint(LabVerificationStatus, "verification_status"),
    )

    business_id: Mapped[UUID] = mapped_column(
        ForeignKey("businesses.id", ondelete="RESTRICT"),
        nullable=False,
    )
    accreditation_reference: Mapped[str | None] = mapped_column(Text, nullable=True)
    approved_scope: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, nullable=False)
    verification_status: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default=LabVerificationStatus.PENDING_VERIFICATION.value,
        server_default=LabVerificationStatus.PENDING_VERIFICATION.value,
    )

    business: Mapped[Business] = relationship()
