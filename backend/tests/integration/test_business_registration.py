
"""API tests for business registration and current-user business listing."""

from types import SimpleNamespace
from unittest.mock import MagicMock, patch
from uuid import uuid4

from fastapi.testclient import TestClient

from app.database.enums import MembershipStatus
from app.database.session import get_db
from app.main import app
from app.security.current_user import get_current_user
from app.services.business_service import get_user_businesses


def make_business(
    legal_name: str = "Green Circular Solutions",
) -> SimpleNamespace:
    """Create a business-like object for API response tests."""
    return SimpleNamespace(
        id=uuid4(),
        legal_name=legal_name,
        registration_number="REG-2026-001",
        industry_category="Agriculture",
        business_type="HYBRID",
        business_roles=["SUPPLIER", "BUYER"],
        address="Colombo, Sri Lanka",
        district="Colombo",
        contact_email="contact@example.com",
        contact_number="+94112345678",
        representative_name="Test Representative",
        verification_status="PENDING_VERIFICATION",
    )


def test_business_registration_returns_created_envelope() -> None:
    business_id = uuid4()

    db = MagicMock()
    user = MagicMock()
    user.id = uuid4()

    business = MagicMock()
    business.id = business_id
    business.verification_status = "PENDING_VERIFICATION"

    previous_overrides = app.dependency_overrides.copy()

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: user

    try:
        with patch(
            "app.api.v1.businesses.register_business",
            return_value=business,
        ):
            client = TestClient(app)

            response = client.post(
                "/api/v1/businesses",
                json={
                    "legal_name": "Green Circular Solutions",
                    "registration_number": "REG-2026-001",
                    "industry_category": "Agriculture",
                    "business_type": "HYBRID",
                    "business_roles": ["SUPPLIER", "BUYER"],
                    "membership_role": "SUPPLIER",
                    "address": "Colombo, Sri Lanka",
                    "district": "Colombo",
                    "contact_email": "contact@example.com",
                    "contact_number": "+94112345678",
                    "representative_name": "Test Representative",
                },
            )

        assert response.status_code == 201
        assert response.json() == {
            "success": True,
            "data": {
                "business_id": str(business_id),
                "verification_status": "PENDING_VERIFICATION",
            },
        }

    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)


def test_business_registration_rejects_invalid_membership_role() -> None:
    user = MagicMock()
    user.id = uuid4()

    previous_overrides = app.dependency_overrides.copy()
    app.dependency_overrides[get_current_user] = lambda: user

    try:
        client = TestClient(app)

        response = client.post(
            "/api/v1/businesses",
            json={
                "legal_name": "Green Circular Solutions",
                "business_type": "HYBRID",
                "business_roles": ["SUPPLIER"],
                "membership_role": "LABORATORY",
                "address": "Colombo, Sri Lanka",
                "district": "Colombo",
                "contact_email": "contact@example.com",
                "contact_number": "+94112345678",
                "representative_name": "Test Representative",
            },
        )

        assert response.status_code == 422
        assert response.json() == {
            "success": False,
            "error": {
                "code": "VALIDATION_ERROR",
                "message": "Request validation failed.",
            },
        }

    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)


def test_list_my_businesses_returns_one_business() -> None:
    user = MagicMock()
    user.id = uuid4()
    business = make_business()

    previous_overrides = app.dependency_overrides.copy()
    app.dependency_overrides[get_current_user] = lambda: user

    try:
        with patch(
            "app.api.v1.businesses.get_user_businesses",
            return_value=[business],
        ):
            client = TestClient(app)
            response = client.get("/api/v1/businesses/me")

        assert response.status_code == 200
        body = response.json()

        assert body["success"] is True
        assert len(body["data"]["businesses"]) == 1
        assert body["data"]["businesses"][0]["business_id"] == str(
            business.id
        )
        assert (
            body["data"]["businesses"][0]["legal_name"]
            == business.legal_name
        )

    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)


def test_list_my_businesses_returns_multiple_businesses() -> None:
    user = MagicMock()
    user.id = uuid4()

    businesses = [
        make_business("Green Circular Solutions"),
        make_business("Eco Materials Lanka"),
    ]

    previous_overrides = app.dependency_overrides.copy()
    app.dependency_overrides[get_current_user] = lambda: user

    try:
        with patch(
            "app.api.v1.businesses.get_user_businesses",
            return_value=businesses,
        ):
            client = TestClient(app)
            response = client.get("/api/v1/businesses/me")

        assert response.status_code == 200
        returned_businesses = response.json()["data"]["businesses"]

        assert len(returned_businesses) == 2
        assert returned_businesses[0]["legal_name"] == (
            "Green Circular Solutions"
        )
        assert returned_businesses[1]["legal_name"] == (
            "Eco Materials Lanka"
        )

    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)


def test_list_my_businesses_returns_empty_list_when_none_exist() -> None:
    user = MagicMock()
    user.id = uuid4()

    previous_overrides = app.dependency_overrides.copy()
    app.dependency_overrides[get_current_user] = lambda: user

    try:
        with patch(
            "app.api.v1.businesses.get_user_businesses",
            return_value=[],
        ):
            client = TestClient(app)
            response = client.get("/api/v1/businesses/me")

        assert response.status_code == 200
        assert response.json() == {
            "success": True,
            "data": {"businesses": []},
        }

    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)


def test_get_user_businesses_filters_by_user_and_active_membership() -> None:
    user_id = uuid4()
    user = MagicMock()
    user.id = user_id

    business = make_business()

    db = MagicMock()
    db.scalars.return_value.all.return_value = [business]

    result = get_user_businesses(db, user)

    assert result == [business]

    statement = db.scalars.call_args.args[0]
    compiled = statement.compile()

    # Ensure the query is scoped to the logged-in user.
    assert "business_members.user_id" in str(statement)
    assert user_id in compiled.params.values()

    # Ensure inactive memberships are excluded.
    assert "business_members.status" in str(statement)
    assert MembershipStatus.ACTIVE.value in compiled.params.values()
