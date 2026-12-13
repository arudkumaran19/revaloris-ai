"""Enquiry creation, retrieval, and organisation-level access enforcement."""

from decimal import Decimal
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, selectinload

from app.database.enums import (
    BusinessVerificationStatus,
    EnquiryStatus,
    ListingStatus,
    MatchEligibilityStatus,
    MembershipRole,
    MembershipStatus,
    SampleStatus,
)
from app.models.business import Business
from app.models.business_member import BusinessMember
from app.models.buyer_requirement import BuyerRequirement
from app.models.enquiry import Enquiry
from app.models.match import Match
from app.models.material_passport import MaterialPassport
from app.models.sample import Sample
from app.models.user import User
from app.schemas.enquiry import EnquiryCreateRequest, EnquiryStatusUpdateRequest

ENQUIRY_TRANSITIONS: dict[
    tuple[EnquiryStatus, EnquiryStatus],
    MembershipRole,
] = {
    (EnquiryStatus.SUBMITTED, EnquiryStatus.RECEIVED): MembershipRole.SUPPLIER,
    (EnquiryStatus.SUBMITTED, EnquiryStatus.UNDER_DISCUSSION): MembershipRole.SUPPLIER,
    (EnquiryStatus.SUBMITTED, EnquiryStatus.REJECTED): MembershipRole.SUPPLIER,
    (EnquiryStatus.SUBMITTED, EnquiryStatus.CANCELLED): MembershipRole.BUYER,
    (EnquiryStatus.RECEIVED, EnquiryStatus.UNDER_DISCUSSION): MembershipRole.SUPPLIER,
    (EnquiryStatus.RECEIVED, EnquiryStatus.ACCEPTED): MembershipRole.SUPPLIER,
    (EnquiryStatus.RECEIVED, EnquiryStatus.REJECTED): MembershipRole.SUPPLIER,
    (EnquiryStatus.UNDER_DISCUSSION, EnquiryStatus.ACCEPTED): MembershipRole.SUPPLIER,
    (EnquiryStatus.UNDER_DISCUSSION, EnquiryStatus.REJECTED): MembershipRole.SUPPLIER,
    (EnquiryStatus.UNDER_DISCUSSION, EnquiryStatus.CANCELLED): MembershipRole.BUYER,
    (EnquiryStatus.SAMPLE_REQUESTED, EnquiryStatus.TECHNICAL_REVIEW): MembershipRole.BUYER,
    (EnquiryStatus.SAMPLE_REQUESTED, EnquiryStatus.ACCEPTED): MembershipRole.BUYER,
    (EnquiryStatus.SAMPLE_REQUESTED, EnquiryStatus.REJECTED): MembershipRole.BUYER,
    (EnquiryStatus.SAMPLE_RECEIVED, EnquiryStatus.TECHNICAL_REVIEW): MembershipRole.BUYER,
    (EnquiryStatus.SAMPLE_RECEIVED, EnquiryStatus.ACCEPTED): MembershipRole.BUYER,
    (EnquiryStatus.SAMPLE_RECEIVED, EnquiryStatus.REJECTED): MembershipRole.BUYER,
}


def _to_base_quantity(quantity: Decimal, unit: str) -> tuple[str, Decimal] | None:
    families = {
        "KG": ("mass", Decimal("1")),
        "TONNE": ("mass", Decimal("1000")),
        "LITER": ("volume", Decimal("1")),
        "CUBIC_METER": ("volume", Decimal("1000")),
        "UNIT": ("count", Decimal("1")),
    }
    entry = families.get((unit or "").upper())
    if entry is None:
        return None
    family, factor = entry
    return family, Decimal(quantity) * factor


def _raise_business_not_verified() -> None:
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail={
            "code": "BUSINESS_NOT_VERIFIED",
            "message": "Both businesses must be ACTIVE to submit an enquiry.",
        },
    )


