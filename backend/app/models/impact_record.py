"""Traceable completed-exchange quantities without inferred impact factors."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import (
    CheckConstraint,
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
from app.database.enums import (
    ImpactVerificationStatus,
    QuantityUnit,
    enum_check_constraint,
)
from app.database.mixins import UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.exchange import Exchange


class ImpactRecord(UUIDPrimaryKeyMixin, Base):
    """An exchange-quantity record, not a calculated environmental claim."""

    __tablename__ = "impact_records"
    __table_args__ = (
        CheckConstraint("material_quantity > 0", name="material_quantity_positive"),
        UniqueConstraint("exchange_id"),
        Index("ix_impact_records_verification_status", "verification_status"),
        enum_check_constraint(QuantityUnit, "quantity_unit"),
        enum_check_constraint(ImpactVerificationStatus, "verification_status"),
    )

    exchange_id: Mapped[UUID] = mapped_column(
        ForeignKey("exchanges.id", ondelete="RESTRICT"),
        nullable=False,
    )
    material_quantity: Mapped[Decimal] = mapped_column(Numeric, nullable=False)
    quantity_unit: Mapped[str] = mapped_column(Text, nullable=False)
    baseline_disposal_route: Mapped[str | None] = mapped_column(Text, nullable=True)
    evidence_reference: Mapped[str | None] = mapped_column(Text, nullable=True)
    verification_status: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default=ImpactVerificationStatus.EXCHANGE_RECORDED.value,
        server_default=ImpactVerificationStatus.EXCHANGE_RECORDED.value,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    exchange: Mapped[Exchange] = relationship(back_populates="impact_record")
