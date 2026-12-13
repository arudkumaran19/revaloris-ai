"""Unit tests for POST /api/v1/value/explain and GET /api/v1/labs/recommend."""

from __future__ import annotations

import json
from collections.abc import Iterator
from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.ai.exceptions import AIProviderTimeoutError
from app.database.enums import BusinessVerificationStatus, LabVerificationStatus, UserStatus
from app.database.session import get_db
from app.main import app
from app.security.current_user import get_current_user


class _StubRunner:
    def __init__(self, output: str | Exception) -> None:
        self._output = output

    async def run(self, **kwargs: object) -> str:
        _ = kwargs
        if isinstance(self._output, Exception):
            raise self._output
        return self._output


@pytest.fixture
def client() -> Iterator[TestClient]:
    previous = app.dependency_overrides.copy()
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)


def _user() -> SimpleNamespace:
    return SimpleNamespace(
        id=uuid4(),
        auth_uid="user-item5-test",
        email="buyer@revaloris.example",
        full_name="Buyer User",
        platform_role=None,
        status=UserStatus.ACTIVE.value,
    )


def _value_payload() -> dict[str, object]:
    return {
        "conventional_cost_per_unit": "100",
        "material_cost": "25",
        "transport_cost": "15",
        "processing_cost": "20",
        "testing_cost": "5",
        "handling_cost": "5",
        "storage_cost": "2",
        "usable_yield_ratio": "0.8",
        "unit": "TONNE",
        "currency": "LKR",
    }


def test_value_explain_returns_deterministic_sensitivity_and_ai_summary(
    client: TestClient,
) -> None:
    from app.api.v1.value import get_ai_value_runner

    app.dependency_overrides[get_current_user] = _user
    app.dependency_overrides[get_ai_value_runner] = lambda: _StubRunner(
        json.dumps(
            {
                "explanation": (
                    "Primary cost driver is material_cost (25 LKR/TONNE); a 10% yield drop "
                    "reduces estimated savings from 10.00 to 0.00 LKR/TONNE."
                )
            }
        )
    )

    resp = client.post("/api/v1/value/explain", json=_value_payload())
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["calculation"]["status"] == "ESTIMATE"
    assert data["primary_cost_driver"] == "material_cost"
    assert len(data["sensitivities"]) >= 2
    assert "Primary cost driver" in data["explanation"]


def test_value_explain_returns_502_on_ai_timeout(client: TestClient) -> None:
    from app.api.v1.value import get_ai_value_runner

    app.dependency_overrides[get_current_user] = _user
    app.dependency_overrides[get_ai_value_runner] = lambda: _StubRunner(
        AIProviderTimeoutError("Gemini timeout")
    )

    resp = client.post("/api/v1/value/explain", json=_value_payload())
    assert resp.status_code == 502
    assert resp.json()["error"]["code"] == "UPSTREAM_ERROR"


def test_recommend_labs_matches_approved_scope_and_ranks_coverage(client: TestClient) -> None:
    lab_full = SimpleNamespace(
        id=uuid4(),
        business_id=uuid4(),
        business=SimpleNamespace(
            legal_name="Accredited AgriLab",
            verification_status=BusinessVerificationStatus.ACTIVE.value,
        ),
        accreditation_reference="ISO-17025-FULL",
        verification_status=LabVerificationStatus.APPROVED.value,
        approved_scope=[
            {
                "attribute_name": "moisture_content",
                "methods": ["ASTM D4442"],
                "category_codes": ["AGRICULTURAL_BYPRODUCT"],
            },
            {
                "attribute_name": "ash_content",
                "methods": ["ISO 18122"],
                "category_codes": ["AGRICULTURAL_BYPRODUCT"],
            },
        ],
    )
    lab_partial = SimpleNamespace(
        id=uuid4(),
        business_id=uuid4(),
        business=SimpleNamespace(
            legal_name="Partial Lab",
            verification_status=BusinessVerificationStatus.ACTIVE.value,
        ),
        accreditation_reference="ISO-17025-PART",
        verification_status=LabVerificationStatus.APPROVED.value,
        approved_scope=[
            {
                "attribute_name": "moisture_content",
                "methods": ["ASTM D4442"],
                "category_codes": ["AGRICULTURAL_BYPRODUCT"],
            }
        ],
    )

    mock_db = MagicMock()
    mock_db.scalars.return_value.all.return_value = [lab_partial, lab_full]
    app.dependency_overrides[get_current_user] = _user
    app.dependency_overrides[get_db] = lambda: mock_db

    resp = client.get(
        "/api/v1/labs/recommend",
        params=[
            ("category_code", "AGRICULTURAL_BYPRODUCT"),
            ("attributes", "Moisture Content"),
            ("attributes", "ash_content"),
        ],
    )
    assert resp.status_code == 200
    recs = resp.json()["data"]["recommendations"]
    assert len(recs) == 2
    assert recs[0]["legal_name"] == "Accredited AgriLab"
    assert recs[0]["uncovered_attributes"] == []
    assert recs[1]["legal_name"] == "Partial Lab"
    assert recs[1]["uncovered_attributes"] == ["ash_content"]
