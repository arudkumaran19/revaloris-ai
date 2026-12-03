
"""Material category API endpoints."""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.category import CategoryListResponse, CategoryResponse
from app.schemas.common import ApiSuccessResponse
from app.security.current_user import CurrentUser
from app.services.category_service import list_active_categories

router = APIRouter(prefix="/categories", tags=["categories"])

DatabaseSession = Annotated[Session, Depends(get_db)]


@router.get(
    "",
    response_model=ApiSuccessResponse[CategoryListResponse],
)
def read_categories(
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[CategoryListResponse]:
    """Return all active material categories."""

    categories = list_active_categories(db)

    result = CategoryListResponse(
        categories=[
            CategoryResponse.model_validate(category)
            for category in categories
        ]
    )

    return ApiSuccessResponse(data=result)
