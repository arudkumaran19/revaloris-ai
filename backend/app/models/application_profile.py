"""Database-backed curated application profiles."""

from __future__ import annotations

from datetime import date
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import Date, ForeignKey, Index, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.database.enums import ApplicationValidationStatus, enum_check_constraint
from app.database.mixins import UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.material_category import MaterialCategory


class ApplicationProfile(UUIDPrimaryKeyMixin, Base):
    """A curated, source-referenced material application profile."""

    __tablename__ = "application_profiles"
    __table_args__ = (
        Index("ix_application_profiles_category_id", "category_id"),
        Index("ix_application_profiles_validation_status", "validation_status"),
        enum_check_constraint(ApplicationValidationStatus, "validation_status"),
    )

    category_id: Mapped[UUID] = mapped_column(
        ForeignKey("material_categories.id", ondelete="RESTRICT"),
        nullable=False,
    )
    material: Mapped[str] = mapped_column(Text, nullable=False)
    application_name: Mapped[str] = mapped_column(Text, nullable=False)
    required_properties: Mapped[list] = mapped_column(JSONB, nullable=False)
    processing_requirements: Mapped[list] = mapped_column(JSONB, nullable=False)
    limitations: Mapped[list] = mapped_column(JSONB, nullable=False)
    source_references: Mapped[list] = mapped_column(JSONB, nullable=False)
    source_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    validation_status: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default=ApplicationValidationStatus.PENDING_SOURCE_VERIFICATION.value,
        server_default=ApplicationValidationStatus.PENDING_SOURCE_VERIFICATION.value,
    )

    category: Mapped[MaterialCategory] = relationship()
