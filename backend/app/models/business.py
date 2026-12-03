"""Business organisation records."""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import Index, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.database.enums import BusinessType, BusinessVerificationStatus, enum_check_constraint
from app.database.mixins import TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.business_member import BusinessMember


class Business(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """A supplier, buyer, laboratory, or hybrid organisation."""

    __tablename__ = "businesses"
    __table_args__ = (
        Index("ix_businesses_business_type", "business_type"),
        Index("ix_businesses_verification_status", "verification_status"),
        enum_check_constraint(BusinessType, "business_type"),
        enum_check_constraint(BusinessVerificationStatus, "verification_status"),
    )

    legal_name: Mapped[str] = mapped_column(Text, nullable=False)
    registration_number: Mapped[str | None] = mapped_column(Text, nullable=True)
    industry_category: Mapped[str | None] = mapped_column(Text, nullable=True)
    business_type: Mapped[str] = mapped_column(Text, nullable=False)
    business_roles: Mapped[list[str]] = mapped_column(JSONB, nullable=False)
    address: Mapped[str] = mapped_column(Text, nullable=False)
    district: Mapped[str] = mapped_column(Text, nullable=False)
    contact_email: Mapped[str] = mapped_column(Text, nullable=False)
    contact_number: Mapped[str] = mapped_column(Text, nullable=False)
    representative_name: Mapped[str] = mapped_column(Text, nullable=False)
    registration_document_path: Mapped[str | None] = mapped_column(Text, nullable=True)
    verification_status: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default=BusinessVerificationStatus.PENDING_VERIFICATION.value,
        server_default="PENDING_VERIFICATION",
    )
    verification_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    memberships: Mapped[list[BusinessMember]] = relationship(
        back_populates="business", cascade="all, delete-orphan"
    )
