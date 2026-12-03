
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database.enums import (
    BusinessVerificationStatus,
    MembershipStatus,
)
from app.models.business import Business
from app.models.business_member import BusinessMember
from app.models.user import User
from app.schemas.business import BusinessCreateRequest


def register_business(
    db: Session,
    user: User,
    request: BusinessCreateRequest,
) -> Business:
    """Register a business and assign its creator's initial membership."""

    business = Business(
        legal_name=request.legal_name,
        registration_number=request.registration_number,
        industry_category=request.industry_category,
        business_type=request.business_type.value,
        business_roles=[role.value for role in request.business_roles],
        address=request.address,
        district=request.district,
        contact_email=str(request.contact_email),
        contact_number=request.contact_number,
        representative_name=request.representative_name,
        verification_status=BusinessVerificationStatus.PENDING_VERIFICATION.value,
    )

    try:
        db.add(business)
        db.flush()

        membership = BusinessMember(
            business_id=business.id,
            user_id=user.id,
            role=request.membership_role.value,
            status=MembershipStatus.ACTIVE.value,
        )

        db.add(membership)
        db.commit()
        db.refresh(business)

        return business

    except Exception:
        db.rollback()
        raise


def get_user_businesses(
    db: Session,
    user: User,
) -> list[Business]:
    """Return businesses where the user has an active membership."""

    statement = (
        select(Business)
        .join(BusinessMember, BusinessMember.business_id == Business.id)
        .where(
            BusinessMember.user_id == user.id,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
        )
        .options(selectinload(Business.memberships))
        .order_by(Business.legal_name)
    )

    return list(db.scalars(statement).all())
