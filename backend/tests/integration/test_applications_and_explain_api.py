"""Integration API tests for GET /applications and POST /matches/{id}/explain."""

from __future__ import annotations

import json
from collections.abc import Iterator
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient

from app.ai.exceptions import AIProviderTimeoutError
from app.api.v1 import matches as matches_api
from app.api.v1.matches import get_ai_explanation_runner
from app.database.enums import MatchEligibilityStatus, PlatformRole
from app.database.session import get_db
from app.main import app
from app.models.user import User
from app.security.current_user import get_current_user


class _StubExplanationRunner:
    def __init__(self, result: str | Exception) -> None:
        self._result = result

    async def run(
        self,
        *,
        agent,
        user_message: str,
        actor_id: UUID | None = None,
        resource_id: str | None = None,
    ) -> str:
        _ = (agent, user_message, actor_id, resource_id)
        if isinstance(self._result, Exception):
            raise self._result
        return self._result


def _user(role: str | None = None) -> User:
    return User(
        id=uuid4(),
        auth_uid=f"ai-api-{uuid4().hex}",
        email=f"ai-api-{uuid4().hex}@example.com",
        full_name="API Test User",
        platform_role=role,
        status="ACTIVE",
    )


def _fake_match(match_id: UUID | None = None) -> SimpleNamespace:
    return SimpleNamespace(
        id=match_id or uuid4(),
        eligibility_status=MatchEligibilityStatus.PROVISIONAL.value,
        score=Decimal("74.25"),
        breakdown={
            "process_compatibility": Decimal("24.00"),
            "quality_compatibility": Decimal("18.00"),
            "quantity_compatibility": Decimal("12.00"),
            "logistics": Decimal("8.25"),
            "economics": Decimal("8.00"),
            "supply_consistency": Decimal("4.00"),
        },
        missing_information=["moisture_content_lab_evidence"],
        explanation=None,
        passport=SimpleNamespace(material_name="Coconut Coir Residue"),
        requirement=SimpleNamespace(intended_application="Acoustic insulation board"),
    )


@pytest.fixture
def client() -> Iterator[TestClient]:
    previous = app.dependency_overrides.copy()
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)


def test_list_applications_requires_authentication(client: TestClient) -> None:
    app.dependency_overrides.pop(get_current_user, None)
    response = client.get("/api/v1/applications")
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "AUTH_REQUIRED"


def test_list_applications_returns_only_grounded_records_to_users(client: TestClient) -> None:
    app.dependency_overrides[get_current_user] = lambda: _user()
    response = client.get("/api/v1/applications")
    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True
    assert body["data"]["grounded_count"] == 4
    returned_ids = {item["id"] for item in body["data"]["applications"]}
    assert returned_ids == {"APP-RH-001", "APP-CH-001", "APP-PP-002", "APP-SD-001"}
    assert "APP-PP-001" not in returned_ids

    empty = client.get("/api/v1/applications?category_code=TEXTILE_MANUFACTURING_RESIDUE")
    assert empty.status_code == 200
    assert empty.json()["data"]["grounded_count"] == 0
    assert empty.json()["data"]["applications"] == []


def test_list_applications_blocks_include_unverified_for_non_admin(client: TestClient) -> None:
    app.dependency_overrides[get_current_user] = lambda: _user()
    response = client.get("/api/v1/applications?include_unverified=true")
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "PERMISSION_DENIED"


def test_list_applications_allows_include_unverified_for_admin(client: TestClient) -> None:
    app.dependency_overrides[get_current_user] = lambda: _user(role=PlatformRole.ADMIN.value)
    response = client.get(
        "/api/v1/applications?include_unverified=true&category_code=FOOD_PROCESSING_BYPRODUCT"
    )
    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True
    assert body["data"]["grounded_count"] == 1
    assert {item["id"] for item in body["data"]["applications"]} == {"APP-PP-001", "APP-PP-002"}


def test_explain_match_requires_authentication(client: TestClient) -> None:
    app.dependency_overrides.pop(get_current_user, None)
    response = client.post(f"/api/v1/matches/{uuid4()}/explain")
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "AUTH_REQUIRED"


