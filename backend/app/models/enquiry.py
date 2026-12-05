"""Buyer enquiries created from persisted match snapshots."""

from __future__ import annotations

from decimal import Decimal
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import CheckConstraint, ForeignKey, Index, Numeric, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.database.enums import EnquiryStatus, QuantityUnit, enum_check_constraint
from app.database.mixins import TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.business import Business
    from app.models.match import Match


class Enquiry(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """A buyer's expression of interest in a matched supplier material."""

    __tablename__ = "enquiries"
    __table_args__ = (
        CheckConstraint(
            "requested_quantity > 0",
            name="ck_enquiries_requested_quantity_positive",
        ),
        CheckConstraint(
            "proposed_price IS NULL OR proposed_price >= 0",
            name="ck_enquiries_proposed_price_nonnegative",
        ),
        Index("ix_enquiries_match_id", "match_id"),
        Index("ix_enquiries_supplier_business_id", "supplier_business_id"),
        Index("ix_enquiries_buyer_business_id", "buyer_business_id"),
        Index("ix_enquiries_status", "status"),
        enum_check_constraint(QuantityUnit, "quantity_unit"),
        enum_check_constraint(EnquiryStatus, "status"),
    )

    match_id: Mapped[UUID] = mapped_column(
        ForeignKey("matches.id", ondelete="RESTRICT"),
        nullable=False,
    )
    supplier_business_id: Mapped[UUID] = mapped_column(
        ForeignKey("businesses.id", ondelete="RESTRICT"),
        nullable=False,
    )
    buyer_business_id: Mapped[UUID] = mapped_column(
        ForeignKey("businesses.id", ondelete="RESTRICT"),
        nullable=False,
    )
    requested_quantity: Mapped[Decimal] = mapped_column(Numeric, nullable=False)
    quantity_unit: Mapped[str] = mapped_column(Text, nullable=False)
    proposed_price: Mapped[Decimal | None] = mapped_column(Numeric, nullable=True)
    currency: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default="LKR",
        server_default="LKR",
    )
    status: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default=EnquiryStatus.SUBMITTED.value,
        server_default=EnquiryStatus.SUBMITTED.value,
    )

    match: Mapped[Match] = relationship()
    supplier_business: Mapped[Business] = relationship(foreign_keys=[supplier_business_id])
    buyer_business: Mapped[Business] = relationship(foreign_keys=[buyer_business_id])
