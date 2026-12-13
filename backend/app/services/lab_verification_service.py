"""Laboratory profile, assignment, and result workflows."""

import re
from datetime import UTC, datetime
from typing import NoReturn
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, selectinload

from app.database.enums import (
    BusinessVerificationStatus,
    EvidenceType,
    LabVerificationStatus,
    MembershipRole,
    MembershipStatus,
    ProvenanceSourceType,
    SampleStatus,
    VerificationRequestStatus,
    VerificationStatus,
)
from app.models.business import Business
from app.models.business_member import BusinessMember
from app.models.enquiry import Enquiry
from app.models.lab_profile import LabProfile
from app.models.lab_test_result import LabTestResult
from app.models.material_attribute import MaterialAttribute
from app.models.material_category import MaterialCategory
from app.models.material_evidence import MaterialEvidence
from app.models.material_passport import MaterialPassport
from app.models.sample import Sample
from app.models.user import User
from app.models.verification_request import VerificationRequest
from app.schemas.lab import (
    LabProfileCreateRequest,
    LabProfileVerificationRequest,
    LabRecommendationItem,
    LabResultsSubmissionRequest,
    LabScopeEntry,
    VerificationRequestCreateRequest,
)
from app.security.authorization import require_platform_admin
from app.services.audit_service import write_audit_event


def _raise_not_found() -> NoReturn:
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Resource not found",
    )


def _raise_permission_denied(message: str) -> NoReturn:
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail=message,
    )


def _raise_invalid_transition(message: str) -> NoReturn:
    raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={
            "code": "INVALID_STATE_TRANSITION",
            "message": message,
        },
    )


def _raise_invalid_attribute(message: str) -> NoReturn:
    raise HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        detail={
            "code": "INVALID_ATTRIBUTE",
            "message": message,
        },
    )


def _normalize_attribute_key(value: str) -> str:
    return re.sub(r"[\s_-]+", "_", value.strip()).casefold()


def _scope_entries(profile: LabProfile) -> list[LabScopeEntry]:
    return [LabScopeEntry.model_validate(entry) for entry in profile.approved_scope]


def _validate_test_scope(
    profile: LabProfile,
    category_code: str,
    attribute_names: list[str],
    methods_by_attribute: dict[str, str] | None = None,
) -> None:
    entries = _scope_entries(profile)
    for attribute_name in attribute_names:
        normalized_attr = _normalize_attribute_key(attribute_name)
        matching_entries = [
            entry
            for entry in entries
            if _normalize_attribute_key(entry.attribute_name) == normalized_attr
            and any(code.casefold() == category_code.casefold() for code in entry.category_codes)
        ]
        if not matching_entries:
            _raise_invalid_attribute(
                f"The approved lab scope does not include '{attribute_name}' for "
                f"category '{category_code}'."
            )
        if methods_by_attribute is not None:
            method = methods_by_attribute[attribute_name]
            if not any(
                method.casefold() == approved_method.casefold()
                for entry in matching_entries
                for approved_method in entry.methods
            ):
                _raise_invalid_attribute(
                    f"Method '{method}' is not approved for '{attribute_name}'."
                )


def create_lab_profile(
    db: Session,
    current_user: User,
    request: LabProfileCreateRequest,
) -> LabProfile:
    """Register a proposed scope for one active laboratory membership."""

    memberships = db.scalars(
        select(BusinessMember).where(
            BusinessMember.user_id == current_user.id,
            BusinessMember.role == MembershipRole.LABORATORY.value,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
        )
    ).all()
    if not memberships:
        _raise_permission_denied("An active LABORATORY membership is required.")
    if request.business_id is not None:
        selected = next(
            (m for m in memberships if m.business_id == request.business_id),
            None,
        )
        if selected is None:
            _raise_permission_denied(
                "An active LABORATORY membership is required for the selected business."
            )
        business_id = selected.business_id
    elif len(memberships) != 1:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Select a single laboratory business before registering a profile.",
        )
    else:
        business_id = memberships[0].business_id
    if db.scalar(select(LabProfile.id).where(LabProfile.business_id == business_id)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A laboratory profile already exists for this business.",
        )

    requested_categories = {
        category_code for entry in request.approved_scope for category_code in entry.category_codes
    }
    active_categories = set(
        db.scalars(
            select(MaterialCategory.code).where(
                MaterialCategory.code.in_(requested_categories),
                MaterialCategory.is_active.is_(True),
            )
        ).all()
    )
    if active_categories != requested_categories:
        _raise_invalid_attribute("Approved scope contains an unknown or inactive category.")

    profile = LabProfile(
        business_id=business_id,
        accreditation_reference=request.accreditation_reference,
        approved_scope=[entry.model_dump(mode="json") for entry in request.approved_scope],
        verification_status=LabVerificationStatus.PENDING_VERIFICATION.value,
    )
    try:
        db.add(profile)
        db.commit()
        db.refresh(profile)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A laboratory profile already exists for this business.",
        ) from exc
    except SQLAlchemyError:
        db.rollback()
        raise

    return profile


