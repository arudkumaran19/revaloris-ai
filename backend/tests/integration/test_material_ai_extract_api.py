"""API tests for POST /api/v1/materials/ai/extract."""

from __future__ import annotations

import json
from collections.abc import Iterator
from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient

from app.ai.exceptions import AIProviderTimeoutError
from app.api.v1.materials import get_ai_extraction_runner
from app.database.session import get_db
from app.main import app
from app.models.user import User
from app.security.current_user import get_current_user


class _StubRunner:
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


def _supplier_user() -> User:
    return User(
        id=uuid4(),
        auth_uid=f"ai-extract-{uuid4().hex}",
        email=f"ai-extract-{uuid4().hex}@example.com",
        full_name="Supplier AI Test User",
        status="ACTIVE",
    )


def _mock_db(*, is_eligible_supplier: bool) -> MagicMock:
    db = MagicMock()
    db.scalar.return_value = uuid4() if is_eligible_supplier else None
    db.scalars.return_value.all.return_value = [
        SimpleNamespace(code="AGRICULTURAL_BYPRODUCT", label="Agricultural by-product"),
        SimpleNamespace(code="FOOD_PROCESSING_BYPRODUCT", label="Food-processing by-product"),
    ]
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


def test_ai_extract_requires_authentication(client: TestClient) -> None:
    app.dependency_overrides.pop(get_current_user, None)
    response = client.post(
        "/api/v1/materials/ai/extract",
        json={"description": "We produce 300 kg of pineapple peels weekly."},
    )
    assert response.status_code == 401
    assert response.json()["success"] is False
    assert response.json()["error"]["code"] == "AUTH_REQUIRED"


def test_ai_extract_rejects_non_supplier_user(client: TestClient) -> None:
    app.dependency_overrides[get_current_user] = _supplier_user
    app.dependency_overrides[get_db] = lambda: _mock_db(is_eligible_supplier=False)
    app.dependency_overrides[get_ai_extraction_runner] = lambda: _StubRunner("{}")

    response = client.post(
        "/api/v1/materials/ai/extract",
        json={"description": "We produce 300 kg of pineapple peels weekly."},
    )
    assert response.status_code == 403
    assert response.json()["success"] is False
    assert response.json()["error"]["code"] == "PERMISSION_DENIED"


def test_ai_extract_returns_validated_draft_for_eligible_supplier(client: TestClient) -> None:
    canned = json.dumps(
        {
            "material_name": "Pineapple Peels",
            "category_code": "FOOD_PROCESSING_BYPRODUCT",
            "source_process": "Fruit Processing",
            "quantity": 300,
            "unit": "KG",
            "availability_frequency": "WEEKLY",
            "attributes": [],
            "missing_fields": ["location", "moisture_content", "storage_condition"],
        }
    )
    app.dependency_overrides[get_current_user] = _supplier_user
    app.dependency_overrides[get_db] = lambda: _mock_db(is_eligible_supplier=True)
    app.dependency_overrides[get_ai_extraction_runner] = lambda: _StubRunner(canned)

    response = client.post(
        "/api/v1/materials/ai/extract",
        json={"description": "We produce approximately 300 kg of pineapple peels weekly."},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True
    data = body["data"]
    assert data["material_name"] == "Pineapple Peels"
    assert data["category_code"] == "FOOD_PROCESSING_BYPRODUCT"
    assert data["provenance"] == "AI_EXTRACTED"
    assert data["requires_user_confirmation"] is True


def test_ai_extract_maps_malformed_model_output_to_422(client: TestClient) -> None:
    app.dependency_overrides[get_current_user] = _supplier_user
    app.dependency_overrides[get_db] = lambda: _mock_db(is_eligible_supplier=True)
    app.dependency_overrides[get_ai_extraction_runner] = lambda: _StubRunner("not valid json")

    response = client.post(
        "/api/v1/materials/ai/extract",
        json={"description": "We produce approximately 300 kg of pineapple peels weekly."},
    )

    assert response.status_code == 422
    assert response.json()["success"] is False
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_ai_extract_maps_provider_timeout_to_502(client: TestClient) -> None:
    app.dependency_overrides[get_current_user] = _supplier_user
    app.dependency_overrides[get_db] = lambda: _mock_db(is_eligible_supplier=True)
    app.dependency_overrides[get_ai_extraction_runner] = lambda: _StubRunner(
        AIProviderTimeoutError("Upstream timeout")
    )

    response = client.post(
        "/api/v1/materials/ai/extract",
        json={"description": "We produce approximately 300 kg of pineapple peels weekly."},
    )

    assert response.status_code == 502
    assert response.json()["success"] is False
    assert response.json()["error"]["code"] == "UPSTREAM_ERROR"
