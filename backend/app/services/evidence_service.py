"""Business logic, MIME/magic-byte verification, and authorization for material evidence."""

from __future__ import annotations

import logging
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import settings
from app.database.enums import (
    BusinessVerificationStatus,
    EvidenceType,
    LabVerificationStatus,
    ListingStatus,
    MembershipRole,
    MembershipStatus,
    PlatformRole,
    VerificationStatus,
)
from app.models.business import Business
from app.models.business_member import BusinessMember
from app.models.lab_profile import LabProfile
from app.models.material_evidence import MaterialEvidence
from app.models.material_passport import MaterialPassport
from app.models.user import User
from app.models.verification_request import VerificationRequest
from app.schemas.evidence import SignedDownloadUrlResponse
from app.services.audit_service import write_audit_event
from app.services.storage_service import StorageClient

logger = logging.getLogger(__name__)

ALLOWED_EVIDENCE_MIME_EXTENSIONS: dict[str, str] = {
    "application/pdf": "pdf",
    "image/png": "png",
    "image/jpeg": "jpg",
}


def _normalize_mime_type(raw_mime_type: str | None) -> str:
    if not raw_mime_type:
        return ""
    return raw_mime_type.split(";", 1)[0].strip().lower()


def _matches_magic_bytes(content: bytes, mime_type: str) -> bool:
    if mime_type == "application/pdf":
        return content.startswith(b"%PDF-")
    if mime_type == "image/png":
        return content.startswith(b"\x89PNG\r\n\x1a\n")
    if mime_type == "image/jpeg":
        return content.startswith(b"\xff\xd8\xff")
    return False


def _is_active_supplier_owner(db: Session, user_id: UUID, business_id: UUID) -> bool:
    eligible_statuses = {
        BusinessVerificationStatus.PENDING_VERIFICATION.value,
        BusinessVerificationStatus.ACTIVE.value,
    }
    member_id = db.scalar(
        select(BusinessMember.id)
        .join(Business, Business.id == BusinessMember.business_id)
        .where(
            BusinessMember.user_id == user_id,
            BusinessMember.business_id == business_id,
            BusinessMember.role == MembershipRole.SUPPLIER.value,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
            Business.verification_status.in_(eligible_statuses),
        )
        .limit(1)
    )
    return member_id is not None


def _is_active_buyer(db: Session, user_id: UUID) -> bool:
    member_id = db.scalar(
        select(BusinessMember.id)
        .join(Business, Business.id == BusinessMember.business_id)
        .where(
            BusinessMember.user_id == user_id,
            BusinessMember.role == MembershipRole.BUYER.value,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
            Business.verification_status == BusinessVerificationStatus.ACTIVE.value,
        )
        .limit(1)
    )
    return member_id is not None


def _is_assigned_lab_reviewer(db: Session, user_id: UUID, passport_id: UUID) -> bool:
    request_id = db.scalar(
        select(VerificationRequest.id)
        .join(LabProfile, LabProfile.id == VerificationRequest.lab_id)
        .join(Business, Business.id == LabProfile.business_id)
        .join(BusinessMember, BusinessMember.business_id == Business.id)
        .where(
            VerificationRequest.passport_id == passport_id,
            LabProfile.verification_status == LabVerificationStatus.APPROVED.value,
            Business.verification_status == BusinessVerificationStatus.ACTIVE.value,
            BusinessMember.user_id == user_id,
            BusinessMember.role == MembershipRole.LABORATORY.value,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
        )
        .limit(1)
    )
    return request_id is not None