def verify_lab_profile(
    db: Session,
    current_user: User,
    lab_id: UUID,
    request: LabProfileVerificationRequest,
) -> LabProfile:
    """Apply and audit an administrator's documented lab profile decision."""

    require_platform_admin(current_user)

    profile = db.scalar(select(LabProfile).where(LabProfile.id == lab_id).with_for_update())
    if profile is None:
        _raise_not_found()
    if profile.verification_status == request.verification_status.value:
        _raise_invalid_transition("The laboratory profile already has this status.")

    previous_status = profile.verification_status
    profile.verification_status = request.verification_status.value
    write_audit_event(
        db,
        actor_id=current_user.id,
        organisation_id=profile.business_id,
        action="LAB_PROFILE_STATUS_CHANGED",
        resource_type="lab_profile",
        resource_id=profile.id,
        metadata={
            "previous_status": previous_status,
            "verification_status": request.verification_status.value,
            "reason": request.reason,
        },
    )
    try:
        db.commit()
        db.refresh(profile)
    except SQLAlchemyError:
        db.rollback()
        raise
    return profile


def create_verification_request(
    db: Session,
    current_user: User,
    request: VerificationRequestCreateRequest,
) -> VerificationRequest:
    """Create a passport test request and associate its unique received sample."""

    passport = db.scalar(
        select(MaterialPassport)
        .where(MaterialPassport.id == request.passport_id)
        .options(selectinload(MaterialPassport.category))
    )
    if passport is None:
        _raise_not_found()

    enquiry: Enquiry | None = None
    if request.enquiry_id is not None:
        enquiry = db.scalar(
            select(Enquiry)
            .where(Enquiry.id == request.enquiry_id)
            .options(selectinload(Enquiry.match))
        )
        if (
            enquiry is None
            or enquiry.match is None
            or enquiry.match.passport_id != passport.id
            or enquiry.supplier_business_id != passport.supplier_business_id
        ):
            _raise_not_found()

    supplier_membership = db.scalar(
        select(BusinessMember.id).where(
            BusinessMember.business_id == passport.supplier_business_id,
            BusinessMember.user_id == current_user.id,
            BusinessMember.role == MembershipRole.SUPPLIER.value,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
        )
    )
    buyer_membership = None
    if enquiry is not None:
        buyer_membership = db.scalar(
            select(BusinessMember.id).where(
                BusinessMember.business_id == enquiry.buyer_business_id,
                BusinessMember.user_id == current_user.id,
                BusinessMember.role == MembershipRole.BUYER.value,
                BusinessMember.status == MembershipStatus.ACTIVE.value,
            )
        )
    if supplier_membership is None and buyer_membership is None:
        _raise_not_found()

    lab_profile: LabProfile | None = None
    if request.lab_id is not None:
        lab_profile = db.scalar(
            select(LabProfile).where(LabProfile.id == request.lab_id).with_for_update()
        )
        if lab_profile is None:
            _raise_not_found()
        if lab_profile.verification_status != LabVerificationStatus.APPROVED.value:
            _raise_permission_denied("The target laboratory profile is not APPROVED.")
        _validate_test_scope(
            lab_profile,
            passport.category.code,
            request.requested_tests,
        )

    sample: Sample | None = None
    if enquiry is not None:
        samples = db.scalars(
            select(Sample)
            .where(
                Sample.enquiry_id == enquiry.id,
                Sample.status == SampleStatus.RECEIVED.value,
                Sample.verification_request_id.is_(None),
            )
            .with_for_update()
        ).all()
        if len(samples) != 1:
            _raise_invalid_transition(
                "An enquiry must have exactly one unassigned RECEIVED sample "
                "for laboratory verification."
            )
        sample = samples[0]

    status_value = (
        VerificationRequestStatus.ASSIGNED.value
        if lab_profile is not None
        else VerificationRequestStatus.REQUESTED.value
    )
    assigned_at = datetime.now(UTC) if lab_profile is not None else None
    verification_request = VerificationRequest(
        passport_id=passport.id,
        lab_id=lab_profile.id if lab_profile is not None else None,
        enquiry_id=enquiry.id if enquiry is not None else None,
        requested_by=current_user.id,
        requested_tests=request.requested_tests,
        status=status_value,
        assigned_at=assigned_at,
    )
    requester_business_id = (
        enquiry.buyer_business_id
        if buyer_membership is not None and enquiry is not None
        else passport.supplier_business_id
    )
    try:
        db.add(verification_request)
        db.flush()
        if sample is not None:
            sample.verification_request_id = verification_request.id
        write_audit_event(
            db,
            actor_id=current_user.id,
            organisation_id=requester_business_id,
            action="LAB_VERIFICATION_REQUEST_CREATED",
            resource_type="verification_request",
            resource_id=verification_request.id,
            metadata={
                "requested_test_count": len(request.requested_tests),
                "assigned": lab_profile is not None,
            },
        )
        db.commit()
        db.refresh(verification_request)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The verification request conflicts with an existing record.",
        ) from exc
    except SQLAlchemyError:
        db.rollback()
        raise

    return verification_request