def create_enquiry(
    db: Session,
    current_user: User,
    request: EnquiryCreateRequest,
) -> Enquiry:
    """Create a SUBMITTED enquiry for the buyer owning the linked requirement."""

    match = db.scalar(
        select(Match)
        .where(Match.id == request.match_id)
        .options(
            selectinload(Match.passport).selectinload(MaterialPassport.supplier_business),
            selectinload(Match.requirement).selectinload(BuyerRequirement.buyer_business),
        )
    )
    if match is None or match.passport is None or match.requirement is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Match not found",
        )

    buyer_business = match.requirement.buyer_business
    supplier_business = match.passport.supplier_business
    if buyer_business is None or supplier_business is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Match not found",
        )

    membership_id = db.scalar(
        select(BusinessMember.id).where(
            BusinessMember.business_id == match.requirement.buyer_business_id,
            BusinessMember.user_id == current_user.id,
            BusinessMember.role == MembershipRole.BUYER.value,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
        )
    )
    if membership_id is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Match not found",
        )

    if (
        buyer_business.verification_status != BusinessVerificationStatus.ACTIVE.value
        or supplier_business.verification_status != BusinessVerificationStatus.ACTIVE.value
    ):
        _raise_business_not_verified()

    if (
        match.eligibility_status == MatchEligibilityStatus.INELIGIBLE.value
        or match.passport.listing_status != ListingStatus.PUBLISHED.value
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "MATCH_NOT_ELIGIBLE",
                "message": "An enquiry requires a non-ineligible match and a PUBLISHED listing.",
            },
        )

    match_created_at = getattr(match, "created_at", None)
    passport_updated_at = getattr(match.passport, "updated_at", None)
    req_updated_at = getattr(match.requirement, "updated_at", None)
    if match_created_at is not None and (
        (passport_updated_at is not None and passport_updated_at > match_created_at)
        or (req_updated_at is not None and req_updated_at > match_created_at)
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "STALE_MATCH",
                "message": (
                    "Match snapshot is stale after material or requirement updates; "
                    "recalculate matches before creating an enquiry."
                ),
            },
        )

    available_qty = getattr(match.passport, "available_quantity", None)
    available_unit = getattr(match.passport, "quantity_unit", None)
    if available_qty is not None and available_unit is not None:
        req_base = _to_base_quantity(request.requested_quantity, request.quantity_unit.value)
        avail_base = _to_base_quantity(Decimal(available_qty), available_unit)
        if req_base is not None and avail_base is not None and req_base[0] == avail_base[0]:
            if req_base[1] > avail_base[1]:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail={
                        "code": "VALIDATION_ERROR",
                        "message": "Requested quantity exceeds available listing quantity.",
                    },
                )

    enquiry = Enquiry(
        match_id=match.id,
        supplier_business_id=match.passport.supplier_business_id,
        buyer_business_id=match.requirement.buyer_business_id,
        requested_quantity=request.requested_quantity,
        quantity_unit=request.quantity_unit.value,
        proposed_price=request.proposed_price,
        currency=request.currency,
        status=EnquiryStatus.SUBMITTED.value,
    )

    try:
        db.add(enquiry)
        db.commit()
        db.refresh(enquiry)
    except SQLAlchemyError:
        db.rollback()
        raise

    return enquiry


def list_enquiries(
    db: Session,
    user_id: UUID,
) -> list[Enquiry]:
    """Return enquiries visible through the caller's active buyer/supplier roles."""

    memberships = db.execute(
        select(BusinessMember.business_id, BusinessMember.role).where(
            BusinessMember.user_id == user_id,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
            BusinessMember.role.in_((MembershipRole.BUYER.value, MembershipRole.SUPPLIER.value)),
        )
    ).all()
    buyer_business_ids = [
        business_id for business_id, role in memberships if role == MembershipRole.BUYER.value
    ]
    supplier_business_ids = [
        business_id for business_id, role in memberships if role == MembershipRole.SUPPLIER.value
    ]
    if not buyer_business_ids and not supplier_business_ids:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="An active BUYER or SUPPLIER membership is required.",
        )

    visibility_filters = []
    if buyer_business_ids:
        visibility_filters.append(Enquiry.buyer_business_id.in_(buyer_business_ids))
    if supplier_business_ids:
        visibility_filters.append(Enquiry.supplier_business_id.in_(supplier_business_ids))

    statement = (
        select(Enquiry)
        .where(or_(*visibility_filters))
        .order_by(Enquiry.created_at.desc(), Enquiry.id)
    )
    return list(db.scalars(statement).all())


