"""Business rules for reports and administrative moderation actions."""

from datetime import UTC, datetime
from typing import NoReturn
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.database.enums import (
    BusinessVerificationStatus,
    LabVerificationStatus,
    ListingStatus,
    ReportResourceType,
    ReportStatus,
    VerificationRequestStatus,
)
from app.models.business import Business
from app.models.buyer_requirement import BuyerRequirement
from app.models.lab_profile import LabProfile
from app.models.material_passport import MaterialPassport
from app.models.report import Report
from app.models.user import User
from app.models.verification_request import VerificationRequest
from app.schemas.moderation import (
    BusinessVerificationRequest,
    MaterialSuspensionRequest,
    ReportCreateRequest,
    ReportStatusUpdateRequest,
)
from app.security.authorization import require_platform_admin
from app.services.audit_service import write_audit_event


def _raise_not_found(message: str) -> NoReturn:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=message)


def _report_resource_exists(
    db: Session,
    resource_type: ReportResourceType,
    resource_id: UUID,
) -> bool:
    if resource_type == ReportResourceType.MATERIAL_PASSPORT:
        return (
            db.scalar(select(MaterialPassport.id).where(MaterialPassport.id == resource_id))
            is not None
        )
    if resource_type == ReportResourceType.BUSINESS:
        return db.scalar(select(Business.id).where(Business.id == resource_id)) is not None
    return (
        db.scalar(select(BuyerRequirement.id).where(BuyerRequirement.id == resource_id)) is not None
    )


def create_report(
    db: Session,
    current_user: User,
    request: ReportCreateRequest,
) -> Report:
    """Create an OPEN report after confirming its target exists."""

    if not _report_resource_exists(db, request.resource_type, request.resource_id):
        _raise_not_found("Reported resource not found")

    report = Report(
        reporter_id=current_user.id,
        resource_type=request.resource_type.value,
        resource_id=request.resource_id,
        reason=request.reason,
        details=request.details,
        status=ReportStatus.OPEN.value,
    )
    try:
        db.add(report)
        db.flush()
        write_audit_event(
            db,
            actor_id=current_user.id,
            organisation_id=None,
            action="MODERATION_REPORT_SUBMITTED",
            resource_type="REPORT",
            resource_id=report.id,
            metadata={
                "reported_resource_type": request.resource_type.value,
                "reported_resource_id": str(request.resource_id),
            },
        )
        db.commit()
        db.refresh(report)
    except Exception:
        db.rollback()
        raise
    return report


def list_reports(
    db: Session,
    current_user: User,
    *,
    report_status: ReportStatus | None,
) -> tuple[list[Report], int]:
    """List reports for platform administrators only."""

    require_platform_admin(current_user)
    statement = select(Report)
    count_statement = select(func.count(Report.id))
    if report_status is not None:
        statement = statement.where(Report.status == report_status.value)
        count_statement = count_statement.where(Report.status == report_status.value)

    reports = list(db.scalars(statement.order_by(Report.created_at.desc(), Report.id)).all())
    total = db.scalar(count_statement) or 0
    return reports, total


def update_report(
    db: Session,
    current_user: User,
    report_id: UUID,
    request: ReportStatusUpdateRequest,
) -> Report:
    """Apply only the approved report transitions under a row lock."""

    require_platform_admin(current_user)
    report = db.scalar(select(Report).where(Report.id == report_id).with_for_update())
    if report is None:
        _raise_not_found("Moderation report not found")

    current_status = ReportStatus(report.status)
    target_status = request.status
    allowed = (
        current_status == ReportStatus.OPEN and target_status == ReportStatus.UNDER_REVIEW
    ) or (
        current_status == ReportStatus.UNDER_REVIEW
        and target_status in {ReportStatus.RESOLVED_ACTION_TAKEN, ReportStatus.DISMISSED}
    )
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Invalid moderation report status transition",
        )

    report.status = target_status.value
    report.reviewed_by = current_user.id
    report.reviewed_at = datetime.now(UTC)
    report.resolution_note = request.resolution_note
    try:
        write_audit_event(
            db,
            actor_id=current_user.id,
            organisation_id=None,
            action="MODERATION_REPORT_STATUS_CHANGED",
            resource_type="REPORT",
            resource_id=report.id,
            metadata={
                "previous_status": current_status.value,
                "status": target_status.value,
            },
        )
        db.commit()
        db.refresh(report)
    except Exception:
        db.rollback()
        raise
    return report


