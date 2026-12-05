from decimal import Decimal

import pytest
from pydantic import ValidationError

from app.schemas.value import ValueCalculationRequest
from app.services.value_service import (
    UNREACHABLE_BREAK_EVEN_NOTE,
    UNVERIFIED_INPUT_NOTE,
    calculate_circular_value,
)


def _request(**overrides: object) -> ValueCalculationRequest:
    values: dict[str, object] = {
        "conventional_cost_per_unit": "20",
        "material_cost": "3",
        "transport_cost": "1",
        "processing_cost": "2",
        "testing_cost": "1",
        "handling_cost": "1",
        "storage_cost": "1",
        "usable_yield_ratio": "0.75",
        "unit": "KG",
        "currency": "LKR",
    }
    values.update(overrides)
    return ValueCalculationRequest.model_validate(values)


def test_calculates_functional_unit_cost_savings_and_break_even_with_decimal() -> None:
    result = calculate_circular_value(_request())

    assert result.alternative_cost_per_functional_unit == Decimal("12")
    assert result.conventional_cost_per_functional_unit == Decimal("20")
    assert result.estimated_savings_per_functional_unit == Decimal("8")
    assert result.break_even_material_price == Decimal("9")
    assert result.calculation_breakdown.total_alternative_cost_per_input_unit == Decimal("9")
    assert result.calculation_breakdown.other_alternative_cost_per_input_unit == Decimal("6")
    assert (
        result.calculation_breakdown.material_cost_per_input_unit.status
        == "USER_PROVIDED_UNVERIFIED_ESTIMATE"
    )
    assert result.status == "ESTIMATE"
    assert result.missing_assumptions == [UNVERIFIED_INPUT_NOTE]


def test_negative_break_even_price_is_returned_with_explanation() -> None:
    result = calculate_circular_value(
        _request(
            conventional_cost_per_unit="5",
            material_cost="0",
            transport_cost="2",
            processing_cost="0",
            testing_cost="0",
            handling_cost="2",
            storage_cost="0",
            usable_yield_ratio="0.5",
        )
    )

    assert result.break_even_material_price == Decimal("-1.5")
    assert result.calculation_breakdown.break_even_note == UNREACHABLE_BREAK_EVEN_NOTE


@pytest.mark.parametrize(
    "overrides",
    [
        {"usable_yield_ratio": "0"},
        {"usable_yield_ratio": "1.01"},
        {"material_cost": "-0.01"},
        {"conventional_cost_per_unit": "-0.01"},
        {"transport_cost": "NaN"},
        {"processing_cost": "Infinity"},
        {"unit": "GALLON"},
        {"currency": "usd"},
    ],
)
def test_rejects_invalid_cost_yield_unit_and_currency_inputs(
    overrides: dict[str, str],
) -> None:
    with pytest.raises(ValidationError):
        _request(**overrides)


def test_rejects_missing_or_extra_request_fields() -> None:
    payload = _request().model_dump(mode="json")

    del payload["storage_cost"]
    with pytest.raises(ValidationError):
        ValueCalculationRequest.model_validate(payload)

    with pytest.raises(ValidationError):
        _request(unapproved_override="1")


def test_decimal_outputs_serialize_as_strings_without_float_conversion() -> None:
    result = calculate_circular_value(_request())

    payload = result.model_dump(mode="json")

    assert payload["alternative_cost_per_functional_unit"] == "12"
    assert payload["estimated_savings_per_functional_unit"] == "8"
    assert payload["break_even_material_price"] == "9.00"