def transition_enquiry(
    db: Session,
    current_user: User,
    enquiry_id: UUID,
    request: EnquiryStatusUpdateRequest,
) -> Enquiry:
    """Apply a transition explicitly allowed by the enquiry lifecycle contract."""

    enquiry = db.scalar(
        select(Enquiry)
        .where(Enquiry.id == enquiry_id)
        .options(selectinload(Enquiry.match).selectinload(Match.passport))
        .with_for_update()
    )
    if enquiry is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Enquiry not found",
        )

    memberships = db.scalars(
        select(BusinessMember).where(
            BusinessMember.business_id.in_(
                (enquiry.buyer_business_id, enquiry.supplier_business_id)
            ),
            BusinessMember.user_id == current_user.id,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
        )
    ).all()
    if not memberships:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Enquiry not found",
        )

    current_status = EnquiryStatus(enquiry.status)
    required_role = ENQUIRY_TRANSITIONS.get((current_status, request.status))
    if required_role is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "INVALID_STATE_TRANSITION",
                "message": f"Transition from {current_status.value} to "
                f"{request.status.value} is not allowed.",
            },
        )

    expected_business_id = (
        enquiry.buyer_business_id
        if required_role == MembershipRole.BUYER
        else enquiry.supplier_business_id
    )
    if not any(
        membership.business_id == expected_business_id and membership.role == required_role.value
        for membership in memberships
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="An active participating membership with the required role is required.",
        )

    if current_status == EnquiryStatus.SUBMITTED:
        business_statuses: dict[UUID, str] = {
            business_id: verification_status
            for business_id, verification_status in db.execute(
                select(Business.id, Business.verification_status).where(
                    Business.id.in_((enquiry.buyer_business_id, enquiry.supplier_business_id))
                )
            ).all()
        }
        if any(
            business_statuses.get(business_id) != BusinessVerificationStatus.ACTIVE.value
            for business_id in (
                enquiry.buyer_business_id,
                enquiry.supplier_business_id,
            )
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "BUSINESS_NOT_VERIFIED",
                    "message": "Both participating businesses must be ACTIVE.",
                },
            )
        if (
            enquiry.match is None
            or enquiry.match.passport is None
            or enquiry.match.passport.listing_status != ListingStatus.PUBLISHED.value
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={
                    "code": "INVALID_STATE_TRANSITION",
                    "message": "The material listing must remain PUBLISHED.",
                },
            )

    if (
        current_status
        in {
            EnquiryStatus.SAMPLE_REQUESTED,
            EnquiryStatus.SAMPLE_RECEIVED,
        }
        and db.scalar(
            select(Sample.id)
            .where(
                Sample.enquiry_id == enquiry.id,
                Sample.status.in_((SampleStatus.RECEIVED.value, SampleStatus.TESTED.value)),
            )
            .limit(1)
        )
        is None
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "INVALID_STATE_TRANSITION",
                "message": "A sample must be received or tested before buyer review.",
            },
        )

    if request.requested_quantity is not None:
        enquiry.requested_quantity = request.requested_quantity
    if "proposed_price" in request.model_fields_set:
        enquiry.proposed_price = request.proposed_price
    enquiry.status = request.status.value

    try:
        db.commit()
        db.refresh(enquiry)
    except SQLAlchemyError:
        db.rollback()
        raise

    return enquiry
