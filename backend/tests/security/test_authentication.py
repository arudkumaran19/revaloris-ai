"""Security tests for protected API authentication."""

from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from typing import Any
from unittest.mock import MagicMock

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec, rsa
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from fastapi.testclient import TestClient

from app.main import app
from app.security import auth
from app.security.current_user import get_current_user

ISSUER = "https://project.supabase.co/auth/v1"


class StaticSigningKeyClient:
    def __init__(self, key: Any, algorithm_name: str) -> None:
        self.key = key
        self.algorithm_name = algorithm_name

    def get_signing_key_from_jwt(self, _token: str) -> SimpleNamespace:
        if not _token:
            raise ValueError("A token is required")
        return SimpleNamespace(key=self.key, algorithm_name=self.algorithm_name)


@pytest.fixture
def rsa_keys() -> tuple[Any, Any]:
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    return private_key, private_key.public_key()


def _token(
    private_key: Any,
    *,
    algorithm: str = "RS256",
    claims: dict[str, object] | None = None,
    omit_claims: tuple[str, ...] = (),
) -> str:
    now = datetime.now(UTC)
    payload: dict[str, object] = {
        "sub": "auth-user-id",
        "iss": ISSUER,
        "aud": "authenticated",
        "iat": now,
        "exp": now + timedelta(minutes=5),
    }
    if claims is not None:
        payload.update(claims)
    for claim in omit_claims:
        payload.pop(claim, None)
    return jwt.encode(payload, private_key, algorithm=algorithm)


def _credentials(token: str) -> HTTPAuthorizationCredentials:
    return HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)


def _configure_jwks(
    monkeypatch: pytest.MonkeyPatch,
    public_key: Any,
    algorithm_name: str = "RS256",
) -> None:
    monkeypatch.setattr(
        auth,
        "jwks_client",
        StaticSigningKeyClient(public_key, algorithm_name),
    )
    monkeypatch.setattr(auth.settings, "supabase_issuer", ISSUER)


def test_missing_bearer_token_returns_standard_401() -> None:
    client = TestClient(app)

    response = client.get("/api/v1/users/me")

    assert response.status_code == 401
    assert response.json() == {
        "success": False,
        "error": {
            "code": "AUTH_REQUIRED",
            "message": "Authentication required",
        },
    }


def test_valid_jwt_signature_and_claims_are_accepted(
    monkeypatch: pytest.MonkeyPatch,
    rsa_keys: tuple[Any, Any],
) -> None:
    private_key, public_key = rsa_keys
    _configure_jwks(monkeypatch, public_key)

    payload = auth.get_current_token_payload(_credentials(_token(private_key)))

    assert payload["sub"] == "auth-user-id"


@pytest.mark.parametrize(
    ("claims", "algorithm", "key_algorithm"),
    [
        ({"iss": "https://attacker.example"}, "RS256", "RS256"),
        ({"aud": "other"}, "RS256", "RS256"),
        ({"exp": datetime.now(UTC) - timedelta(minutes=1)}, "RS256", "RS256"),
        ({}, "RS512", "RS512"),
    ],
)
def test_invalid_jwt_claims_or_algorithm_are_rejected(
    monkeypatch: pytest.MonkeyPatch,
    rsa_keys: tuple[Any, Any],
    claims: dict[str, object],
    algorithm: str,
    key_algorithm: str,
) -> None:
    private_key, public_key = rsa_keys
    _configure_jwks(monkeypatch, public_key, key_algorithm)

    with pytest.raises(HTTPException) as exception:
        auth.get_current_token_payload(
            _credentials(_token(private_key, algorithm=algorithm, claims=claims))
        )

    assert exception.value.status_code == 401


def test_missing_required_jwt_claim_is_rejected(
    monkeypatch: pytest.MonkeyPatch,
    rsa_keys: tuple[Any, Any],
) -> None:
    private_key, public_key = rsa_keys
    _configure_jwks(monkeypatch, public_key)

    with pytest.raises(HTTPException) as exception:
        auth.get_current_token_payload(_credentials(_token(private_key, omit_claims=("sub",))))

    assert exception.value.status_code == 401


def test_valid_es256_jwt_is_accepted(monkeypatch: pytest.MonkeyPatch) -> None:
    private_key = ec.generate_private_key(ec.SECP256R1())
    _configure_jwks(monkeypatch, private_key.public_key(), "ES256")

    payload = auth.get_current_token_payload(_credentials(_token(private_key, algorithm="ES256")))

    assert payload["sub"] == "auth-user-id"


def test_invalid_jwt_signature_is_rejected(
    monkeypatch: pytest.MonkeyPatch,
    rsa_keys: tuple[Any, Any],
) -> None:
    _, public_key = rsa_keys
    other_private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    _configure_jwks(monkeypatch, public_key)

    with pytest.raises(HTTPException) as exception:
        auth.get_current_token_payload(_credentials(_token(other_private_key)))

    assert exception.value.status_code == 401


def test_inactive_user_is_rejected_after_jwt_validation() -> None:
    from app.database.enums import UserStatus

    db = MagicMock()
    db.scalar.return_value = SimpleNamespace(
        status=UserStatus.DEACTIVATED.value,
    )

    with pytest.raises(HTTPException) as exception:
        get_current_user({"sub": "auth-user-id"}, db)

    assert exception.value.status_code == 403


def test_admin_requires_aal2_mfa_claim() -> None:
    from app.database.enums import PlatformRole, UserStatus

    db = MagicMock()
    admin = SimpleNamespace(
        status=UserStatus.ACTIVE.value,
        platform_role=PlatformRole.ADMIN.value,
    )
    db.scalar.return_value = admin

    for insufficient_payload in ({"sub": "admin-uid"}, {"sub": "admin-uid", "aal": "aal1"}):
        with pytest.raises(HTTPException) as exception:
            get_current_user(insufficient_payload, db)
        assert exception.value.status_code == 403
        assert exception.value.detail["code"] == "MFA_REQUIRED"

    assert get_current_user({"sub": "admin-uid", "aal": "aal2"}, db) is admin


def test_non_admin_user_does_not_require_aal2() -> None:
    from app.database.enums import UserStatus

    db = MagicMock()
    regular = SimpleNamespace(status=UserStatus.ACTIVE.value, platform_role=None)
    db.scalar.return_value = regular

    assert get_current_user({"sub": "user-uid", "aal": "aal1"}, db) is regular
