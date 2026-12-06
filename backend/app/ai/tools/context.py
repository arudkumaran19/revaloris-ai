"""Server-side ActorContext builder from authenticated user and memberships."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.schemas import ActorContext
from app.database.enums import MembershipRole, MembershipStatus, PlatformRole
from app.models.business_member import BusinessMember
from app.models.user import User


def build_actor_context(db: Session, user: User) -> ActorContext:
    """Build an immutable ActorContext strictly from server-side DB state."""
    memberships = db.execute(
        select(BusinessMember.business_id, BusinessMember.role).where(
            BusinessMember.user_id == user.id,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
        )
    ).all()

    supplier_ids = frozenset(
        business_id for business_id, role in memberships if role == MembershipRole.SUPPLIER.value
    )
    buyer_ids = frozenset(
        business_id for business_id, role in memberships if role == MembershipRole.BUYER.value
    )
    lab_ids = frozenset(
        business_id for business_id, role in memberships if role == MembershipRole.LABORATORY.value
    )

    platform_role = PlatformRole(user.platform_role) if user.platform_role else None
    return ActorContext(
        user_id=user.id,
        platform_role=platform_role,
        supplier_business_ids=supplier_ids,
        buyer_business_ids=buyer_ids,
        lab_business_ids=lab_ids,
    )
