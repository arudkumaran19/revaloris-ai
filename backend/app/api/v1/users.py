from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.common import ApiSuccessResponse
from app.schemas.user import MembershipResponse, UserProfileResponse
from app.security.current_user import CurrentUser
from app.services.user_service import get_user_profile

router = APIRouter(prefix="/users", tags=["users"])

DatabaseSession = Annotated[Session, Depends(get_db)]


@router.get(
    "/me",
    response_model=ApiSuccessResponse[UserProfileResponse],
)
def read_current_user(
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[UserProfileResponse]:
    """Return the authenticated user's profile and business memberships."""

    user = get_user_profile(db, current_user)

    memberships = [
        MembershipResponse(
            business_id=membership.business_id,
            business_name=membership.business.legal_name,
            role=membership.role,
            status=membership.status,
        )
        for membership in user.memberships
    ]

    profile = UserProfileResponse(
        user_id=user.id,
        email=user.email,
        full_name=user.full_name,
        platform_role=user.platform_role,
        memberships=memberships,
    )

    return ApiSuccessResponse(data=profile)
