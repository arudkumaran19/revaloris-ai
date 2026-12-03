
"""Buyer Requirement API endpoints."""

from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.buyer_requirement import BuyerRequirement
from app.schemas.common import ApiSuccessResponse
from app.schemas.requirement import (
    RequirementCreateRequest,
    RequirementCreateResponse,
    RequirementListResponse,
    RequirementResponse,
)
from app.security.current_user import CurrentUser
from app.services.requirement_service import (
    create_requirement,
    list_requirements,
)

router = APIRouter(prefix="/requirements", tags=["requirements"])

DatabaseSession = Annotated[Session, Depends(get_db)]


def _requirement_response(
    requirement: BuyerRequirement,
) -> RequirementResponse:
    """Convert a buyer requirement ORM model into its API response."""

    return RequirementResponse(
        requirement_id=requirement.id,
        category_code=requirement.category.code,
        intended_application=requirement.intended_application,
        required_quantity=requirement.required_quantity,
        quantity_unit=requirement.quantity_unit,
        availability_frequency=requirement.availability_frequency,
        specifications=requirement.specifications,
        conventional_unit_cost=requirement.conventional_unit_cost,
        budget_per_unit=requirement.budget_per_unit,
        currency=requirement.currency,
        preferred_location=requirement.preferred_location,
        preferred_district=requirement.preferred_district,
        status=requirement.status,
    )


@router.post(
    "",
    response_model=ApiSuccessResponse[RequirementCreateResponse],
    status_code=status.HTTP_201_CREATED,
)
def create_requirement_endpoint(
    request: RequirementCreateRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[RequirementCreateResponse]:
    """Create a requirement for the authenticated buyer business."""

    requirement = create_requirement(db, current_user, request)

    result = RequirementCreateResponse(
        requirement_id=requirement.id,
        status=requirement.status,
    )

    return ApiSuccessResponse(data=result)


@router.get(
    "",
    response_model=ApiSuccessResponse[RequirementListResponse],
)
def read_requirements(
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[RequirementListResponse]:
    """List requirements belonging to the authenticated buyer business."""

    requirements = list_requirements(db, current_user.id)

    result = RequirementListResponse(
        items=[
            _requirement_response(requirement)
            for requirement in requirements
        ]
    )

    return ApiSuccessResponse(data=result)
