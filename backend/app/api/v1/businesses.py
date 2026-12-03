
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.business import Business
from app.schemas.business import (
    BusinessCreateRequest,
    BusinessCreateResponse,
    BusinessListResponse,
    BusinessResponse,
)
from app.schemas.common import ApiSuccessResponse
from app.security.current_user import CurrentUser
from app.services.business_service import (
    get_user_businesses,
    register_business,
)

router = APIRouter(prefix="/businesses", tags=["businesses"])

DatabaseSession = Annotated[Session, Depends(get_db)]


@router.post(
    "",
    response_model=ApiSuccessResponse[BusinessCreateResponse],
    status_code=status.HTTP_201_CREATED,
)
def create_business(
    request: BusinessCreateRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[BusinessCreateResponse]:
    """Register a business and create the creator's membership."""

    business: Business = register_business(db, current_user, request)

    result = BusinessCreateResponse(
        business_id=UUID(str(business.id)),
        verification_status=business.verification_status,
    )

    return ApiSuccessResponse(data=result)


@router.get(
    "/me",
    response_model=ApiSuccessResponse[BusinessListResponse],
)
def read_my_businesses(
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[BusinessListResponse]:
    """Return businesses belonging to the authenticated user."""

    businesses = get_user_businesses(db, current_user)

    result = BusinessListResponse(
        businesses=[
            BusinessResponse(
                business_id=business.id,
                legal_name=business.legal_name,
                registration_number=business.registration_number,
                industry_category=business.industry_category,
                business_type=business.business_type,
                business_roles=business.business_roles,
                address=business.address,
                district=business.district,
                contact_email=business.contact_email,
                contact_number=business.contact_number,
                representative_name=business.representative_name,
                verification_status=business.verification_status,
            )
            for business in businesses
        ]
    )

    return ApiSuccessResponse(data=result)
