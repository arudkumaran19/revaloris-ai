"""Enquiry creation and retrieval endpoints."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.enquiry import Enquiry
from app.models.exchange import Exchange
from app.schemas.common import ApiSuccessResponse
from app.schemas.enquiry import (
    EnquiryCreateRequest,
    EnquiryCreateResponse,
    EnquiryListResponse,
    EnquiryResponse,
    EnquiryStatusUpdateRequest,
)
from app.schemas.exchange import (
    ExchangeAgreementRequest,
    ExchangeCompletionRequest,
    ExchangeCompletionResponse,
    ExchangeResponse,
    ImpactRecordResponse,
)
from app.security.current_user import CurrentUser
from app.services.enquiry_service import (
    create_enquiry,
    list_enquiries,
    transition_enquiry,
)
from app.services.exchange_service import complete_exchange, create_exchange_agreement

router = APIRouter(prefix="/enquiries", tags=["enquiries"])

DatabaseSession = Annotated[Session, Depends(get_db)]


def _enquiry_response(enquiry: Enquiry) -> EnquiryResponse:
    """Serialize an enquiry without exposing unrelated business data."""

    return EnquiryResponse(
        enquiry_id=enquiry.id,
        match_id=enquiry.match_id,
        buyer_business_id=enquiry.buyer_business_id,
        supplier_business_id=enquiry.supplier_business_id,
        requested_quantity=enquiry.requested_quantity,
        quantity_unit=enquiry.quantity_unit,
        proposed_price=enquiry.proposed_price,
        currency=enquiry.currency,
        status=enquiry.status,
        created_at=enquiry.created_at,
        updated_at=enquiry.updated_at,
    )


def _exchange_response(exchange: Exchange) -> ExchangeResponse:
    """Serialize an exchange without exposing private evidence object paths."""

    return ExchangeResponse(
        exchange_id=exchange.id,
        enquiry_id=exchange.enquiry_id,
        confirmed_quantity=exchange.confirmed_quantity,
        quantity_unit=exchange.quantity_unit,
        agreed_price=exchange.agreed_price,
        currency=exchange.currency,
        status=exchange.status,
        completion_date=exchange.completion_date,
        evidence_attached=exchange.completion_evidence_path is not None,
        created_at=exchange.created_at,
        updated_at=exchange.updated_at,
    )


@router.post(
    "",
    response_model=ApiSuccessResponse[EnquiryCreateResponse],
    status_code=status.HTTP_201_CREATED,
)
def create_enquiry_endpoint(
    request: EnquiryCreateRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[EnquiryCreateResponse]:
    """Create an enquiry from a match owned by the authenticated buyer."""

    enquiry = create_enquiry(db, current_user, request)
    return ApiSuccessResponse(
        data=EnquiryCreateResponse(
            enquiry_id=enquiry.id,
            status=enquiry.status,
        )
    )


@router.get(
    "",
    response_model=ApiSuccessResponse[EnquiryListResponse],
)
def read_enquiries(
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[EnquiryListResponse]:
    """List enquiries belonging to the caller's active buyer/supplier businesses."""

    enquiries = list_enquiries(db, current_user.id)
    return ApiSuccessResponse(
        data=EnquiryListResponse(items=[_enquiry_response(enquiry) for enquiry in enquiries])
    )


@router.patch(
    "/{enquiry_id}",
    response_model=ApiSuccessResponse[EnquiryResponse],
)
def update_enquiry_endpoint(
    enquiry_id: UUID,
    request: EnquiryStatusUpdateRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[EnquiryResponse]:
    """Apply an authorised enquiry status transition."""

    enquiry = transition_enquiry(db, current_user, enquiry_id, request)
    return ApiSuccessResponse(data=_enquiry_response(enquiry))


@router.post(
    "/{enquiry_id}/agreement",
    response_model=ApiSuccessResponse[ExchangeResponse],
    status_code=status.HTTP_201_CREATED,
)
def create_exchange_agreement_endpoint(
    enquiry_id: UUID,
    request: ExchangeAgreementRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[ExchangeResponse]:
    """Record the agreed commercial terms for a participating enquiry."""

    exchange = create_exchange_agreement(db, current_user, enquiry_id, request)
    return ApiSuccessResponse(data=_exchange_response(exchange))


@router.post(
    "/{enquiry_id}/complete",
    response_model=ApiSuccessResponse[ExchangeCompletionResponse],
)
def complete_exchange_endpoint(
    enquiry_id: UUID,
    request: ExchangeCompletionRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[ExchangeCompletionResponse]:
    """Attest exchange completion and return its unverified quantity record."""

    exchange, impact_record = complete_exchange(db, current_user, enquiry_id, request)
    return ApiSuccessResponse(
        data=ExchangeCompletionResponse(
            exchange=_exchange_response(exchange),
            impact_record=ImpactRecordResponse(
                impact_record_id=impact_record.id,
                material_quantity=impact_record.material_quantity,
                quantity_unit=impact_record.quantity_unit,
                baseline_disposal_route=impact_record.baseline_disposal_route,
                evidence_attached=impact_record.evidence_reference is not None,
                verification_status=impact_record.verification_status,
                created_at=impact_record.created_at,
            ),
        )
    )
