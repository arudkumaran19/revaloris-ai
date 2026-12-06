"""User identity records mapped to the canonical database schema."""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.database.enums import PlatformRole, UserStatus, enum_check_constraint
from app.database.mixins import TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.business_member import BusinessMember


class User(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Application user linked to a Supabase Auth identity."""

    __tablename__ = "users"
    __table_args__ = (
        UniqueConstraint("auth_uid"),
        UniqueConstraint("email"),
        enum_check_constraint(PlatformRole, "platform_role"),
        enum_check_constraint(UserStatus, "status"),
    )

    auth_uid: Mapped[str] = mapped_column(Text, nullable=False)
    email: Mapped[str] = mapped_column(Text, nullable=False)
    full_name: Mapped[str] = mapped_column(Text, nullable=False)
    platform_role: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(
        Text, nullable=False, default=UserStatus.ACTIVE.value, server_default="ACTIVE"
    )

    memberships: Mapped[list[BusinessMember]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
