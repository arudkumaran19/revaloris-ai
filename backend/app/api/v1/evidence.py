"""Private material evidence upload and short-lived signed download URL endpoints."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.enums import EvidenceType
from app.database.session import get_db
from app.schemas.common import ApiSuccessResponse
from app.schemas.evidence import SignedDownloadUrlResponse
from app.schemas.material import MaterialEvidenceResponse
from app.security.current_user import CurrentUser
from app.services.evidence_service import (
    create_evidence_download_url,
    upload_material_evidence,
)
from app.services.storage_service import StorageClient, get_storage_client

router = APIRouter(tags=["evidence"])

DatabaseSession = Annotated[Session, Depends(get_db)]
EvidenceStorage = Annotated[StorageClient, Depends(get_storage_client)]


@router.post(
    "/materials/{passport_id}/evidence",
    response_model=ApiSuccessResponse[MaterialEvidenceResponse],
)
async def upload_evidence_endpoint(
    passport_id: UUID,
    current_user: CurrentUser,
    db: DatabaseSession,
    storage_client: EvidenceStorage,
    file: Annotated[UploadFile, File(...)],
    evidence_type: Annotated[EvidenceType, Form(...)],
    issuer: Annotated[str | None, Form(max_length=255)] = None,
) -> ApiSuccessResponse[MaterialEvidenceResponse]:
    """Upload a private evidence file for an owned material passport."""

    content = await file.read(settings.max_upload_size_bytes + 1)
    evidence = upload_material_evidence(
        db=db,
        current_user=current_user,
        passport_id=passport_id,
        evidence_type=evidence_type,
        issuer=issuer,
        content=content,
        declared_mime_type=file.content_type,
        storage_client=storage_client,
    )
    return ApiSuccessResponse(
        data=MaterialEvidenceResponse(
            evidence_id=evidence.id,
            evidence_type=evidence.evidence_type,
            mime_type=evidence.mime_type,
            file_size_bytes=evidence.file_size_bytes,
            issuer=evidence.issuer,
            created_at=evidence.created_at,
        )
    )


@router.get(
    "/evidence/{evidence_id}/download-url",
    response_model=ApiSuccessResponse[SignedDownloadUrlResponse],
)
def get_evidence_download_url_endpoint(
    evidence_id: UUID,
    current_user: CurrentUser,
    db: DatabaseSession,
    storage_client: EvidenceStorage,
) -> ApiSuccessResponse[SignedDownloadUrlResponse]:
    """Generate a short-lived signed download URL for an authorised caller."""

    result = create_evidence_download_url(
        db=db,
        current_user=current_user,
        evidence_id=evidence_id,
        storage_client=storage_client,
    )
    return ApiSuccessResponse(data=result)