def list_assigned_requests(
    db: Session,
    current_user: User,
) -> list[VerificationRequest]:
    """List only requests assigned to an approved lab the caller belongs to."""

    lab_ids = db.scalars(
        select(LabProfile.id)
        .join(BusinessMember, BusinessMember.business_id == LabProfile.business_id)
        .where(
            BusinessMember.user_id == current_user.id,
            BusinessMember.role == MembershipRole.LABORATORY.value,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
            LabProfile.verification_status == LabVerificationStatus.APPROVED.value,
        )
    ).all()
    if not lab_ids:
        _raise_permission_denied("An active membership in an APPROVED laboratory is required.")

    return list(
        db.scalars(
            select(VerificationRequest)
            .where(VerificationRequest.lab_id.in_(lab_ids))
            .order_by(VerificationRequest.created_at.desc(), VerificationRequest.id)
        ).all()
    )


def assign_verification_request(
    db: Session,
    current_user: User,
    verification_request_id: UUID,
    lab_id: UUID,
) -> VerificationRequest:
    """Assign a requested test to an approved lab under platform administration."""

    require_platform_admin(current_user)

    verification_request = db.scalar(
        select(VerificationRequest)
        .where(VerificationRequest.id == verification_request_id)
        .with_for_update()
    )
    if verification_request is None:
        _raise_not_found()
    if verification_request.status != VerificationRequestStatus.REQUESTED.value:
        _raise_invalid_transition("Only REQUESTED verification requests can be assigned.")

    lab_profile = db.scalar(select(LabProfile).where(LabProfile.id == lab_id).with_for_update())
    if lab_profile is None:
        _raise_not_found()
    if lab_profile.verification_status != LabVerificationStatus.APPROVED.value:
        _raise_permission_denied("The target laboratory profile is not APPROVED.")

    passport = db.scalar(
        select(MaterialPassport)
        .where(MaterialPassport.id == verification_request.passport_id)
        .options(selectinload(MaterialPassport.category))
    )
    if passport is None:
        _raise_not_found()
    _validate_test_scope(
        lab_profile,
        passport.category.code,
        verification_request.requested_tests,
    )

    verification_request.lab_id = lab_profile.id
    verification_request.status = VerificationRequestStatus.ASSIGNED.value
    verification_request.assigned_at = datetime.now(UTC)
    write_audit_event(
        db,
        actor_id=current_user.id,
        organisation_id=lab_profile.business_id,
        action="LAB_VERIFICATION_REQUEST_ASSIGNED",
        resource_type="verification_request",
        resource_id=verification_request.id,
        metadata={"lab_id": str(lab_profile.id)},
    )
    try:
        db.commit()
        db.refresh(verification_request)
    except SQLAlchemyError:
        db.rollback()
        raise
    return verification_request


def _get_assigned_request(
    db: Session,
    current_user: User,
    verification_request_id: UUID,
) -> tuple[VerificationRequest, LabProfile]:
    verification_request = db.scalar(
        select(VerificationRequest)
        .where(VerificationRequest.id == verification_request_id)
        .with_for_update()
    )
    if verification_request is None or verification_request.lab_id is None:
        _raise_not_found()

    lab_profile = db.scalar(select(LabProfile).where(LabProfile.id == verification_request.lab_id))
    if lab_profile is None:
        _raise_not_found()
    membership_id = db.scalar(
        select(BusinessMember.id).where(
            BusinessMember.business_id == lab_profile.business_id,
            BusinessMember.user_id == current_user.id,
            BusinessMember.role == MembershipRole.LABORATORY.value,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
        )
    )
    if membership_id is None:
        _raise_not_found()
    if lab_profile.verification_status != LabVerificationStatus.APPROVED.value:
        _raise_permission_denied("The assigned laboratory profile is not APPROVED.")

    return verification_request, lab_profile


