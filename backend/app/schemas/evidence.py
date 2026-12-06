"""Pydantic schemas for private evidence download responses."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel

from app.database.enums import EvidenceType


class SignedDownloadUrlResponse(BaseModel):
    """Short-lived signed URL response for an authorised evidence object."""

    evidence_id: UUID
    download_url: str
    expires_in_seconds: int
    expires_at: datetime
    mime_type: str
    evidence_type: EvidenceType
