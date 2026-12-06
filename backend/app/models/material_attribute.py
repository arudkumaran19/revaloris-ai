"""Measured and declared attributes attached to a material passport."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Numeric, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.database.enums import (
    AttributeUnit,
    ProvenanceSourceType,
    VerificationStatus,
    enum_check_constraint,
)
from app.database.mixins import UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.material_passport import MaterialPassport


class MaterialAttribute(UUIDPrimaryKeyMixin, Base):
    """A material property with explicit origin and verification strength."""

    __tablename__ = "material_attributes"
    __table_args__ = (
        CheckConstraint(
            "numeric_value IS NOT NULL OR text_value IS NOT NULL",
            name="ck_material_attributes_value_present",
        ),
        CheckConstraint(
            "source_type != 'AI_EXTRACTED' OR verification_status = 'UNVERIFIED'",
            name="ai_extracted_must_be_unverified",
        ),
        Index("ix_material_attributes_passport_id", "passport_id"),
        enum_check_constraint(AttributeUnit, "unit"),
        enum_check_constraint(ProvenanceSourceType, "source_type"),
        enum_check_constraint(VerificationStatus, "verification_status"),
    )

    passport_id: Mapped[UUID] = mapped_column(
        ForeignKey("material_passports.id", ondelete="CASCADE"), nullable=False
    )
    attribute_name: Mapped[str] = mapped_column(Text, nullable=False)
    numeric_value: Mapped[Decimal | None] = mapped_column(Numeric, nullable=True)
    text_value: Mapped[str | None] = mapped_column(Text, nullable=True)
    unit: Mapped[str | None] = mapped_column(Text, nullable=True)
    source_type: Mapped[str] = mapped_column(Text, nullable=False)
    measured_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    measurement_method: Mapped[str | None] = mapped_column(Text, nullable=True)
    verification_status: Mapped[str] = mapped_column(Text, nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    passport: Mapped[MaterialPassport] = relationship(back_populates="attributes")