def test_explain_match_returns_404_for_missing_or_unauthorized_match(client: TestClient) -> None:
    mock_db = MagicMock()
    mock_db.scalar.return_value = None
    app.dependency_overrides[get_current_user] = lambda: _user()
    app.dependency_overrides[get_db] = lambda: mock_db

    response = client.post(f"/api/v1/matches/{uuid4()}/explain")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "NOT_FOUND"


def test_explain_match_preserves_deterministic_fields_and_adds_explanation(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    fake_match = _fake_match()
    monkeypatch.setattr(matches_api, "get_authorized_match", lambda db, mid, user: fake_match)
    app.dependency_overrides[get_current_user] = lambda: _user()
    app.dependency_overrides[get_db] = lambda: MagicMock()
    app.dependency_overrides[get_ai_explanation_runner] = lambda: _StubExplanationRunner(
        json.dumps(
            {
                "explanation": (
                    "Deterministic score is 74.25/100 (PROVISIONAL). Supply moisture lab report."
                )
            }
        )
    )

    response = client.post(f"/api/v1/matches/{fake_match.id}/explain")
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["match_id"] == str(fake_match.id)
    assert data["eligibility"] == "PROVISIONAL"
    assert float(data["score"]) == 74.25
    assert data["missing_information"] == ["moisture_content_lab_evidence"]
    assert "74.25/100" in data["explanation"]
    assert fake_match.explanation == data["explanation"]


def test_explain_match_returns_cached_explanation_unless_regenerate(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    fake_match = _fake_match()
    fake_match.explanation = "Cached explanation from previous run."
    mock_db = MagicMock()
    calls = 0

    class _CountingRunner:
        async def run(self, **kwargs: object) -> str:
            nonlocal calls
            calls += 1
            return json.dumps({"explanation": "Freshly regenerated explanation."})

    monkeypatch.setattr(matches_api, "get_authorized_match", lambda db, mid, user: fake_match)
    app.dependency_overrides[get_current_user] = lambda: _user()
    app.dependency_overrides[get_db] = lambda: mock_db
    app.dependency_overrides[get_ai_explanation_runner] = lambda: _CountingRunner()

    cached_response = client.post(f"/api/v1/matches/{fake_match.id}/explain")
    assert cached_response.status_code == 200
    assert cached_response.json()["data"]["explanation"] == "Cached explanation from previous run."
    assert calls == 0
    mock_db.commit.assert_not_called()

    regen_response = client.post(f"/api/v1/matches/{fake_match.id}/explain?regenerate=true")
    assert regen_response.status_code == 200
    assert regen_response.json()["data"]["explanation"] == "Freshly regenerated explanation."
    assert fake_match.explanation == "Freshly regenerated explanation."
    assert calls == 1
    mock_db.add.assert_called_once_with(fake_match)
    mock_db.commit.assert_called_once()


def test_explain_match_returns_422_on_invalid_ai_output(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    fake_match = _fake_match()
    monkeypatch.setattr(matches_api, "get_authorized_match", lambda db, mid, user: fake_match)
    app.dependency_overrides[get_current_user] = lambda: _user()
    app.dependency_overrides[get_db] = lambda: MagicMock()
    app.dependency_overrides[get_ai_explanation_runner] = lambda: _StubExplanationRunner(
        json.dumps({"explanation": "ok", "eligibility": "ELIGIBLE"})
    )

    response = client.post(f"/api/v1/matches/{fake_match.id}/explain")
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_explain_match_returns_502_on_ai_timeout(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    fake_match = _fake_match()
    monkeypatch.setattr(matches_api, "get_authorized_match", lambda db, mid, user: fake_match)
    app.dependency_overrides[get_current_user] = lambda: _user()
    app.dependency_overrides[get_db] = lambda: MagicMock()
    app.dependency_overrides[get_ai_explanation_runner] = lambda: _StubExplanationRunner(
        AIProviderTimeoutError("Gemini timed out")
    )

    response = client.post(f"/api/v1/matches/{fake_match.id}/explain")
    assert response.status_code == 502
    assert response.json()["error"]["code"] == "UPSTREAM_ERROR"
