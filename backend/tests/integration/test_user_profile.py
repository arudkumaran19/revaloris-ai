"""Integration tests for the authenticated user profile endpoint."""

from unittest.mock import MagicMock, patch
from uuid import uuid4

from fastapi.testclient import TestClient

from app.database.session import get_db
from app.main import app
from app.security.current_user import get_current_user


def test_user_profile_returns_standard_success_envelope() -> None:
    user_id = uuid4()
    business_id = uuid4()

    db = MagicMock()

    user = MagicMock()
    user.id = user_id
    user.email = "harini@example.com"
    user.full_name = "Test User"
    user.platform_role = None

    membership = MagicMock()
    membership.business_id = business_id
    membership.role = "SUPPLIER"
    membership.status = "ACTIVE"
    membership.business.legal_name = "Green Circular Solutions"

    user.memberships = [membership]

    previous_overrides = app.dependency_overrides.copy()

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: user

    try:
        with patch(
            "app.api.v1.users.get_user_profile",
            return_value=user,
        ):
            client = TestClient(app)
            response = client.get("/api/v1/users/me")

        assert response.status_code == 200
        assert response.json() == {
            "success": True,
            "data": {
                "user_id": str(user_id),
                "email": "harini@example.com",
                "full_name": "Test User",
                "platform_role": None,
                "memberships": [
                    {
                        "business_id": str(business_id),
                        "business_name": "Green Circular Solutions",
                        "role": "SUPPLIER",
                        "status": "ACTIVE",
                    }
                ],
            },
        }

    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)
