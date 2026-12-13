"""Unit tests for Item 2: mandatory lab report_path and normalized attribute matching."""

from __future__ import annotations

from datetime import date
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import uuid4

import pytest
from fastapi import HTTPException

from app.database.enums import AttributeUnit, VerificationRequestStatus
from app.schemas.lab import LabResultsSubmissionRequest, LabTestResultInput
from app.services import lab_verification_service


def test_validate_test_scope_normalizes_spaces_and_underscores() -> None:
    profile = SimpleNamespace(
        approved_scope=[
            {
                "attribute_name": "moisture_content",
                "methods": ["ASTM D4442"],
                "category_codes": ["AGRICULTURAL_BYPRODUCT"],
            }
        ]
    )
    lab_verification_service._validate_test_scope(
        profile,  # type: ignore[arg-type]
        "AGRICULTURAL_BYPRODUCT",
        ["Moisture Content"],
        {"Moisture Content": "ASTM D4442"},
    )


def test_submit_lab_results_requires_report_path_when_in_testing(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    vr = SimpleNamespace(
        id=uuid4(),
        passport_id=uuid4(),
        status=VerificationRequestStatus.IN_TESTING.value,
        requested_tests=["moisture_content"],
    )
    lab_profile = SimpleNamespace(
        id=uuid4(),
        business_id=uuid4(),
        approved_scope=[
            {
                "attribute_name": "moisture_content",
                "methods": ["ASTM D4442"],
                "category_codes": ["AGRICULTURAL_BYPRODUCT"],
            }
        ],
    )
    passport = SimpleNamespace(
        id=vr.passport_id,
        category=SimpleNamespace(code="AGRICULTURAL_BYPRODUCT"),
    )

    mock_db = MagicMock()
    mock_db.scalar.return_value = passport
    monkeypatch.setattr(
        lab_verification_service, "_get_assigned_request", lambda db, u, vid: (vr, lab_profile)
    )

    request = LabResultsSubmissionRequest(
        report_path=None,
        results=[
            LabTestResultInput(
                attribute_name="Moisture Content",
                result_value=Decimal("8.5"),
                unit=AttributeUnit.PERCENT,
                method="ASTM D4442",
                test_date=date(2026, 12, 1),
            )
        ],
    )

    with pytest.raises(HTTPException) as exc_info:
        lab_verification_service.submit_lab_results(
            mock_db,
            SimpleNamespace(id=uuid4()),  # type: ignore[arg-type]
            vr.id,
            request,
        )
    assert exc_info.value.status_code == 422
    assert exc_info.value.detail["code"] == "INVALID_EVIDENCE"  # type: ignore[index]
