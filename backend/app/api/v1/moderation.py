"""User reporting and platform-administrator moderation endpoints."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.database.enums import (
    BusinessVerificationStatus,
    LabVerificationStatus,
    ReportStatus,
    VerificationRequestStatus,
)
from app.database.session import get_db
from app.models.audit_log import AuditLog
from app.models.business import Business
from app.models.material_category import MaterialCategory
from app.models.material_passport import MaterialPassport
from app.models.report import Report
from app.schemas.category import (
    AdminCategoryCreateRequest,
    AdminCategoryResponse,
    AdminCategoryUpdateRequest,
)
from app.schemas.common import ApiSuccessResponse
from app.schemas.moderation import (
    AdminBusinessListResponse,
    AdminBusinessQueueItem,
    AdminLabListResponse,
    AdminLabQueueItem,
    AdminReportListResponse,
    AdminReportResponse,
    AdminVerificationRequestItem,
    AdminVerificationRequestListResponse,
    AuditLogListResponse,
    AuditLogResponse,
    BusinessVerificationRequest,
    BusinessVerificationResponse,
    MaterialSuspensionRequest,
    MaterialSuspensionResponse,
    ReportCreateRequest,
    ReportCreateResponse,
    ReportStatusUpdateRequest,
)
from app.security.authorization import require_platform_admin
from app.security.current_user import CurrentUser
from app.services.audit_service import list_audit_events
from app.services.category_service import create_category, update_category
from app.services.moderation_service import (
    create_report,
    list_admin_businesses,
    list_admin_labs,
    list_admin_verification_requests,
    list_reports,
    restore_material,
    suspend_material,
    update_report,
    verify_business,
)

router = APIRouter(tags=["moderation"])

DatabaseSession = Annotated[Session, Depends(get_db)]


def _report_response(report: Report) -> AdminReportResponse:
    return AdminReportResponse(
        report_id=report.id,
        reporter_id=report.reporter_id,
        resource_type=report.resource_type,
        resource_id=report.resource_id,
        reason=report.reason,
        details=report.details,
        status=report.status,
        reviewed_by=report.reviewed_by,
        resolution_note=report.resolution_note,
        created_at=report.created_at,
        reviewed_at=report.reviewed_at,
    )


def _category_response(category: MaterialCategory) -> AdminCategoryResponse:
    return AdminCategoryResponse(
        id=category.id,
        code=category.code,
        label=category.label,
        description=category.description,
        parent_id=category.parent_id,
        is_active=category.is_active,
    )


def _audit_response(audit_log: AuditLog) -> AuditLogResponse:
    return AuditLogResponse(
        audit_log_id=audit_log.id,
        actor_id=audit_log.actor_id,
        organisation_id=audit_log.organisation_id,
        action=audit_log.action,
        resource_type=audit_log.resource_type,
        resource_id=audit_log.resource_id,
        timestamp=audit_log.timestamp,
        metadata=audit_log.event_metadata,
    )


@router.post(
    "/reports",
    response_model=ApiSuccessResponse[ReportCreateResponse],
    status_code=status.HTTP_201_CREATED,
)
def submit_report(
    request: ReportCreateRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[ReportCreateResponse]:
    """Submit a report about an existing marketplace resource."""

    report = create_report(db, current_user, request)
    return ApiSuccessResponse(
        data=ReportCreateResponse(report_id=report.id, status=ReportStatus(report.status))
    )


@router.get(
    "/admin/reports",
    response_model=ApiSuccessResponse[AdminReportListResponse],
)
def read_reports(
    current_user: CurrentUser,
    db: DatabaseSession,
    report_status: Annotated[ReportStatus | None, Query(alias="status")] = None,
) -> ApiSuccessResponse[AdminReportListResponse]:
    """List reports; report details are restricted to platform administrators."""

    reports, total = list_reports(db, current_user, report_status=report_status)
    return ApiSuccessResponse(
        data=AdminReportListResponse(
            items=[_report_response(report) for report in reports],
            total=total,
        )
    )


@router.patch(
    "/admin/reports/{report_id}",
    response_model=ApiSuccessResponse[AdminReportResponse],
)
def change_report_status(
    report_id: UUID,
    request: ReportStatusUpdateRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[AdminReportResponse]:
    """Move a report through its approved moderation state machine."""

    report = update_report(db, current_user, report_id, request)
    return ApiSuccessResponse(data=_report_response(report))


@router.patch(
    "/admin/businesses/{business_id}/verify",
    response_model=ApiSuccessResponse[BusinessVerificationResponse],
)
def change_business_verification(
    business_id: UUID,
    request: BusinessVerificationRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[BusinessVerificationResponse]:
    """Record an administrator's verification decision and reason."""

    business: Business = verify_business(db, current_user, business_id, request)
    return ApiSuccessResponse(
        data=BusinessVerificationResponse(
            business_id=business.id,
            verification_status=business.verification_status,
        )
    )


