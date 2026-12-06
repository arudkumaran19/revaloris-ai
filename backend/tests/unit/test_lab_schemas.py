"""Validation tests for laboratory verification payloads."""

from datetime import date
from decimal import Decimal

import pytest
from pydantic import ValidationError

from app.database.enums import AttributeUnit
from app.schemas.lab import (
    LabProfileCreateRequest,
    LabResultsSubmissionRequest,
    LabTestResultInput,
)


def test_lab_scope_rejects_case_insensitive_duplicate_attribute_category_pairs() -> None:
    with pytest.raises(ValidationError, match="scope combination must be unique"):
        LabProfileCreateRequest.model_validate(
            {
                "approved_scope": [
                    {
                        "attribute_name": "Moisture",
                        "methods": ["Oven dry"],
                        "category_codes": ["RICE_HUSK"],
                    },
                    {
                        "attribute_name": "moisture",
                        "methods": ["Drying"],
                        "category_codes": ["rice_husk"],
                    },
                ]
            }
        )


def test_lab_result_requires_one_value_and_valid_unit_representation() -> None:
    with pytest.raises(ValidationError, match="exactly one"):
        LabTestResultInput(
            attribute_name="Moisture",
            method="Oven dry",
            test_date=date(2026, 12, 4),
        )

    with pytest.raises(ValidationError, match="Text results may only use"):
        LabTestResultInput(
            attribute_name="Appearance",
            result_text="Brown",
            unit=AttributeUnit.PERCENT,
            method="Visual inspection",
            test_date=date(2026, 12, 4),
        )

    with pytest.raises(ValidationError, match="measurable unit"):
        LabTestResultInput(
            attribute_name="Moisture",
            result_value=Decimal("3.14"),
            unit=AttributeUnit.TEXT,
            method="Oven dry",
            test_date=date(2026, 12, 4),
        )


def test_lab_result_preserves_decimal_precision_and_rejects_repeated_attributes() -> None:
    result = LabTestResultInput(
        attribute_name="Moisture",
        result_value=Decimal("3.1400"),
        unit=AttributeUnit.PERCENT,
        method="Oven dry",
        test_date=date(2026, 12, 4),
    )
    assert result.result_value == Decimal("3.1400")

    with pytest.raises(ValidationError, match="cannot repeat an attribute"):
        LabResultsSubmissionRequest(
            results=[
                {
                    "attribute_name": "Moisture",
                    "result_value": "3.14",
                    "unit": "PERCENT",
                    "method": "Oven dry",
                    "test_date": "2026-12-04",
                },
                {
                    "attribute_name": "moisture",
                    "result_text": "low",
                    "method": "Visual",
                    "test_date": "2026-12-04",
                },
            ]
        )
