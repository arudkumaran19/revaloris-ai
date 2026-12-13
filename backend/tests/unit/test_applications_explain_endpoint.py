"""Unit tests for POST /api/v1/applications/explain grounded AI Q&A endpoint."""

from __future__ import annotations

import json
from collections.abc import Iterator
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.ai.exceptions import AIProviderTimeoutError
from app.database.enums import UserStatus
from app.main import app
from app.security.current_user import get_current_user


class _StubAppRunner:
    def __init__(self, output: str | Exception) -> None:
        self._output = output

    async def run(self, **kwargs: object) -> str:
        _ = kwargs
        if isinstance(self._output, Exception):
            raise self._output
        return self._output


@pytest.fixture
def client() -> Iterator[TestClient]:
    previous = app.dependency_overrides.copy()
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)


def _user() -> SimpleNamespace:
    return SimpleNamespace(
        id=uuid4(),
        auth_uid="user-app-explain",
        email="buyer@example.com",
        full_name="Buyer User",
        platform_role=None,
        status=UserStatus.ACTIVE.value,
    )


def test_explain_applications_requires_auth(client: TestClient) -> None:
    response = client.post("/api/v1/applications/explain", json={"category_code": "RICE_HUSK"})
    assert response.status_code == 401


def test_explain_applications_returns_grounded_summary_and_sources(client: TestClient) -> None:
    from app.api.v1.applications import get_ai_application_runner

    app.dependency_overrides[get_current_user] = _user
    app.dependency_overrides[get_ai_application_runner] = lambda: _StubAppRunner(
        json.dumps(
            {
                "summary": "Rice husk silica extraction is supported by IRRI/AGRIS literature.",
                "cited_source_ids": ["SRC-IRRI-RH-01"],
            }
        )
    )

    response = client.post(
        "/api/v1/applications/explain",
        json={"category_code": "AGRICULTURAL_BYPRODUCT", "material": "rice husk"},
    )
    assert response.status_code == 200
    data = response.json()["data"]
    assert "Rice husk silica extraction" in data["summary"]
    assert data["cited_source_ids"] == ["SRC-IRRI-RH-01"]
    assert data["discovery"]["grounded_count"] >= 1


def test_explain_applications_returns_422_on_uncited_or_fake_source(client: TestClient) -> None:
    from app.api.v1.applications import get_ai_application_runner

    app.dependency_overrides[get_current_user] = _user
    app.dependency_overrides[get_ai_application_runner] = lambda: _StubAppRunner(
        json.dumps(
            {
                "summary": "Unsupported claim.",
                "cited_source_ids": ["SRC-FABRICATED-999"],
            }
        )
    )

    response = client.post(
        "/api/v1/applications/explain",
        json={"category_code": "AGRICULTURAL_BYPRODUCT"},
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_explain_applications_returns_502_on_upstream_timeout(client: TestClient) -> None:
    from app.api.v1.applications import get_ai_application_runner

    app.dependency_overrides[get_current_user] = _user
    app.dependency_overrides[get_ai_application_runner] = lambda: _StubAppRunner(
        AIProviderTimeoutError("Gemini timed out")
    )

    response = client.post(
        "/api/v1/applications/explain",
        json={"category_code": "AGRICULTURAL_BYPRODUCT"},
    )
    assert response.status_code == 502
    assert response.json()["error"]["code"] == "UPSTREAM_ERROR"
