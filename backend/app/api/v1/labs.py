"""Laboratory profile and verification request endpoints."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.lab_test_result import LabTestResult
from app.models.verification_request import VerificationRequest
from app.schemas.common import ApiSuccessResponse
from app.schemas.lab import (
    LabAssignmentRequest,
    LabProfileCreateRequest,
    LabProfileResponse,
    LabProfileVerificationRequest,
    LabRecommendationResponse,
    LabResultsSubmissionRequest,
    LabResultsSubmissionResponse,
    LabTestResultResponse,
    SampleReceivedRequest,
    VerificationRequestCreateRequest,
    VerificationRequestListResponse,
    VerificationRequestResponse,
)
from app.security.current_user import CurrentUser
from app.services.lab_verification_service import (
    acknowledge_sample_receipt,
    assign_verification_request,
    create_lab_profile,
    create_verification_request,
    list_assigned_requests,
    recommend_labs_for_attributes,
    start_testing,
    submit_lab_results,
    verify_lab_profile,
)

router = APIRouter(tags=["laboratory verification"])

DatabaseSession = Annotated[Session, Depends(get_db)]


def _verification_request_response(
    verification_request: VerificationRequest,
) -> VerificationRequestResponse:
    return VerificationRequestResponse(
        verification_request_id=verification_request.id,
        passport_id=verification_request.passport_id,
        lab_id=verification_request.lab_id,
        enquiry_id=verification_request.enquiry_id,
        requested_tests=verification_request.requested_tests,
        status=verification_request.status,
        assigned_at=verification_request.assigned_at,
        sample_received_at=verification_request.sample_received_at,
        created_at=verification_request.created_at,
        updated_at=verification_request.updated_at,
    )


def _lab_result_response(result: LabTestResult) -> LabTestResultResponse:
    return LabTestResultResponse(
        result_id=result.id,
        attribute_name=result.attribute_name,
        result_value=result.result_value,
        result_text=result.result_text,
        unit=result.unit,
        method=result.method,
        test_date=result.test_date,
        submitted_by=result.submitted_by,
        created_at=result.created_at,
        report_attached=result.report_path is not None,
    )


@router.get(
    "/labs/recommend",
    response_model=ApiSuccessResponse[LabRecommendationResponse],
)
def recommend_labs_endpoint(
    current_user: CurrentUser,
    db: DatabaseSession,
    category_code: Annotated[str, Query(min_length=1, max_length=100)],
    attributes: Annotated[list[str], Query(min_length=1)],
) -> ApiSuccessResponse[LabRecommendationResponse]:
    """Recommend approved active labs matching a category and missing attributes."""
    _ = current_user
    recs = recommend_labs_for_attributes(
        db,
        category_code=category_code,
        attributes=attributes,
    )
    return ApiSuccessResponse(
        data=LabRecommendationResponse(
            category_code=category_code,
            recommendations=recs,
        )
    )


@router.post(
    "/labs/profile",
    response_model=ApiSuccessResponse[LabProfileResponse],
    status_code=status.HTTP_201_CREATED,
)
def create_lab_profile_endpoint(
    request: LabProfileCreateRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[LabProfileResponse]:
    profile = create_lab_profile(db, current_user, request)
    return ApiSuccessResponse(
        data=LabProfileResponse(
            lab_id=profile.id,
            verification_status=profile.verification_status,
        )
    )


@router.post(
    "/verification-requests",
    response_model=ApiSuccessResponse[VerificationRequestResponse],
    status_code=status.HTTP_201_CREATED,
)
def create_verification_request_endpoint(
    request: VerificationRequestCreateRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[VerificationRequestResponse]:
    verification_request = create_verification_request(db, current_user, request)
    return ApiSuccessResponse(data=_verification_request_response(verification_request))


@router.get(
    "/lab/requests",
    response_model=ApiSuccessResponse[VerificationRequestListResponse],
)
def list_lab_requests_endpoint(
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[VerificationRequestListResponse]:
    requests = list_assigned_requests(db, current_user)
    return ApiSuccessResponse(
        data=VerificationRequestListResponse(
            items=[_verification_request_response(item) for item in requests]
        )
    )


@router.patch(
    "/lab/requests/{verification_request_id}/sample-received",
    response_model=ApiSuccessResponse[VerificationRequestResponse],
)
def acknowledge_sample_receipt_endpoint(
    verification_request_id: UUID,
    request: SampleReceivedRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[VerificationRequestResponse]:
    verification_request = acknowledge_sample_receipt(
        db,
        current_user,
        verification_request_id,
        request.received_at,
    )
    return ApiSuccessResponse(data=_verification_request_response(verification_request))


@router.patch(
    "/lab/requests/{verification_request_id}/testing",
    response_model=ApiSuccessResponse[VerificationRequestResponse],
)
def start_lab_testing_endpoint(
    verification_request_id: UUID,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[VerificationRequestResponse]:
    verification_request = start_testing(db, current_user, verification_request_id)
    return ApiSuccessResponse(data=_verification_request_response(verification_request))


@router.post(
    "/lab/requests/{verification_request_id}/results",
    response_model=ApiSuccessResponse[LabResultsSubmissionResponse],
)
def submit_lab_results_endpoint(
    verification_request_id: UUID,
    request: LabResultsSubmissionRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[LabResultsSubmissionResponse]:
    verification_request, results = submit_lab_results(
        db,
        current_user,
        verification_request_id,
        request,
    )
    return ApiSuccessResponse(
        data=LabResultsSubmissionResponse(
            verification_request_id=verification_request.id,
            status=verification_request.status,
            results=[_lab_result_response(result) for result in results],
        )
    )


@router.patch(
    "/admin/labs/{lab_id}/verify",
    response_model=ApiSuccessResponse[LabProfileResponse],
)
def verify_lab_profile_endpoint(
    lab_id: UUID,
    request: LabProfileVerificationRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[LabProfileResponse]:
    profile = verify_lab_profile(db, current_user, lab_id, request)
    return ApiSuccessResponse(
        data=LabProfileResponse(
            lab_id=profile.id,
            verification_status=profile.verification_status,
        )
    )


@router.post(
    "/admin/verification-requests/{verification_request_id}/assign",
    response_model=ApiSuccessResponse[VerificationRequestResponse],
)
def assign_verification_request_endpoint(
    verification_request_id: UUID,
    request: LabAssignmentRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[VerificationRequestResponse]:
    verification_request = assign_verification_request(
        db,
        current_user,
        verification_request_id,
        request.lab_id,
    )
    return ApiSuccessResponse(data=_verification_request_response(verification_request))
