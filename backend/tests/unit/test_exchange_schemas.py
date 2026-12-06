from decimal import Decimal
from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.database.enums import ExchangeStatus, ImpactVerificationStatus, QuantityUnit
from app.schemas.exchange import (
    ExchangeAgreementRequest,
    ExchangeCompletionRequest,
    ExchangeResponse,
    ImpactRecordResponse,
)


def test_agreement_request_validates_decimal_terms_and_controlled_values() -> None:
    request = ExchangeAgreementRequest.model_validate(
        {
            "confirmed_quantity": "10.25",
            "quantity_unit": "KG",
            "agreed_price": "0",
            "currency": "LKR",
        }
    )
    assert request.confirmed_quantity == Decimal("10.25")
    assert request.quantity_unit == QuantityUnit.KG

    for invalid_values in (
        {"confirmed_quantity": "0"},
        {"confirmed_quantity": "-1"},
        {"confirmed_quantity": "NaN"},
        {"agreed_price": "-0.01"},
        {"agreed_price": "Infinity"},
        {"quantity_unit": "GALLON"},
        {"currency": "usd"},
        {"status": "COMPLETED"},
    ):
        payload = {
            "confirmed_quantity": "10",
            "quantity_unit": "KG",
            "agreed_price": "1",
            "currency": "LKR",
        }
        payload.update(invalid_values)
        with pytest.raises(ValidationError):
            ExchangeAgreementRequest.model_validate(payload)


def test_completion_request_and_exchange_responses_use_documented_enums() -> None:
    request = ExchangeCompletionRequest.model_validate(
        {
            "confirmed_quantity": "10",
            "quantity_unit": "TONNE",
            "completion_date": "2026-12-03",
            "completion_evidence_path": " private/receipt.pdf ",
            "baseline_disposal_route": " landfill ",
        }
    )
    assert request.confirmed_quantity == Decimal("10")
    assert request.completion_evidence_path == "private/receipt.pdf"
    assert request.baseline_disposal_route == "landfill"

    for invalid_values in (
        {"confirmed_quantity": "0"},
        {"confirmed_quantity": "Infinity"},
        {"quantity_unit": "GALLON"},
        {"completion_evidence_path": " "},
        {"baseline_disposal_route": ""},
        {"extra_field": "not accepted"},
    ):
        payload = {
            "confirmed_quantity": "10",
            "quantity_unit": "KG",
            "completion_date": "2026-12-03",
        }
        payload.update(invalid_values)
        with pytest.raises(ValidationError):
            ExchangeCompletionRequest.model_validate(payload)

    exchange = ExchangeResponse(
        exchange_id=uuid4(),
        enquiry_id=uuid4(),
        confirmed_quantity=Decimal("10"),
        quantity_unit=QuantityUnit.KG,
        agreed_price=None,
        currency="LKR",
        status=ExchangeStatus.COMPLETED,
        completion_date=request.completion_date,
        evidence_attached=True,
        created_at="2026-12-03T00:00:00Z",
        updated_at="2026-12-03T00:00:00Z",
    )
    impact = ImpactRecordResponse(
        impact_record_id=uuid4(),
        material_quantity=Decimal("10"),
        quantity_unit=QuantityUnit.KG,
        baseline_disposal_route=None,
        evidence_attached=False,
        verification_status=ImpactVerificationStatus.EXCHANGE_RECORDED,
        created_at="2026-12-03T00:00:00Z",
    )
    assert exchange.status == ExchangeStatus.COMPLETED
    assert impact.verification_status == ImpactVerificationStatus.EXCHANGE_RECORDED
