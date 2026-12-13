"""Unit tests for admin queues (businesses, labs, verification requests) and material restore."""

from __future__ import annotations

from collections.abc import Iterator
from datetime import UTC, datetime
from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.database.enums import (
    BusinessType,
    BusinessVerificationStatus,
    LabVerificationStatus,
    ListingStatus,
    PlatformRole,
    UserStatus,
    VerificationRequestStatus,
)
from app.database.session import get_db
from app.main import app
from app.security.current_user import get_current_user


@pytest.fixture
def client() -> Iterator[TestClient]:
    previous = app.dependency_overrides.copy()
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)


def _admin_user() -> SimpleNamespace:
    return SimpleNamespace(
        id=uuid4(),
        auth_uid="admin-queues-test",
        email="admin@revaloris.example",
        full_name="Platform Admin",
        platform_role=PlatformRole.ADMIN.value,
        status=UserStatus.ACTIVE.value,
        amr=["totp"],
        aal="aal2",
    )


def _standard_user() -> SimpleNamespace:
    return SimpleNamespace(
        id=uuid4(),
        auth_uid="std-user-test",
        email="user@revaloris.example",
        full_name="Standard User",
        platform_role=None,
        status=UserStatus.ACTIVE.value,
    )


def test_admin_queues_reject_non_admin_users(client: TestClient) -> None:
    app.dependency_overrides[get_current_user] = _standard_user
    app.dependency_overrides[get_db] = lambda: MagicMock()

    for path in (
        "/api/v1/admin/businesses",
        "/api/v1/admin/labs",
        "/api/v1/admin/verification-requests",
    ):
        resp = client.get(path)
        assert resp.status_code == 403


def test_admin_queues_return_items_for_aal2_admin(client: TestClient) -> None:
    now = datetime.now(UTC)
    biz = SimpleNamespace(
        id=uuid4(),
        legal_name="Pending Coconut Mill",
        business_type=BusinessType.SUPPLIER.value,
        registration_number="REG-101",
        district="Kurunegala",
        verification_status=BusinessVerificationStatus.PENDING_VERIFICATION.value,
        created_at=now,
    )
    lab = SimpleNamespace(
        id=uuid4(),
        business_id=biz.id,
        business=biz,
        accreditation_reference="ISO-17025-99",
        verification_status=LabVerificationStatus.PENDING_VERIFICATION.value,
        created_at=now,
    )
    vr = SimpleNamespace(
        id=uuid4(),
        passport_id=uuid4(),
        passport=SimpleNamespace(material_name="Coconut Coir"),
        lab_id=None,
        requested_tests=["moisture_content"],
        status=VerificationRequestStatus.REQUESTED.value,
        created_at=now,
    )

    mock_db = MagicMock()
    mock_db.scalars.return_value.all.side_effect = [[biz], [lab], [vr]]
    app.dependency_overrides[get_current_user] = _admin_user
    app.dependency_overrides[get_db] = lambda: mock_db

    biz_resp = client.get("/api/v1/admin/businesses")
    assert biz_resp.status_code == 200
    assert biz_resp.json()["data"]["total"] == 1
    assert biz_resp.json()["data"]["items"][0]["legal_name"] == "Pending Coconut Mill"

    lab_resp = client.get("/api/v1/admin/labs")
    assert lab_resp.status_code == 200
    assert lab_resp.json()["data"]["items"][0]["accreditation_reference"] == "ISO-17025-99"

    vr_resp = client.get("/api/v1/admin/verification-requests")
    assert vr_resp.status_code == 200
    assert vr_resp.json()["data"]["items"][0]["material_name"] == "Coconut Coir"


def test_restore_suspended_material_transitions_to_paused(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.services import moderation_service

    passport_id = uuid4()
    material = SimpleNamespace(
        id=passport_id,
        supplier_business_id=uuid4(),
        listing_status=ListingStatus.SUSPENDED.value,
    )
    mock_db = MagicMock()
    mock_db.scalar.return_value = material
    monkeypatch.setattr(moderation_service, "write_audit_event", lambda *a, **kw: None)

    app.dependency_overrides[get_current_user] = _admin_user
    app.dependency_overrides[get_db] = lambda: mock_db

    resp = client.post(
        f"/api/v1/admin/materials/{passport_id}/restore",
        json={"reason": "Supplier submitted updated safety data."},
    )
    assert resp.status_code == 200
    assert resp.json()["data"]["listing_status"] == ListingStatus.PAUSED.value
    assert material.listing_status == ListingStatus.PAUSED.value
