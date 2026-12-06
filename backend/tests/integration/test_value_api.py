"""API tests for the authenticated circular value calculator."""

from collections.abc import Iterator
from contextlib import contextmanager
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.database.session import get_db
from app.main import app
from app.models.user import User
from app.security.current_user import get_current_user


@pytest.fixture
def client() -> Iterator[TestClient]:
    previous_overrides = app.dependency_overrides.copy()
    app.dependency_overrides[get_db] = lambda: None
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)


@contextmanager
def authenticated_as(user: User) -> Iterator[None]:
    previous = app.dependency_overrides.get(get_current_user)
    app.dependency_overrides[get_current_user] = lambda: user
    try:
        yield
    finally:
        if previous is None:
            app.dependency_overrides.pop(get_current_user, None)
        else:
            app.dependency_overrides[get_current_user] = previous


def _user() -> User:
    return User(
        id=uuid4(),
        auth_uid=f"value-test-{uuid4().hex}",
        email=f"value-test-{uuid4().hex}@example.com",
        full_name="Value Calculator Test User",
        status="ACTIVE",
    )


def _payload() -> dict[str, str]:
    return {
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


def test_authenticated_user_receives_calculation_breakdown(
    client: TestClient,
) -> None:
    with authenticated_as(_user()):
        response = client.post("/api/v1/value/calculate", json=_payload())

    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True
    data = body["data"]
    assert data["alternative_cost_per_functional_unit"] == "12"
    assert data["conventional_cost_per_functional_unit"] == "20"
    assert data["estimated_savings_per_functional_unit"] == "8"
    assert data["break_even_material_price"] == "9.00"
    assert data["status"] == "ESTIMATE"
    assert (
        data["calculation_breakdown"]["material_cost_per_input_unit"]["status"]
        == "USER_PROVIDED_UNVERIFIED_ESTIMATE"
    )


def test_calculator_requires_authentication_and_uses_standard_error_envelope(
    client: TestClient,
) -> None:
    response = client.post("/api/v1/value/calculate", json=_payload())

    assert response.status_code == 401
    assert response.json() == {
        "success": False,
        "error": {
            "code": "AUTH_REQUIRED",
            "message": "Authentication required",
        },
    }


def test_invalid_calculator_input_returns_standard_validation_error(
    client: TestClient,
) -> None:
    payload = _payload()
    payload["usable_yield_ratio"] = "0"

    with authenticated_as(_user()):
        response = client.post("/api/v1/value/calculate", json=payload)

    assert response.status_code == 422
    assert response.json() == {
        "success": False,
        "error": {
            "code": "VALIDATION_ERROR",
            "message": "Request validation failed.",
        },
    }
