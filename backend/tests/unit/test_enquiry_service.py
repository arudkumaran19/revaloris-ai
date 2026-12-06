from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import uuid4

import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from app.database.enums import (
    BusinessVerificationStatus,
    EnquiryStatus,
    ListingStatus,
    MatchEligibilityStatus,
    QuantityUnit,
)
from app.models.user import User
from app.schemas.enquiry import EnquiryCreateRequest
from app.services.enquiry_service import create_enquiry


def _request(**overrides: object) -> EnquiryCreateRequest:
    payload: dict[str, object] = {
        "match_id": uuid4(),
        "requested_quantity": "10",
        "quantity_unit": "KG",
        "proposed_price": "12.50",
        "currency": "LKR",
    }
    payload.update(overrides)
    return EnquiryCreateRequest.model_validate(payload)


def _match(**overrides: object):
    buyer_business_id = uuid4()
    supplier_business_id = uuid4()
    values = {
        "id": uuid4(),
        "eligibility_status": MatchEligibilityStatus.PROVISIONAL.value,
        "requirement": SimpleNamespace(
            buyer_business_id=buyer_business_id,
            buyer_business=SimpleNamespace(
                verification_status=BusinessVerificationStatus.ACTIVE.value
            ),
        ),
        "passport": SimpleNamespace(
            supplier_business_id=supplier_business_id,
            listing_status=ListingStatus.PUBLISHED.value,
            supplier_business=SimpleNamespace(
                verification_status=BusinessVerificationStatus.ACTIVE.value
            ),
        ),
    }
    values.update(overrides)
    return SimpleNamespace(**values)


def _user() -> User:
    return User(
        id=uuid4(),
        auth_uid=f"enquiry-unit-{uuid4().hex}",
        email=f"enquiry-unit-{uuid4().hex}@example.com",
        full_name="Enquiry Unit Test",
        status="ACTIVE",
    )


def test_request_requires_positive_decimal_quantity_and_controlled_unit() -> None:
    request = _request()

    assert request.requested_quantity == Decimal("10")
    assert request.quantity_unit == QuantityUnit.KG
    assert request.proposed_price == Decimal("12.50")

    for payload in (
        {"requested_quantity": "0"},
        {"requested_quantity": "-1"},
        {"requested_quantity": "NaN"},
        {"proposed_price": "-0.01"},
        {"proposed_price": "Infinity"},
        {"quantity_unit": "GALLON"},
        {"currency": "usd"},
    ):
        with pytest.raises(ValidationError):
            _request(**payload)


def test_create_enquiry_derives_parties_from_owned_match() -> None:
    match = _match()
    current_user = _user()
    db = MagicMock()
    db.scalar.side_effect = [match, uuid4()]

    enquiry = create_enquiry(db, current_user, _request())

    assert enquiry.match_id == match.id
    assert enquiry.buyer_business_id == match.requirement.buyer_business_id
    assert enquiry.supplier_business_id == match.passport.supplier_business_id
    assert enquiry.status == EnquiryStatus.SUBMITTED.value
    assert enquiry.requested_quantity == Decimal("10")
    assert enquiry.quantity_unit == QuantityUnit.KG.value
    db.add.assert_called_once_with(enquiry)
    db.commit.assert_called_once()
    db.refresh.assert_called_once_with(enquiry)


def test_create_enquiry_hides_match_without_active_buyer_membership() -> None:
    match = _match()
    db = MagicMock()
    db.scalar.side_effect = [match, None]
    current_user = _user()

    with pytest.raises(HTTPException) as exc_info:
        create_enquiry(db, current_user, _request())

    assert exc_info.value.status_code == 404


def test_create_enquiry_rejects_ineligible_match() -> None:
    match = _match(eligibility_status=MatchEligibilityStatus.INELIGIBLE.value)
    db = MagicMock()
    db.scalar.side_effect = [match, uuid4()]

    with pytest.raises(HTTPException) as exc_info:
        create_enquiry(db, _user(), _request())

    assert exc_info.value.status_code == 409
    assert exc_info.value.detail["code"] == "MATCH_NOT_ELIGIBLE"
    db.add.assert_not_called()