def acknowledge_sample_receipt(
    db: Session,
    current_user: User,
    verification_request_id: UUID,
    received_at: datetime | None,
) -> VerificationRequest:
    """Record receipt by the laboratory assigned to the request."""

    verification_request, lab_profile = _get_assigned_request(
        db,
        current_user,
        verification_request_id,
    )
    if verification_request.status != VerificationRequestStatus.ASSIGNED.value:
        _raise_invalid_transition("Only ASSIGNED requests can record lab sample receipt.")

    verification_request.status = VerificationRequestStatus.SAMPLE_RECEIVED.value
    verification_request.sample_received_at = received_at or datetime.now(UTC)
    write_audit_event(
        db,
        actor_id=current_user.id,
        organisation_id=lab_profile.business_id,
        action="LAB_SAMPLE_RECEIVED",
        resource_type="verification_request",
        resource_id=verification_request.id,
        metadata={},
    )
    try:
        db.commit()
        db.refresh(verification_request)
    except SQLAlchemyError:
        db.rollback()
        raise
    return verification_request


def start_testing(
    db: Session,
    current_user: User,
    verification_request_id: UUID,
) -> VerificationRequest:
    """Move a received sample into testing under its assigned lab."""

    verification_request, lab_profile = _get_assigned_request(
        db,
        current_user,
        verification_request_id,
    )
    if verification_request.status != VerificationRequestStatus.SAMPLE_RECEIVED.value:
        _raise_invalid_transition("Only SAMPLE_RECEIVED requests can enter testing.")

    verification_request.status = VerificationRequestStatus.IN_TESTING.value
    write_audit_event(
        db,
        actor_id=current_user.id,
        organisation_id=lab_profile.business_id,
        action="LAB_TESTING_STARTED",
        resource_type="verification_request",
        resource_id=verification_request.id,
        metadata={},
    )
    try:
        db.commit()
        db.refresh(verification_request)
    except SQLAlchemyError:
        db.rollback()
        raise
    return verification_request


