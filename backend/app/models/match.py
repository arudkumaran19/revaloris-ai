"""Immutable matching result snapshots."""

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
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.database.enums import MatchEligibilityStatus, enum_check_constraint
from app.database.mixins import UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.buyer_requirement import BuyerRequirement
    from app.models.material_passport import MaterialPassport


class Match(UUIDPrimaryKeyMixin, Base):
    """A persisted match result; rows are never overwritten by later runs."""

    __tablename__ = "matches"
    __table_args__ = (
        CheckConstraint(
            "score >= 0 AND score <= 100",
            name="ck_matches_score_range",
        ),
        CheckConstraint(
            "eligibility_status != 'INELIGIBLE' OR score = 0",
            name="ck_matches_ineligible_score_zero",
        ),
        Index("ix_matches_requirement_id", "requirement_id"),
        Index("ix_matches_passport_id", "passport_id"),
        Index("ix_matches_matching_run_id", "matching_run_id"),
        UniqueConstraint("matching_run_id", "passport_id"),
        enum_check_constraint(MatchEligibilityStatus, "eligibility_status"),
    )

    matching_run_id: Mapped[UUID] = mapped_column(nullable=False)
    passport_id: Mapped[UUID] = mapped_column(
        ForeignKey("material_passports.id", ondelete="RESTRICT"),
        nullable=False,
    )
    requirement_id: Mapped[UUID] = mapped_column(
        ForeignKey("buyer_requirements.id", ondelete="RESTRICT"),
        nullable=False,
    )
    score: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    breakdown: Mapped[dict[str, float]] = mapped_column(JSONB, nullable=False)
    eligibility_status: Mapped[str] = mapped_column(Text, nullable=False)
    missing_information: Mapped[list[str]] = mapped_column(JSONB, nullable=False)
    explanation: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    passport: Mapped[MaterialPassport] = relationship()
    requirement: Mapped[BuyerRequirement] = relationship()
