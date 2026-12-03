"""Supplier-owned material passports and their structured evidence."""

from __future__ import annotations

from decimal import Decimal
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import CheckConstraint, ForeignKey, Index, Numeric, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.database.enums import (
    AvailabilityFrequency,
    ListingStatus,
    QuantityUnit,
    VerificationStatus,
    enum_check_constraint,
)
from app.database.mixins import TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.business import Business
    from app.models.material_attribute import MaterialAttribute
    from app.models.material_category import MaterialCategory
    from app.models.material_evidence import MaterialEvidence


class MaterialPassport(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """A supplier's structured listing/passport for an available material."""

    __tablename__ = "material_passports"
    __table_args__ = (
        CheckConstraint(
            "available_quantity > 0", name="ck_material_passports_available_quantity_positive"
        ),
        CheckConstraint(
            "unit_price IS NULL OR unit_price >= 0",
            name="ck_material_passports_unit_price_nonnegative",
        ),
        CheckConstraint(
            "unit_price IS NULL OR price_currency IS NOT NULL",
            name="ck_material_passports_price_currency_required",
        ),
        Index("ix_material_passports_supplier_business_id", "supplier_business_id"),
        Index("ix_material_passports_category_id", "category_id"),
        Index("ix_material_passports_district", "district"),
        Index("ix_material_passports_listing_status", "listing_status"),
        Index("ix_material_passports_verification_status", "verification_status"),
        enum_check_constraint(QuantityUnit, "quantity_unit"),
        enum_check_constraint(AvailabilityFrequency, "availability_frequency"),
        enum_check_constraint(ListingStatus, "listing_status"),
        enum_check_constraint(VerificationStatus, "verification_status"),
    )

    supplier_business_id: Mapped[UUID] = mapped_column(
        ForeignKey("businesses.id", ondelete="RESTRICT"), nullable=False
    )
    category_id: Mapped[UUID] = mapped_column(
        ForeignKey("material_categories.id", ondelete="RESTRICT"), nullable=False
    )
    material_name: Mapped[str] = mapped_column(Text, nullable=False)
    source_process: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    available_quantity: Mapped[Decimal] = mapped_column(Numeric, nullable=False)
    quantity_unit: Mapped[str] = mapped_column(Text, nullable=False)
    availability_frequency: Mapped[str] = mapped_column(Text, nullable=False)
    location: Mapped[str] = mapped_column(Text, nullable=False)
    district: Mapped[str] = mapped_column(Text, nullable=False)
    storage_conditions: Mapped[str | None] = mapped_column(Text, nullable=True)
    contamination_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    unit_price: Mapped[Decimal | None] = mapped_column(Numeric, nullable=True)
    price_currency: Mapped[str | None] = mapped_column(Text, nullable=True)
    listing_status: Mapped[str] = mapped_column(
        Text, nullable=False, default=ListingStatus.DRAFT.value, server_default="DRAFT"
    )
    verification_status: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default=VerificationStatus.SUPPLIER_DECLARED.value,
        server_default="SUPPLIER_DECLARED",
    )

    supplier_business: Mapped[Business] = relationship()
    category: Mapped[MaterialCategory] = relationship()
    attributes: Mapped[list[MaterialAttribute]] = relationship(
        back_populates="passport", cascade="all, delete-orphan"
    )
    evidence: Mapped[list[MaterialEvidence]] = relationship(
        back_populates="passport", cascade="all, delete-orphan"
    )
