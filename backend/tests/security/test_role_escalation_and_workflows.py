"""Security tests for privilege escalation and role-boundary enforcement."""

from __future__ import annotations

from collections.abc import Iterator
from unittest.mock import MagicMock
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.database.session import get_db
from app.main import app
from app.models.user import User
from app.security.current_user import get_current_user


def _standard_user(role: str | None = None) -> User:
    return User(
        id=uuid4(),
        auth_uid=f"sec-{uuid4().hex}",
        email=f"sec-{uuid4().hex}@example.com",
        full_name="Security Boundary Test User",
        platform_role=role,
        status="ACTIVE",
    )


def _empty_db() -> MagicMock:
    db = MagicMock()
    db.scalar.return_value = None
    db.scalars.return_value.all.return_value = []
    db.execute.return_value.all.return_value = []
    db.execute.return_value.scalars.return_value.all.return_value = []
    return db


@pytest.fixture
def client() -> Iterator[TestClient]:
    previous = app.dependency_overrides.copy()
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)


@pytest.mark.parametrize(
    ("method", "path", "payload"),
    [
        (
            "PATCH",
            f"/api/v1/admin/businesses/{uuid4()}/verify",
            {"decision": "ACTIVE", "reason": "Self approval attempt"},
        ),
        (
            "PATCH",
            f"/api/v1/admin/labs/{uuid4()}/verify",
            {"verification_status": "APPROVED", "reason": "Self lab approval"},
        ),
        (
            "POST",
            "/api/v1/admin/categories",
            {"code": "UNAUTHORIZED_CAT", "label": "Unauthorized Category"},
        ),
        (
            "PATCH",
            "/api/v1/admin/categories/AGRICULTURAL_BYPRODUCT",
            {"label": "Hijacked Category"},
        ),
        ("GET", "/api/v1/admin/reports", None),
        (
            "PATCH",
            f"/api/v1/admin/reports/{uuid4()}",
            {"status": "DISMISSED", "resolution_note": "Dismiss own report"},
        ),
        (
            "POST",
            f"/api/v1/admin/materials/{uuid4()}/suspend",
            {"reason": "Competitor sabotage"},
        ),
        (
            "POST",
            f"/api/v1/admin/verification-requests/{uuid4()}/assign",
            {"lab_id": str(uuid4())},
        ),
        ("GET", "/api/v1/admin/audit-logs", None),
    ],
)
def test_non_admin_is_rejected_on_all_admin_endpoints(
    client: TestClient,
    method: str,
    path: str,
    payload: dict[str, object] | None,
) -> None:
    app.dependency_overrides[get_current_user] = lambda: _standard_user(role=None)
    app.dependency_overrides[get_db] = _empty_db

    response = client.request(method, path, json=payload)
    assert response.status_code == 403
    assert response.json()["success"] is False
    assert response.json()["error"]["code"] == "PERMISSION_DENIED"


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "/api/v1/admin/reports"),
        ("GET", "/api/v1/admin/audit-logs"),
        ("GET", "/api/v1/lab/requests"),
        ("GET", "/api/v1/enquiries"),
        ("GET", "/api/v1/requirements"),
    ],
)
def test_unauthenticated_requests_are_rejected_with_401(
    client: TestClient,
    method: str,
    path: str,
) -> None:
    app.dependency_overrides.pop(get_current_user, None)
    response = client.request(method, path)
    assert response.status_code == 401
    assert response.json()["success"] is False
    assert response.json()["error"]["code"] == "AUTH_REQUIRED"


@pytest.mark.parametrize(
    "path",
    [
        "/api/v1/lab/requests",
        "/api/v1/requirements",
        "/api/v1/enquiries",
        "/api/v1/applications?include_unverified=true",
    ],
)
def test_role_scoped_endpoints_reject_user_without_qualifying_role(
    client: TestClient,
    path: str,
) -> None:
    app.dependency_overrides[get_current_user] = lambda: _standard_user(role=None)
    app.dependency_overrides[get_db] = _empty_db

    response = client.get(path)
    assert response.status_code == 403
    assert response.json()["success"] is False
    assert response.json()["error"]["code"] == "PERMISSION_DENIED"
