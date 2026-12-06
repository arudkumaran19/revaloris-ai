"""Operational dashboard and circular impact analytics endpoints."""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.analytics import DashboardAnalyticsResponse, ImpactAnalyticsResponse
from app.schemas.common import ApiSuccessResponse
from app.security.current_user import CurrentUser
from app.services.analytics_service import get_dashboard_analytics, get_impact_analytics

router = APIRouter(prefix="/analytics", tags=["analytics"])

DatabaseSession = Annotated[Session, Depends(get_db)]


@router.get(
    "/dashboard",
    response_model=ApiSuccessResponse[DashboardAnalyticsResponse],
)
def read_dashboard_analytics(
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[DashboardAnalyticsResponse]:
    """Return role-scoped operational counts and savings estimates."""
    return ApiSuccessResponse(data=get_dashboard_analytics(db, current_user))


@router.get(
    "/impact",
    response_model=ApiSuccessResponse[ImpactAnalyticsResponse],
)
def read_impact_analytics(
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[ImpactAnalyticsResponse]:
    """Return registered, matched, completed exchange, and baseline-supported diversion sums."""
    return ApiSuccessResponse(data=get_impact_analytics(db, current_user))
