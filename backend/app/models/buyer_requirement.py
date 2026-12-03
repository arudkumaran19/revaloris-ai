
"""Buyer requirements for sourcing reusable and circular materials."""

from __future__ import annotations

from decimal import Decimal
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import (
    CheckConstraint,
    ForeignKey,
    Index,
    Numeric,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.database.enums import (
    AvailabilityFrequency,
    QuantityUnit,
    RequirementStatus,
    enum_check_constraint,
)
from app.database.mixins import TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.business import Business
    from app.models.material_category import MaterialCategory


class BuyerRequirement(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """A buyer organisation's requirement for a particular material."""

    __tablename__ = "buyer_requirements"

    __table_args__ = (
        CheckConstraint(
            "required_quantity > 0",
            name="ck_buyer_requirements_quantity_positive",
        ),
        CheckConstraint(
            "conventional_unit_cost IS NULL OR conventional_unit_cost >= 0",
            name="ck_buyer_requirements_conventional_cost_nonnegative",
        ),
        CheckConstraint(
            "budget_per_unit IS NULL OR budget_per_unit >= 0",
            name="ck_buyer_requirements_budget_nonnegative",
        ),
        Index(
            "ix_buyer_requirements_buyer_business_id",
            "buyer_business_id",
        ),
        Index(
            "ix_buyer_requirements_category_id",
            "category_id",
        ),
        Index(
            "ix_buyer_requirements_status",
            "status",
        ),
        enum_check_constraint(QuantityUnit, "quantity_unit"),
        enum_check_constraint(AvailabilityFrequency, "availability_frequency"),
        enum_check_constraint(RequirementStatus, "status"),
    )

    buyer_business_id: Mapped[UUID] = mapped_column(
        ForeignKey("businesses.id", ondelete="RESTRICT"),
        nullable=False,
    )

    category_id: Mapped[UUID] = mapped_column(
        ForeignKey("material_categories.id", ondelete="RESTRICT"),
        nullable=False,
    )

    intended_application: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )

    required_quantity: Mapped[Decimal] = mapped_column(
        Numeric,
        nullable=False,
    )

    quantity_unit: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )

    availability_frequency: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    specifications: Mapped[dict] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
    )

    conventional_unit_cost: Mapped[Decimal | None] = mapped_column(
        Numeric,
        nullable=True,
    )

    budget_per_unit: Mapped[Decimal | None] = mapped_column(
        Numeric,
        nullable=True,
    )

    currency: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default="LKR",
        server_default="LKR",
    )

    preferred_location: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    preferred_district: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    status: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default=RequirementStatus.DRAFT.value,
        server_default=RequirementStatus.DRAFT.value,
    )

    buyer_business: Mapped[Business] = relationship()

    category: Mapped[MaterialCategory] = relationship()
