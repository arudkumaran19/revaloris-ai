"""Circular value calculator endpoint."""

from fastapi import APIRouter

from app.schemas.common import ApiSuccessResponse
from app.schemas.value import ValueCalculationRequest, ValueCalculationResponse
from app.security.current_user import CurrentUser
from app.services.value_service import calculate_circular_value

router = APIRouter(tags=["value"])


@router.post(
    "/value/calculate",
    response_model=ApiSuccessResponse[ValueCalculationResponse],
)
def calculate_value(
    request: ValueCalculationRequest,
    _current_user: CurrentUser,
) -> ApiSuccessResponse[ValueCalculationResponse]:
    """Return a deterministic value estimate for an authenticated caller."""

    return ApiSuccessResponse(data=calculate_circular_value(request))