def submit_lab_results(
    db: Session,
    current_user: User,
    verification_request_id: UUID,
    request: LabResultsSubmissionRequest,
) -> tuple[VerificationRequest, list[LabTestResult]]:
    """Append scoped results and publish corresponding lab-verified attributes."""

    verification_request, lab_profile = _get_assigned_request(
        db,
        current_user,
        verification_request_id,
    )
    if verification_request.status != VerificationRequestStatus.IN_TESTING.value:
        _raise_invalid_transition("Only IN_TESTING requests can submit results.")

    passport = db.scalar(
        select(MaterialPassport)
        .where(MaterialPassport.id == verification_request.passport_id)
        .options(selectinload(MaterialPassport.category))
        .with_for_update()
    )
    if passport is None:
        _raise_not_found()

    requested_tests = {
        _normalize_attribute_key(attribute_name)
        for attribute_name in verification_request.requested_tests
    }
    result_names = [result.attribute_name for result in request.results]
    for result in request.results:
        if _normalize_attribute_key(result.attribute_name) not in requested_tests:
            _raise_invalid_attribute(
                f"'{result.attribute_name}' was not included in the requested tests."
            )
    _validate_test_scope(
        lab_profile,
        passport.category.code,
        result_names,
        {result.attribute_name: result.method for result in request.results},
    )

    report_path = request.report_path
    if not report_path:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "code": "INVALID_EVIDENCE",
                "message": (
                    "A registered private LAB_CERTIFICATE report_path is required "
                    "when submitting lab results."
                ),
            },
        )
    evidence_id = db.scalar(
        select(MaterialEvidence.id)
        .join(BusinessMember, BusinessMember.user_id == MaterialEvidence.uploaded_by)
        .where(
            MaterialEvidence.passport_id == passport.id,
            MaterialEvidence.file_path == report_path,
            MaterialEvidence.evidence_type == EvidenceType.LAB_CERTIFICATE.value,
            BusinessMember.business_id == lab_profile.business_id,
            BusinessMember.role == MembershipRole.LABORATORY.value,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
        )
    )
    if evidence_id is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "code": "INVALID_EVIDENCE",
                "message": (
                    "report_path must reference a registered private LAB_CERTIFICATE "
                    "uploaded by an active member of the assigned laboratory."
                ),
            },
        )

    normalized_names = [name.casefold() for name in result_names]
    existing_results = db.scalar(
        select(LabTestResult.id)
        .where(
            LabTestResult.verification_request_id == verification_request.id,
            func.lower(LabTestResult.attribute_name).in_(normalized_names),
        )
        .limit(1)
    )
    if existing_results is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A result for one of these attributes already exists.",
        )

    results = [
        LabTestResult(
            verification_request_id=verification_request.id,
            attribute_name=result.attribute_name,
            result_value=result.result_value,
            result_text=result.result_text,
            unit=result.unit.value if result.unit is not None else None,
            method=result.method,
            test_date=result.test_date,
            report_path=report_path,
            submitted_by=current_user.id,
        )
        for result in request.results
    ]
    attributes = [
        MaterialAttribute(
            passport_id=passport.id,
            attribute_name=result.attribute_name,
            numeric_value=result.result_value,
            text_value=result.result_text,
            unit=result.unit.value if result.unit is not None else None,
            source_type=ProvenanceSourceType.LAB_SUBMITTED.value,
            measurement_method=result.method,
            verification_status=VerificationStatus.LAB_VERIFIED.value,
            measured_at=datetime.combine(result.test_date, datetime.min.time(), UTC),
        )
        for result in request.results
    ]
    sample = db.scalar(
        select(Sample)
        .where(Sample.verification_request_id == verification_request.id)
        .with_for_update()
    )
    if sample is not None and sample.status != SampleStatus.RECEIVED.value:
        _raise_invalid_transition("The associated sample must be RECEIVED before testing.")
    if sample is not None:
        sample.status = SampleStatus.TESTED.value

    verification_request.status = VerificationRequestStatus.RESULTS_SUBMITTED.value
    passport.verification_status = VerificationStatus.LAB_VERIFIED.value
    db.add_all([*results, *attributes])
    write_audit_event(
        db,
        actor_id=current_user.id,
        organisation_id=lab_profile.business_id,
        action="LAB_RESULTS_SUBMITTED",
        resource_type="verification_request",
        resource_id=verification_request.id,
        metadata={
            "result_count": len(results),
            "report_attached": report_path is not None,
        },
    )
    try:
        db.flush()
        db.commit()
        db.refresh(verification_request)
        for stored_result in results:
            db.refresh(stored_result)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A conflicting result already exists for this verification request.",
        ) from exc
    except SQLAlchemyError:
        db.rollback()
        raise

    return verification_request, results


def recommend_labs_for_attributes(
    db: Session,
    *,
    category_code: str,
    attributes: list[str],
) -> list[LabRecommendationItem]:
    """Recommend approved active labs covering requested category and attributes."""
    profiles = db.scalars(
        select(LabProfile)
        .join(Business, Business.id == LabProfile.business_id)
        .where(
            LabProfile.verification_status == LabVerificationStatus.APPROVED.value,
            Business.verification_status == BusinessVerificationStatus.ACTIVE.value,
        )
        .options(selectinload(LabProfile.business))
    ).all()

    normalized_requested = [
        (attr.strip(), _normalize_attribute_key(attr)) for attr in attributes if attr.strip()
    ]
    recommendations: list[LabRecommendationItem] = []
    for profile in profiles:
        entries = _scope_entries(profile)
        matched: list[str] = []
        uncovered: list[str] = []
        methods_by_attr: dict[str, list[str]] = {}
        for original_attr, norm_attr in normalized_requested:
            matching_entries = [
                entry
                for entry in entries
                if _normalize_attribute_key(entry.attribute_name) == norm_attr
                and any(
                    code.casefold() == category_code.casefold() for code in entry.category_codes
                )
            ]
            if matching_entries:
                matched.append(original_attr)
                methods_by_attr[original_attr] = sorted(
                    {m for entry in matching_entries for m in entry.methods}
                )
            else:
                uncovered.append(original_attr)
        if matched:
            recommendations.append(
                LabRecommendationItem(
                    lab_id=profile.id,
                    business_id=profile.business_id,
                    legal_name=(
                        profile.business.legal_name
                        if profile.business
                        else str(profile.business_id)
                    ),
                    accreditation_reference=profile.accreditation_reference,
                    matched_attributes=matched,
                    methods_by_attribute=methods_by_attr,
                    uncovered_attributes=uncovered,
                )
            )

    recommendations.sort(key=lambda item: (-len(item.matched_attributes), item.legal_name))
    return recommendations
