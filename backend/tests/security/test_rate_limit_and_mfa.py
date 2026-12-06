"""Security tests for API rate limiting (ADR-008) and Admin aal2 MFA (ADR-007)."""

from __future__ import annotations

from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from typing import Any
from uuid import uuid4

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
from sqlalchemy import delete

from app.database.enums import PlatformRole, UserStatus
from app.database.session import SessionLocal
from app.main import app
from app.models.user import User
from app.security import auth
from app.security.current_user import get_current_user

ISSUER = "https://project.supabase.co/auth/v1"


class _StaticSigningKeyClient:
    def __init__(self, key: Any, algorithm_name: str = "RS256") -> None:
        self.key = key
        self.algorithm_name = algorithm_name

    def get_signing_key_from_jwt(self, _token: str) -> SimpleNamespace:
        return SimpleNamespace(key=self.key, algorithm_name=self.algorithm_name)


def _signed_jwt(private_key: Any, *, sub: str, aal: str | None) -> str:
    now = datetime.now(UTC)
    claims: dict[str, object] = {
        "sub": sub,
        "iss": ISSUER,
        "aud": "authenticated",
        "iat": now,
        "exp": now + timedelta(minutes=5),
    }
    if aal is not None:
        claims["aal"] = aal
    return jwt.encode(claims, private_key, algorithm="RS256")


@pytest.fixture
def client() -> Iterator[TestClient]:
    previous = app.dependency_overrides.copy()
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)


@pytest.fixture
def mfa_test_users():
    db = SessionLocal()
    suffix = uuid4().hex
    admin_uid = f"mfa-admin-{suffix}"
    member_uid = f"mfa-member-{suffix}"

    admin = User(
        auth_uid=admin_uid,
        email=f"{admin_uid}@example.com",
        full_name="MFA Admin",
        platform_role=PlatformRole.ADMIN.value,
        status=UserStatus.ACTIVE.value,
    )
    member = User(
        auth_uid=member_uid,
        email=f"{member_uid}@example.com",
        full_name="Regular Member",
        platform_role=None,
        status=UserStatus.ACTIVE.value,
    )
    db.add_all([admin, member])
    db.commit()
    try:
        yield {"admin": admin, "member": member}
    finally:
        db.rollback()
        db.execute(delete(User).where(User.id.in_([admin.id, member.id])))
        db.commit()
        db.close()


def test_rate_limiter_enforces_429_and_exempts_health(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    monkeypatch.setattr(auth, "jwks_client", _StaticSigningKeyClient(private_key.public_key()))
    monkeypatch.setattr(auth.settings, "supabase_issuer", ISSUER)
    limiter = app.state.rate_limiter
    prev_limit = limiter.requests_per_minute
    prev_enabled = limiter.enabled
    app.dependency_overrides.pop(get_current_user, None)

    try:
        limiter.configure(requests_per_minute=2, enabled=True)

        # Unauthenticated requests count against the client IP bucket
        first = client.get("/api/v1/users/me")
        second = client.get("/api/v1/users/me")
        third = client.get("/api/v1/users/me")

        assert first.status_code == 401
        assert second.status_code == 401
        assert third.status_code == 429
        assert third.headers.get("retry-after") is not None
        assert third.json() == {
            "success": False,
            "error": {
                "code": "RATE_LIMIT_EXCEEDED",
                "message": "Too many requests. Please wait before retrying.",
            },
        }

        # Different bearer token gets an isolated bucket
        other_caller = client.get(
            "/api/v1/users/me",
            headers={"Authorization": "Bearer distinct-caller-token"},
        )
        assert other_caller.status_code == 401

        # Public health check stays exempt even when the IP bucket is exhausted
        health = client.get("/health")
        assert health.status_code == 200
    finally:
        limiter.configure(requests_per_minute=prev_limit, enabled=prev_enabled)


def test_admin_http_endpoints_enforce_aal2_jwt_mfa(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
    mfa_test_users,
) -> None:
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    monkeypatch.setattr(auth, "jwks_client", _StaticSigningKeyClient(private_key.public_key()))
    monkeypatch.setattr(auth.settings, "supabase_issuer", ISSUER)
    app.dependency_overrides.pop(get_current_user, None)

    admin_sub = mfa_test_users["admin"].auth_uid
    member_sub = mfa_test_users["member"].auth_uid

    # Admin with aal1 is blocked with MFA_REQUIRED on admin and profile endpoints
    aal1_admin_token = _signed_jwt(private_key, sub=admin_sub, aal="aal1")
    admin_aal1_res = client.get(
        "/api/v1/admin/audit-logs",
        headers={"Authorization": f"Bearer {aal1_admin_token}"},
    )
    assert admin_aal1_res.status_code == 403
    assert admin_aal1_res.json()["error"]["code"] == "MFA_REQUIRED"

    me_aal1_res = client.get(
        "/api/v1/users/me",
        headers={"Authorization": f"Bearer {aal1_admin_token}"},
    )
    assert me_aal1_res.status_code == 403
    assert me_aal1_res.json()["error"]["code"] == "MFA_REQUIRED"

    # Admin with aal2 succeeds cleanly
    aal2_admin_token = _signed_jwt(private_key, sub=admin_sub, aal="aal2")
    admin_aal2_res = client.get(
        "/api/v1/admin/audit-logs",
        headers={"Authorization": f"Bearer {aal2_admin_token}"},
    )
    assert admin_aal2_res.status_code == 200

    # Non-admin member remains allowed at aal1
    member_token = _signed_jwt(private_key, sub=member_sub, aal="aal1")
    member_res = client.get(
        "/api/v1/users/me",
        headers={"Authorization": f"Bearer {member_token}"},
    )
    assert member_res.status_code == 200
