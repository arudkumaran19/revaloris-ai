"""Private evidence files associated with material passports."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import BigInteger, DateTime, ForeignKey, Index, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.database.enums import EvidenceType, enum_check_constraint
from app.database.mixins import UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.material_passport import MaterialPassport
    from app.models.user import User


class MaterialEvidence(UUIDPrimaryKeyMixin, Base):
    """Metadata for a private Supabase Storage evidence object."""

    __tablename__ = "material_evidence"
    __table_args__ = (
        Index("ix_material_evidence_passport_id", "passport_id"),
        Index("ix_material_evidence_uploaded_by", "uploaded_by"),
        enum_check_constraint(EvidenceType, "evidence_type"),
    )

    passport_id: Mapped[UUID] = mapped_column(
        ForeignKey("material_passports.id", ondelete="CASCADE"), nullable=False
    )
    file_path: Mapped[str] = mapped_column(Text, nullable=False)
    evidence_type: Mapped[str] = mapped_column(Text, nullable=False)
    mime_type: Mapped[str] = mapped_column(Text, nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False)
    issuer: Mapped[str | None] = mapped_column(Text, nullable=True)
    uploaded_by: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    passport: Mapped[MaterialPassport] = relationship(back_populates="evidence")
    uploader: Mapped[User] = relationship()
