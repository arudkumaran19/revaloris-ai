
"""Business logic and ownership enforcement for buyer requirements."""

from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database.enums import (
    BusinessVerificationStatus,
    MembershipRole,
    MembershipStatus,
    RequirementStatus,
)
from app.models.business import Business
from app.models.business_member import BusinessMember
from app.models.buyer_requirement import BuyerRequirement
from app.models.material_category import MaterialCategory
from app.models.user import User
from app.schemas.requirement import RequirementCreateRequest


def _get_buyer_business(db: Session, user_id: UUID) -> Business:
    """Resolve the authenticated user's eligible buyer business."""

    eligible_statuses = {
        BusinessVerificationStatus.PENDING_VERIFICATION.value,
        BusinessVerificationStatus.ACTIVE.value,
    }

    memberships = db.execute(
        select(BusinessMember, Business)
        .join(Business, Business.id == BusinessMember.business_id)
        .where(
            BusinessMember.user_id == user_id,
            BusinessMember.role == MembershipRole.BUYER.value,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
            Business.verification_status.in_(eligible_statuses),
        )
    ).all()

    if not memberships:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="An eligible active buyer business membership is required",
        )

    if len(memberships) > 1:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Multiple eligible buyer businesses found; business selection is required",
        )

    return memberships[0][1]


def create_requirement(
    db: Session,
    current_user: User,
    request: RequirementCreateRequest,
) -> BuyerRequirement:
    """Create a requirement owned by the authenticated buyer business."""

    business = _get_buyer_business(db, current_user.id)

    if request.status not in {
        RequirementStatus.DRAFT,
        RequirementStatus.ACTIVE,
    }:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="A requirement must start as DRAFT or ACTIVE",
        )

    if (
        request.status == RequirementStatus.ACTIVE
        and business.verification_status
        != BusinessVerificationStatus.ACTIVE.value
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "BUSINESS_NOT_VERIFIED",
                "message": "The buyer business must be ACTIVE to publish a requirement",
            },
        )

    category = db.scalar(
        select(MaterialCategory).where(
            MaterialCategory.code == request.category_code,
            MaterialCategory.is_active.is_(True),
        )
    )

    if category is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid or inactive material category",
        )

    requirement = BuyerRequirement(
        buyer_business_id=business.id,
        category_id=category.id,
        intended_application=request.intended_application,
        required_quantity=request.required_quantity,
        quantity_unit=request.quantity_unit.value,
        availability_frequency=(
            request.availability_frequency.value
            if request.availability_frequency
            else None
        ),
        specifications=request.specifications,
        conventional_unit_cost=request.conventional_unit_cost,
        budget_per_unit=request.budget_per_unit,
        currency=request.currency,
        preferred_location=request.preferred_location,
        preferred_district=request.preferred_district,
        status=request.status.value,
    )

    try:
        db.add(requirement)
        db.commit()
        db.refresh(requirement)
        return requirement
    except Exception:
        db.rollback()
        raise


def list_requirements(
    db: Session,
    user_id: UUID,
) -> list[BuyerRequirement]:
    """List requirements belonging only to the authenticated buyer business."""

    business = _get_buyer_business(db, user_id)

    statement = (
        select(BuyerRequirement)
        .where(BuyerRequirement.buyer_business_id == business.id)
        .options(selectinload(BuyerRequirement.category))
        .order_by(BuyerRequirement.created_at.desc())
    )

    return list(db.scalars(statement).all())
