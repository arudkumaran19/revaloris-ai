"""Unit tests for enquiry transitions, quantity/staleness checks, and counterparty completion."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import uuid4

import pytest
from fastapi import HTTPException

from app.database.enums import (
    AvailabilityFrequency,
    BusinessVerificationStatus,
    EnquiryStatus,
    ExchangeStatus,
    ListingStatus,
    MatchEligibilityStatus,
    MembershipRole,
    QuantityUnit,
)
from app.schemas.enquiry import EnquiryCreateRequest
from app.schemas.exchange import ExchangeCompletionRequest
from app.services import enquiry_service, exchange_service


def test_enquiry_transitions_allow_direct_commercial_progression_without_sample() -> None:
    assert (
        enquiry_service.ENQUIRY_TRANSITIONS[
            (EnquiryStatus.RECEIVED, EnquiryStatus.UNDER_DISCUSSION)
        ]
        == MembershipRole.SUPPLIER
    )
    assert (
        enquiry_service.ENQUIRY_TRANSITIONS[(EnquiryStatus.RECEIVED, EnquiryStatus.ACCEPTED)]
        == MembershipRole.SUPPLIER
    )
    assert (
        enquiry_service.ENQUIRY_TRANSITIONS[
            (EnquiryStatus.UNDER_DISCUSSION, EnquiryStatus.ACCEPTED)
        ]
        == MembershipRole.SUPPLIER
    )


def test_create_enquiry_rejects_quantity_exceeding_available_stock() -> None:
    now = datetime.now(UTC)
    buyer_biz_id = uuid4()
    supplier_biz_id = uuid4()
    match = SimpleNamespace(
        id=uuid4(),
        eligibility_status=MatchEligibilityStatus.ELIGIBLE.value,
        created_at=now,
        requirement=SimpleNamespace(
            buyer_business_id=buyer_biz_id,
            updated_at=now - timedelta(hours=1),
            buyer_business=SimpleNamespace(
                verification_status=BusinessVerificationStatus.ACTIVE.value
            ),
        ),
        passport=SimpleNamespace(
            supplier_business_id=supplier_biz_id,
            listing_status=ListingStatus.PUBLISHED.value,
            availability_frequency=AvailabilityFrequency.ONE_OFF.value,
            available_quantity=Decimal("50"),
            quantity_unit=QuantityUnit.KG.value,
            updated_at=now - timedelta(hours=1),
            supplier_business=SimpleNamespace(
                verification_status=BusinessVerificationStatus.ACTIVE.value
            ),
        ),
    )
    db = MagicMock()
    db.scalar.side_effect = [match, uuid4()]

    req = EnquiryCreateRequest(
        match_id=match.id,
        requested_quantity=Decimal("100"),
        quantity_unit=QuantityUnit.KG,
        proposed_price=Decimal("10"),
        currency="LKR",
    )
    with pytest.raises(HTTPException) as exc_info:
        enquiry_service.create_enquiry(db, SimpleNamespace(id=uuid4()), req)  # type: ignore[arg-type]
    assert exc_info.value.status_code == 422


def test_create_enquiry_rejects_stale_match_when_passport_updated_after_match() -> None:
    now = datetime.now(UTC)
    match = SimpleNamespace(
        id=uuid4(),
        eligibility_status=MatchEligibilityStatus.ELIGIBLE.value,
        created_at=now - timedelta(hours=2),
        requirement=SimpleNamespace(
            buyer_business_id=uuid4(),
            updated_at=now - timedelta(hours=3),
            buyer_business=SimpleNamespace(
                verification_status=BusinessVerificationStatus.ACTIVE.value
            ),
        ),
        passport=SimpleNamespace(
            supplier_business_id=uuid4(),
            listing_status=ListingStatus.PUBLISHED.value,
            available_quantity=Decimal("500"),
            quantity_unit=QuantityUnit.KG.value,
            updated_at=now - timedelta(minutes=10),
            supplier_business=SimpleNamespace(
                verification_status=BusinessVerificationStatus.ACTIVE.value
            ),
        ),
    )
    db = MagicMock()
    db.scalar.side_effect = [match, uuid4()]

    req = EnquiryCreateRequest(
        match_id=match.id,
        requested_quantity=Decimal("10"),
        quantity_unit=QuantityUnit.KG,
        proposed_price=Decimal("10"),
        currency="LKR",
    )
    with pytest.raises(HTTPException) as exc_info:
        enquiry_service.create_enquiry(db, SimpleNamespace(id=uuid4()), req)  # type: ignore[arg-type]
    assert exc_info.value.status_code == 409


def test_complete_exchange_requires_counterparty_and_decrements_one_off_inventory(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    buyer_biz_id = uuid4()
    supplier_biz_id = uuid4()
    passport = SimpleNamespace(
        id=uuid4(),
        availability_frequency=AvailabilityFrequency.ONE_OFF.value,
        available_quantity=Decimal("100"),
        quantity_unit=QuantityUnit.KG.value,
        listing_status=ListingStatus.PUBLISHED.value,
    )
    enquiry = SimpleNamespace(
        id=uuid4(),
        buyer_business_id=buyer_biz_id,
        supplier_business_id=supplier_biz_id,
        status=EnquiryStatus.AGREEMENT_REACHED.value,
        match=SimpleNamespace(passport_id=passport.id, passport=passport),
    )
    exchange = SimpleNamespace(
        id=uuid4(),
        enquiry_id=enquiry.id,
        confirmed_quantity=Decimal("100"),
        quantity_unit=QuantityUnit.KG.value,
        status=ExchangeStatus.AGREED.value,
        completion_date=None,
        completion_evidence_path=None,
    )
    req = ExchangeCompletionRequest(
        confirmed_quantity=Decimal("100"),
        quantity_unit=QuantityUnit.KG,
        completion_date=datetime.now(UTC).date(),
        baseline_disposal_route="Landfill",
    )

    # 1) Same org (buyer agreed, buyer tries to complete) -> 409 COUNTERPARTY_CONFIRMATION_REQUIRED
    db_same = MagicMock()
    db_same.scalar.side_effect = [exchange, None, buyer_biz_id]
    monkeypatch.setattr(exchange_service, "_get_locked_enquiry", lambda db, eid: enquiry)
    monkeypatch.setattr(
        exchange_service, "_require_participating_membership", lambda db, u, e: buyer_biz_id
    )

    with pytest.raises(HTTPException) as exc_info:
        exchange_service.complete_exchange(db_same, SimpleNamespace(id=uuid4()), enquiry.id, req)  # type: ignore[arg-type]
    assert exc_info.value.status_code == 409

    # 2) Counterparty completes buyer's agreement -> decrements ONE_OFF stock to 0 (PAUSED)
    db_counter = MagicMock()
    db_counter.scalar.side_effect = [exchange, None, buyer_biz_id]
    monkeypatch.setattr(
        exchange_service, "_require_participating_membership", lambda db, u, e: supplier_biz_id
    )
    monkeypatch.setattr(exchange_service, "write_audit_event", lambda *a, **kw: None)

    completed_ex, _ = exchange_service.complete_exchange(
        db_counter,
        SimpleNamespace(id=uuid4()),
        enquiry.id,
        req,  # type: ignore[arg-type]
    )
    assert completed_ex.status == ExchangeStatus.COMPLETED.value
    assert passport.available_quantity == Decimal("0")
    assert passport.listing_status == ListingStatus.PAUSED.value