@router.post(
    "/admin/categories",
    response_model=ApiSuccessResponse[AdminCategoryResponse],
    status_code=status.HTTP_201_CREATED,
)
def add_category(
    request: AdminCategoryCreateRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[AdminCategoryResponse]:
    """Create a material category."""

    category = create_category(db, current_user, request)
    return ApiSuccessResponse(data=_category_response(category))


@router.patch(
    "/admin/categories/{code}",
    response_model=ApiSuccessResponse[AdminCategoryResponse],
)
def change_category(
    code: str,
    request: AdminCategoryUpdateRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[AdminCategoryResponse]:
    """Update category metadata or active status."""

    category = update_category(db, current_user, code, request)
    return ApiSuccessResponse(data=_category_response(category))


@router.post(
    "/admin/materials/{passport_id}/suspend",
    response_model=ApiSuccessResponse[MaterialSuspensionResponse],
)
def suspend_material_listing(
    passport_id: UUID,
    request: MaterialSuspensionRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[MaterialSuspensionResponse]:
    """Suspend a published material listing."""

    material: MaterialPassport = suspend_material(
        db,
        current_user,
        passport_id,
        request,
    )
    return ApiSuccessResponse(
        data=MaterialSuspensionResponse(
            passport_id=material.id,
            listing_status=material.listing_status,
        )
    )


@router.post(
    "/admin/materials/{passport_id}/restore",
    response_model=ApiSuccessResponse[MaterialSuspensionResponse],
)
def restore_material_listing(
    passport_id: UUID,
    request: MaterialSuspensionRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[MaterialSuspensionResponse]:
    """Restore a suspended material listing back to PAUSED."""

    material: MaterialPassport = restore_material(
        db,
        current_user,
        passport_id,
        request,
    )
    return ApiSuccessResponse(
        data=MaterialSuspensionResponse(
            passport_id=material.id,
            listing_status=material.listing_status,
        )
    )


@router.get(
    "/admin/businesses",
    response_model=ApiSuccessResponse[AdminBusinessListResponse],
)
def list_businesses_for_admin(
    current_user: CurrentUser,
    db: DatabaseSession,
    verification_status: BusinessVerificationStatus | None = None,
) -> ApiSuccessResponse[AdminBusinessListResponse]:
    """List businesses for platform-admin verification queues."""

    items = list_admin_businesses(db, current_user, verification_status=verification_status)
    return ApiSuccessResponse(
        data=AdminBusinessListResponse(
            items=[
                AdminBusinessQueueItem(
                    business_id=b.id,
                    legal_name=b.legal_name,
                    business_type=b.business_type,
                    registration_number=b.registration_number,
                    district=b.district,
                    verification_status=b.verification_status,
                    created_at=b.created_at,
                )
                for b in items
            ],
            total=len(items),
        )
    )


@router.get(
    "/admin/labs",
    response_model=ApiSuccessResponse[AdminLabListResponse],
)
def list_labs_for_admin(
    current_user: CurrentUser,
    db: DatabaseSession,
    verification_status: LabVerificationStatus | None = None,
) -> ApiSuccessResponse[AdminLabListResponse]:
    """List laboratory profiles for platform-admin approval queues."""

    items = list_admin_labs(db, current_user, verification_status=verification_status)
    return ApiSuccessResponse(
        data=AdminLabListResponse(
            items=[
                AdminLabQueueItem(
                    lab_id=lab.id,
                    business_id=lab.business_id,
                    legal_name=lab.business.legal_name if lab.business else str(lab.business_id),
                    accreditation_reference=lab.accreditation_reference,
                    verification_status=lab.verification_status,
                    created_at=lab.created_at,
                )
                for lab in items
            ],
            total=len(items),
        )
    )


@router.get(
    "/admin/verification-requests",
    response_model=ApiSuccessResponse[AdminVerificationRequestListResponse],
)
def list_verification_requests_for_admin(
    current_user: CurrentUser,
    db: DatabaseSession,
    status_filter: Annotated[VerificationRequestStatus | None, Query(alias="status")] = None,
) -> ApiSuccessResponse[AdminVerificationRequestListResponse]:
    """List verification requests for platform-admin assignment queues."""

    items = list_admin_verification_requests(db, current_user, status_filter=status_filter)
    return ApiSuccessResponse(
        data=AdminVerificationRequestListResponse(
            items=[
                AdminVerificationRequestItem(
                    verification_request_id=vr.id,
                    passport_id=vr.passport_id,
                    material_name=(
                        vr.passport.material_name if vr.passport else str(vr.passport_id)
                    ),
                    lab_id=vr.lab_id,
                    requested_tests=list(vr.requested_tests),
                    status=vr.status,
                    created_at=vr.created_at,
                )
                for vr in items
            ],
            total=len(items),
        )
    )


@router.get(
    "/admin/audit-logs",
    response_model=ApiSuccessResponse[AuditLogListResponse],
)
def read_audit_logs(
    current_user: CurrentUser,
    db: DatabaseSession,
    resource_type: Annotated[str | None, Query(min_length=1, max_length=100)] = None,
    organisation_id: UUID | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 50,
) -> ApiSuccessResponse[AuditLogListResponse]:
    """Read a filtered page of administrative audit events."""

    require_platform_admin(current_user)
    audit_logs, total = list_audit_events(
        db,
        resource_type=resource_type,
        organisation_id=organisation_id,
        page=page,
        page_size=page_size,
    )
    return ApiSuccessResponse(
        data=AuditLogListResponse(
            items=[_audit_response(audit_log) for audit_log in audit_logs],
            total=total,
        )
    )
