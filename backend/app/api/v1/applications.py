"""Curated application knowledge discovery endpoints."""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.ai.agents.application_agent import discover_grounded_applications
from app.ai.schemas import ApplicationDiscoveryResponse
from app.database.session import get_db
from app.schemas.common import ApiSuccessResponse
from app.security.authorization import require_platform_admin
from app.security.current_user import CurrentUser

router = APIRouter(prefix="/applications", tags=["applications"])

DatabaseSession = Annotated[Session, Depends(get_db)]


@router.get(
    "",
    response_model=ApiSuccessResponse[ApplicationDiscoveryResponse],
)
def list_applications(
    current_user: CurrentUser,
    db: DatabaseSession,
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
        db=db,
    )
    return ApiSuccessResponse(data=result)
