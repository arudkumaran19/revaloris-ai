"""Extensible material category taxonomy."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import Boolean, ForeignKey, Index, Text, UniqueConstraint, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.database.mixins import UUIDPrimaryKeyMixin


class MaterialCategory(UUIDPrimaryKeyMixin, Base):
    """A dynamic category; categories are data, not a Python enum."""

    __tablename__ = "material_categories"
    __table_args__ = (
        UniqueConstraint("code"),
        Index("ix_material_categories_parent_id", "parent_id"),
        Index("ix_material_categories_is_active", "is_active"),
    )

    code: Mapped[str] = mapped_column(Text, nullable=False)
    label: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    parent_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("material_categories.id", ondelete="SET NULL"), nullable=True
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=text("true")
    )

    parent: Mapped[MaterialCategory | None] = relationship(
        back_populates="children", remote_side="MaterialCategory.id"
    )
    children: Mapped[list[MaterialCategory]] = relationship(back_populates="parent")
