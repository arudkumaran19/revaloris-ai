"""HTTP-level tests for the material categories API."""

from unittest.mock import MagicMock, patch
from uuid import uuid4

from fastapi.testclient import TestClient

from app.database.session import get_db
from app.main import app
from app.security.current_user import get_current_user


def test_categories_returns_standard_success_envelope() -> None:
    """Authenticated users receive the active category list."""

    user = MagicMock()
    user.id = uuid4()

    category_id = uuid4()

    category = MagicMock()
    category.id = category_id
    category.code = "AGRICULTURAL_WASTE"
    category.label = "Agricultural Waste"
    category.parent_id = None
    category.is_active = True

    db = MagicMock()

    previous_overrides = app.dependency_overrides.copy()

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: user

    try:
        with patch(
            "app.api.v1.categories.list_active_categories",
            return_value=[category],
        ):
            client = TestClient(app)
            response = client.get("/api/v1/categories")

        assert response.status_code == 200
        assert response.json() == {
            "success": True,
            "data": {
                "categories": [
                    {
                        "id": str(category_id),
                        "code": "AGRICULTURAL_WASTE",
                        "label": "Agricultural Waste",
                        "parent_id": None,
                        "is_active": True,
                    }
                ]
            },
        }

    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)


def test_categories_rejects_unauthenticated_request() -> None:
    """Unauthenticated users cannot access the categories endpoint."""

    previous_overrides = app.dependency_overrides.copy()

    app.dependency_overrides.pop(get_current_user, None)

    try:
        client = TestClient(app)
        response = client.get("/api/v1/categories")

        assert response.status_code == 401

    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)
