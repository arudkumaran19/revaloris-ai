"""Sample request and lifecycle endpoints."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.sample import Sample
from app.schemas.common import ApiSuccessResponse
from app.schemas.sample import (
    SampleCreateRequest,
    SampleCreateResponse,
    SampleResponse,
    SampleStatusUpdateRequest,
)
from app.security.current_user import CurrentUser
from app.services.sample_service import request_sample, update_sample_status

router = APIRouter(tags=["samples"])

DatabaseSession = Annotated[Session, Depends(get_db)]


def _sample_response(sample: Sample) -> SampleResponse:
    return SampleResponse(
        sample_id=sample.id,
        enquiry_id=sample.enquiry_id,
        sample_reference=sample.sample_reference,
        status=sample.status,
        dispatched_at=sample.dispatched_at,
        received_at=sample.received_at,
        created_at=sample.created_at,
    )


@router.post(
    "/enquiries/{enquiry_id}/samples",
    response_model=ApiSuccessResponse[SampleCreateResponse],
    status_code=status.HTTP_201_CREATED,
)
def request_sample_endpoint(
    enquiry_id: UUID,
    request: SampleCreateRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[SampleCreateResponse]:
    sample = request_sample(db, current_user, enquiry_id, request)
    return ApiSuccessResponse(
        data=SampleCreateResponse(
            sample_id=sample.id,
            sample_reference=sample.sample_reference,
            status=sample.status,
        )
    )


@router.patch(
    "/samples/{sample_id}",
    response_model=ApiSuccessResponse[SampleResponse],
)
def update_sample_endpoint(
    sample_id: UUID,
    request: SampleStatusUpdateRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[SampleResponse]:
    sample = update_sample_status(db, current_user, sample_id, request.status)
    return ApiSuccessResponse(data=_sample_response(sample))
