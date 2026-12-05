"""Commercial exchange records linked one-to-one with enquiries."""

from __future__ import annotations

from datetime import date
from decimal import Decimal
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import CheckConstraint, Date, ForeignKey, Index, Numeric, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.database.enums import ExchangeStatus, QuantityUnit, enum_check_constraint
from app.database.mixins import TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.enquiry import Enquiry
    from app.models.impact_record import ImpactRecord


class Exchange(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Agreed quantity and price, followed by one immutable completion record."""

    __tablename__ = "exchanges"
    __table_args__ = (
        CheckConstraint("confirmed_quantity > 0", name="confirmed_quantity_positive"),
        CheckConstraint(
            "agreed_price IS NULL OR agreed_price >= 0", name="agreed_price_nonnegative"
        ),
        UniqueConstraint("enquiry_id"),
        Index("ix_exchanges_status", "status"),
        enum_check_constraint(QuantityUnit, "quantity_unit"),
        enum_check_constraint(ExchangeStatus, "status"),
    )

    enquiry_id: Mapped[UUID] = mapped_column(
        ForeignKey("enquiries.id", ondelete="RESTRICT"),
        nullable=False,
    )
    confirmed_quantity: Mapped[Decimal] = mapped_column(Numeric, nullable=False)
    quantity_unit: Mapped[str] = mapped_column(Text, nullable=False)
    agreed_price: Mapped[Decimal | None] = mapped_column(Numeric, nullable=True)
    currency: Mapped[str] = mapped_column(Text, nullable=False, default="LKR", server_default="LKR")
    completion_evidence_path: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default=ExchangeStatus.AGREED.value,
        server_default=ExchangeStatus.AGREED.value,
    )
    completion_date: Mapped[date | None] = mapped_column(Date, nullable=True)

    enquiry: Mapped[Enquiry] = relationship()
    impact_record: Mapped[ImpactRecord | None] = relationship(
        back_populates="exchange",
        uselist=False,
    )
