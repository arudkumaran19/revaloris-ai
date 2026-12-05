"""Integration tests for standardized API error responses."""

from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import UUID, uuid4

import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from app.core.exception_handlers import register_exception_handlers
from app.schemas.material import MaterialUpdateRequest
from app.services.material_service import publish_material, update_material


def create_test_app() -> FastAPI:
    """Create a small application for testing API error handlers."""

    test_app = FastAPI()
    register_exception_handlers(test_app)

    @test_app.get("/forbidden")
    def forbidden() -> None:
        raise HTTPException(
            status_code=403,
            detail="You do not have permission to perform this action.",
        )

    @test_app.post("/materials/{passport_id}/publish")
    def unverified_business(passport_id: UUID) -> None:
        db = MagicMock()
        db.scalar.return_value = SimpleNamespace(
            listing_status="DRAFT",
            supplier_business=SimpleNamespace(
                verification_status="PENDING_VERIFICATION",
            ),
        )
        publish_material(db, uuid4(), passport_id)

    @test_app.patch("/materials/{passport_id}")
    def update_material_route(
        passport_id: UUID,
        request: MaterialUpdateRequest,
    ) -> dict[str, str | None]:
        db = MagicMock()
        db.scalar.return_value = SimpleNamespace(
            id=passport_id,
            listing_status="DRAFT",
            unit_price=None,
            price_currency=None,
            material_name="Rice Husk",
            storage_conditions="Covered dry storage",
        )
        material = update_material(db, uuid4(), passport_id, request)
        return {
            "material_name": material.material_name,
            "storage_conditions": material.storage_conditions,
        }

    @test_app.get("/not-found")
    def not_found() -> None:
        raise HTTPException(
            status_code=404,
            detail="Resource not found.",
        )

    @test_app.get("/unexpected-error")
    def unexpected_error() -> None:
        raise RuntimeError("Internal test exception")

    return test_app


def test_forbidden_response_uses_standard_error_envelope() -> None:
    client = TestClient(create_test_app())

    response = client.get("/forbidden")

    assert response.status_code == 403
    assert response.json() == {
        "success": False,
        "error": {
            "code": "PERMISSION_DENIED",
            "message": "You do not have permission to perform this action.",
        },
    }


def test_business_specific_error_code_is_preserved() -> None:
    client = TestClient(create_test_app())

    response = client.post(f"/materials/{uuid4()}/publish")

    assert response.status_code == 403
    assert response.json() == {
        "success": False,
        "error": {
            "code": "BUSINESS_NOT_VERIFIED",
            "message": "The supplier business must be ACTIVE to publish",
        },
    }


@pytest.mark.parametrize(
    "payload",
    [
        {"material_name": None},
        {"quantity": None},
    ],
)
def test_material_update_rejects_null_required_fields(
    payload: dict[str, object],
) -> None:
    client = TestClient(create_test_app())

    response = client.patch(f"/materials/{uuid4()}", json=payload)

    assert response.status_code == 422
    assert response.json() == {
        "success": False,
        "error": {
            "code": "VALIDATION_ERROR",
            "message": "Request validation failed.",
        },
    }


def test_material_update_accepts_optional_field_clearing() -> None:
    client = TestClient(create_test_app())

    response = client.patch(
        f"/materials/{uuid4()}",
        json={
            "material_name": "Updated Rice Husk",
            "storage_conditions": None,
        },
    )

    assert response.status_code == 200
    assert response.json() == {
        "material_name": "Updated Rice Husk",
        "storage_conditions": None,
    }


def test_not_found_response_uses_standard_error_envelope() -> None:
    client = TestClient(create_test_app())

    response = client.get("/not-found")

    assert response.status_code == 404
    assert response.json() == {
        "success": False,
        "error": {
            "code": "NOT_FOUND",
            "message": "Resource not found.",
        },
    }


def test_unexpected_error_returns_safe_error_envelope() -> None:
    client = TestClient(
        create_test_app(),
        raise_server_exceptions=False,
    )

    response = client.get("/unexpected-error")

    assert response.status_code == 500
    assert response.json() == {
        "success": False,
        "error": {
            "code": "INTERNAL_SERVER_ERROR",
            "message": "An unexpected server error occurred.",
        },
    }


def test_unexpected_error_does_not_log_connection_details(
    caplog: pytest.LogCaptureFixture,
) -> None:
    secret_connection_string = "postgresql://test-user:do-not-log-this@db.internal/revaloris"
    test_app = FastAPI()
    register_exception_handlers(test_app)

    @test_app.get("/database-error")
    def database_error() -> None:
        raise RuntimeError(secret_connection_string)

    response = TestClient(test_app, raise_server_exceptions=False).get("/database-error")

    assert response.status_code == 500
    assert secret_connection_string not in response.text
    assert secret_connection_string not in caplog.text
    assert all(record.exc_info is None for record in caplog.records)
