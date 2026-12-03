
"""HTTP-level tests for the buyer requirements API."""

from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock, patch
from uuid import uuid4

from fastapi.testclient import TestClient

from app.database.session import get_db
from app.main import app
from app.security.current_user import get_current_user


def make_requirement() -> SimpleNamespace:
    """Create a requirement-like object for API response tests."""
    return SimpleNamespace(
        id=uuid4(),
        category=SimpleNamespace(code="AGRICULTURAL_WASTE"),
        intended_application="Organic fertilizer production",
        required_quantity=Decimal("500"),
        quantity_unit="KG",
        availability_frequency="ONE_OFF",
        specifications={"moisture": "low"},
        conventional_unit_cost=Decimal("50.00"),
        budget_per_unit=Decimal("40.00"),
        currency="LKR",
        preferred_location="Colombo",
        preferred_district="Colombo",
        status="DRAFT",
    )


def test_create_requirement_returns_created_envelope() -> None:
    """A valid buyer requirement returns HTTP 201."""
    user = MagicMock()
    user.id = uuid4()

    requirement = make_requirement()
    db = MagicMock()

    previous_overrides = app.dependency_overrides.copy()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: user

    try:
        with patch(
            "app.api.v1.requirements.create_requirement",
            return_value=requirement,
        ):
            client = TestClient(app)
            response = client.post(
                "/api/v1/requirements",
                json={
                    "category_code": "AGRICULTURAL_WASTE",
                    "intended_application": "Organic fertilizer production",
                    "required_quantity": "500",
                    "quantity_unit": "KG",
                    "availability_frequency": "ONE_OFF",
                    "specifications": {"moisture": "low"},
                    "conventional_unit_cost": "50.00",
                    "budget_per_unit": "40.00",
                    "currency": "LKR",
                    "preferred_location": "Colombo",
                    "preferred_district": "Colombo",
                    "status": "DRAFT",
                },
            )

        assert response.status_code == 201
        body = response.json()

        assert body["success"] is True
        assert body["data"]["requirement_id"] == str(requirement.id)
        assert body["data"]["status"] == "DRAFT"

    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)


def test_list_requirements_returns_requirement_items() -> None:
    """The buyer receives the requirements returned by the service."""
    user = MagicMock()
    user.id = uuid4()

    requirement = make_requirement()
    db = MagicMock()

    previous_overrides = app.dependency_overrides.copy()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: user

    try:
        with patch(
            "app.api.v1.requirements.list_requirements",
            return_value=[requirement],
        ) as mocked_service:
            client = TestClient(app)
            response = client.get("/api/v1/requirements")

        assert response.status_code == 200
        mocked_service.assert_called_once_with(db, user.id)

        body = response.json()
        assert body["success"] is True

        items = body["data"]["items"]
        assert len(items) == 1
        assert items[0]["requirement_id"] == str(requirement.id)
        assert items[0]["category_code"] == "AGRICULTURAL_WASTE"
        assert items[0]["intended_application"] == (
            "Organic fertilizer production"
        )
        assert items[0]["required_quantity"] == "500"
        assert items[0]["quantity_unit"] == "KG"
        assert items[0]["status"] == "DRAFT"

    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)


def test_create_requirement_rejects_invalid_request() -> None:
    """Invalid request data is rejected by Pydantic validation."""
    user = MagicMock()
    user.id = uuid4()

    previous_overrides = app.dependency_overrides.copy()
    app.dependency_overrides[get_current_user] = lambda: user

    try:
        client = TestClient(app)
        response = client.post(
            "/api/v1/requirements",
            json={
                "category_code": "AGRICULTURAL_WASTE",
                "intended_application": "Organic fertilizer production",
                "required_quantity": "-10",
                "quantity_unit": "KG",
                "specifications": {},
                "currency": "LKR",
            },
        )

        assert response.status_code == 422

    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)


def test_list_requirements_rejects_unauthenticated_request() -> None:
    """Unauthenticated users cannot list buyer requirements."""
    previous_overrides = app.dependency_overrides.copy()
    app.dependency_overrides.pop(get_current_user, None)

    try:
        client = TestClient(app)
        response = client.get("/api/v1/requirements")

        assert response.status_code == 401

    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)
