"""Curated application knowledge discovery endpoints."""

from fastapi import APIRouter

from app.ai.agents.application_agent import discover_grounded_applications
from app.ai.schemas import ApplicationDiscoveryResponse
from app.schemas.common import ApiSuccessResponse
from app.security.authorization import require_platform_admin
from app.security.current_user import CurrentUser

router = APIRouter(prefix="/applications", tags=["applications"])


@router.get(
    "",
    response_model=ApiSuccessResponse[ApplicationDiscoveryResponse],
)
def list_applications(
    current_user: CurrentUser,
    category_code: str | None = None,
    material: str | None = None,
    include_unverified: bool = False,
) -> ApiSuccessResponse[ApplicationDiscoveryResponse]:
    """Return curated application profiles restricted to source-grounded records by default."""
    if include_unverified:
        require_platform_admin(current_user)

    result = discover_grounded_applications(
        category_code=category_code,
        material=material,
        include_unverified=include_unverified,
    )
    return ApiSuccessResponse(data=result)
