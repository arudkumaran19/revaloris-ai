"""Business-level authorization dependencies."""

from collections.abc import Callable
from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.enums import MembershipRole, MembershipStatus
from app.database.session import get_db
from app.models.business_member import BusinessMember
from app.security.current_user import CurrentUser

DatabaseSession = Annotated[Session, Depends(get_db)]


def get_active_business_membership(
    business_id: UUID,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> BusinessMember:
    """Require an active membership in the requested business."""

    statement = select(BusinessMember).where(
        BusinessMember.business_id == business_id,
        BusinessMember.user_id == current_user.id,
        BusinessMember.status == MembershipStatus.ACTIVE.value,
    )

    membership = db.scalar(statement)

    if membership is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Active business membership required",
        )

    return membership


ActiveBusinessMembership = Annotated[
    BusinessMember,
    Depends(get_active_business_membership),
]


def require_business_roles(
    *allowed_roles: MembershipRole,
) -> Callable[..., BusinessMember]:
    """Require an active membership with one of the specified roles."""

    if not allowed_roles:
        raise ValueError("At least one allowed business role is required")

    allowed_role_values = {role.value for role in allowed_roles}

    def check_business_role(
        membership: ActiveBusinessMembership,
    ) -> BusinessMember:
        if membership.role not in allowed_role_values:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your business membership does not have the required role",
            )

        return membership

    return check_business_role