def verify_business(
    db: Session,
    current_user: User,
    business_id: UUID,
    request: BusinessVerificationRequest,
) -> Business:
    """Record an administrator's business verification decision."""

    require_platform_admin(current_user)
    business = db.scalar(select(Business).where(Business.id == business_id).with_for_update())
    if business is None:
        _raise_not_found("Business not found")

    previous_status = BusinessVerificationStatus(business.verification_status)
    if previous_status == request.decision:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Business already has the requested verification status",
        )

    business.verification_status = request.decision.value
    business.verification_reason = request.reason
    try:
        write_audit_event(
            db,
            actor_id=current_user.id,
            organisation_id=business.id,
            action="BUSINESS_VERIFICATION_CHANGED",
            resource_type="BUSINESS",
            resource_id=business.id,
            metadata={
                "previous_status": previous_status.value,
                "decision": request.decision.value,
                "reason": request.reason,
            },
        )
        db.commit()
        db.refresh(business)
    except Exception:
        db.rollback()
        raise
    return business


def suspend_material(
    db: Session,
    current_user: User,
    passport_id: UUID,
    request: MaterialSuspensionRequest,
) -> MaterialPassport:
    """Suspend a currently published listing and record the reason."""

    require_platform_admin(current_user)
    material = db.scalar(
        select(MaterialPassport).where(MaterialPassport.id == passport_id).with_for_update()
    )
    if material is None:
        _raise_not_found("Material passport not found")
    if material.listing_status != ListingStatus.PUBLISHED.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only a published material listing can be suspended",
        )

    material.listing_status = ListingStatus.SUSPENDED.value
    try:
        write_audit_event(
            db,
            actor_id=current_user.id,
            organisation_id=material.supplier_business_id,
            action="MATERIAL_LISTING_SUSPENDED",
            resource_type="MATERIAL_PASSPORT",
            resource_id=material.id,
            metadata={
                "previous_status": ListingStatus.PUBLISHED.value,
                "listing_status": ListingStatus.SUSPENDED.value,
                "reason": request.reason,
            },
        )
        db.commit()
        db.refresh(material)
    except Exception:
        db.rollback()
        raise
    return material


def restore_material(
    db: Session,
    current_user: User,
    passport_id: UUID,
    request: MaterialSuspensionRequest,
) -> MaterialPassport:
    """Restore a SUSPENDED material listing back to PAUSED and record audit event."""

    require_platform_admin(current_user)
    material = db.scalar(
        select(MaterialPassport).where(MaterialPassport.id == passport_id).with_for_update()
    )
    if material is None:
        _raise_not_found("Material passport not found")
    if material.listing_status != ListingStatus.SUSPENDED.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only a suspended material listing can be restored",
        )

    material.listing_status = ListingStatus.PAUSED.value
    try:
        write_audit_event(
            db,
            actor_id=current_user.id,
            organisation_id=material.supplier_business_id,
            action="MATERIAL_LISTING_RESTORED",
            resource_type="MATERIAL_PASSPORT",
            resource_id=material.id,
            metadata={
                "previous_status": ListingStatus.SUSPENDED.value,
                "listing_status": ListingStatus.PAUSED.value,
                "reason": request.reason,
            },
        )
        db.commit()
        db.refresh(material)
    except Exception:
        db.rollback()
        raise
    return material


def list_admin_businesses(
    db: Session,
    current_user: User,
    verification_status: BusinessVerificationStatus | None = None,
) -> list[Business]:
    """List businesses for platform-admin verification queues."""

    require_platform_admin(current_user)
    statement = select(Business).order_by(Business.created_at.desc(), Business.id)
    if verification_status is not None:
        statement = statement.where(Business.verification_status == verification_status.value)
    return list(db.scalars(statement).all())


def list_admin_labs(
    db: Session,
    current_user: User,
    verification_status: LabVerificationStatus | None = None,
) -> list[LabProfile]:
    """List laboratory profiles for platform-admin approval queues."""

    require_platform_admin(current_user)
    statement = (
        select(LabProfile)
        .options(selectinload(LabProfile.business))
        .order_by(LabProfile.created_at.desc(), LabProfile.id)
    )
    if verification_status is not None:
        statement = statement.where(LabProfile.verification_status == verification_status.value)
    return list(db.scalars(statement).all())


def list_admin_verification_requests(
    db: Session,
    current_user: User,
    status_filter: VerificationRequestStatus | None = None,
) -> list[VerificationRequest]:
    """List verification requests for platform-admin assignment queues."""

    require_platform_admin(current_user)
    statement = (
        select(VerificationRequest)
        .options(selectinload(VerificationRequest.passport))
        .order_by(VerificationRequest.created_at.desc(), VerificationRequest.id)
    )
    if status_filter is not None:
        statement = statement.where(VerificationRequest.status == status_filter.value)
    return list(db.scalars(statement).all())