def upload_material_evidence(
    *,
    db: Session,
    current_user: User,
    passport_id: UUID,
    evidence_type: EvidenceType,
    issuer: str | None,
    content: bytes,
    declared_mime_type: str | None,
    storage_client: StorageClient,
) -> MaterialEvidence:
    """Validate and upload private evidence bytes for an owned material passport."""

    if len(content) == 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Uploaded evidence file is empty.",
        )

    if len(content) > settings.max_upload_size_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=(
                f"Uploaded file exceeds maximum allowed size of "
                f"{settings.max_upload_size_bytes} bytes."
            ),
        )

    mime_type = _normalize_mime_type(declared_mime_type)
    if mime_type not in ALLOWED_EVIDENCE_MIME_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=(
                "Unsupported media type; allowed types are application/pdf, image/png, image/jpeg."
            ),
        )

    if not _matches_magic_bytes(content, mime_type):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="File signature does not match declared media type.",
        )

    passport = db.scalar(select(MaterialPassport).where(MaterialPassport.id == passport_id))
    if passport is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Material passport not found.",
        )

    is_supplier_owner = _is_active_supplier_owner(
        db, current_user.id, passport.supplier_business_id
    )
    is_assigned_lab_cert_upload = (
        evidence_type == EvidenceType.LAB_CERTIFICATE
        and _is_assigned_lab_reviewer(db, current_user.id, passport.id)
    )
    if not (is_supplier_owner or is_assigned_lab_cert_upload):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                "Only active supplier members of the owning business, or an assigned "
                "approved laboratory uploading a LAB_CERTIFICATE, may upload evidence."
            ),
        )

    if passport.listing_status in {
        ListingStatus.SUSPENDED.value,
        ListingStatus.ARCHIVED.value,
    }:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot attach evidence to a suspended or archived listing.",
        )

    ext = ALLOWED_EVIDENCE_MIME_EXTENSIONS[mime_type]
    object_path = f"{passport.supplier_business_id}/{passport.id}/{uuid4().hex}.{ext}"

    storage_client.upload_object(
        object_path=object_path,
        content=content,
        content_type=mime_type,
    )

    clean_issuer = issuer.strip() if issuer else None
    evidence = MaterialEvidence(
        passport_id=passport.id,
        file_path=object_path,
        evidence_type=evidence_type.value,
        mime_type=mime_type,
        file_size_bytes=len(content),
        issuer=clean_issuer or None,
        uploaded_by=current_user.id,
    )
    db.add(evidence)

    if passport.verification_status in {
        VerificationStatus.UNVERIFIED.value,
        VerificationStatus.SUPPLIER_DECLARED.value,
    }:
        passport.verification_status = VerificationStatus.EVIDENCE_ATTACHED.value

    db.flush()

    write_audit_event(
        db,
        actor_id=current_user.id,
        organisation_id=passport.supplier_business_id,
        action="EVIDENCE_UPLOADED",
        resource_type="MATERIAL_PASSPORT",
        resource_id=passport.id,
        metadata={
            "evidence_id": str(evidence.id),
            "evidence_type": evidence_type.value,
            "mime_type": mime_type,
            "file_size_bytes": len(content),
        },
    )

    try:
        db.commit()
        db.refresh(evidence)
    except Exception:
        db.rollback()
        try:
            storage_client.delete_object(object_path=object_path)
        except Exception:
            logger.warning(
                "Failed to delete orphaned evidence object after DB rollback",
                extra={"object_path": object_path},
            )
        raise

    return evidence


def create_evidence_download_url(
    *,
    db: Session,
    current_user: User,
    evidence_id: UUID,
    storage_client: StorageClient,
) -> SignedDownloadUrlResponse:
    """Issue a short-lived signed download URL after strict role and visibility checks."""

    evidence = db.scalar(
        select(MaterialEvidence)
        .where(MaterialEvidence.id == evidence_id)
        .options(selectinload(MaterialEvidence.passport))
    )
    if evidence is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Evidence record not found.",
        )

    passport = evidence.passport
    is_admin = current_user.platform_role == PlatformRole.ADMIN.value
    is_supplier = _is_active_supplier_owner(db, current_user.id, passport.supplier_business_id)
    is_assigned_lab = _is_assigned_lab_reviewer(db, current_user.id, passport.id)
    is_published_buyer = (
        passport.listing_status == ListingStatus.PUBLISHED.value
        and evidence.evidence_type != EvidenceType.BUSINESS_REGISTRATION.value
        and _is_active_buyer(db, current_user.id)
    )

    if not (is_admin or is_supplier or is_assigned_lab or is_published_buyer):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorised to access this evidence file.",
        )

    ttl = settings.signed_url_ttl_seconds
    signed_url = storage_client.create_signed_url(
        object_path=evidence.file_path,
        expires_in_seconds=ttl,
    )
    expires_at = datetime.now(UTC) + timedelta(seconds=ttl)

    write_audit_event(
        db,
        actor_id=current_user.id,
        organisation_id=passport.supplier_business_id,
        action="EVIDENCE_SIGNED_URL_ISSUED",
        resource_type="MATERIAL_EVIDENCE",
        resource_id=evidence.id,
        metadata={
            "passport_id": str(passport.id),
            "expires_in_seconds": ttl,
        },
    )

    try:
        db.commit()
    except Exception:
        db.rollback()
        raise

    return SignedDownloadUrlResponse(
        evidence_id=evidence.id,
        download_url=signed_url,
        expires_in_seconds=ttl,
        expires_at=expires_at,
        mime_type=evidence.mime_type,
        evidence_type=EvidenceType(evidence.evidence_type),
    )
