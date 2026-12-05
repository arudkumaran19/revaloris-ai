"""HTTP contract tests for laboratory verification routes."""

from unittest.mock import MagicMock, patch
from uuid import uuid4

from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.database.session import get_db
from app.main import app
from app.security.current_user import get_current_user


def test_lab_profile_endpoint_returns_standard_success_envelope() -> None:
    profile = MagicMock()
    profile.id = uuid4()
    profile.verification_status = "PENDING_VERIFICATION"
    user = MagicMock()
    user.id = uuid4()
    db = MagicMock()
    previous_overrides = app.dependency_overrides.copy()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: user

    try:
        with patch("app.api.v1.labs.create_lab_profile", return_value=profile):
            response = TestClient(app).post(
                "/api/v1/labs/profile",
                json={
                    "approved_scope": [
                        {
                            "attribute_name": "Moisture",
                            "methods": ["Oven dry"],
                            "category_codes": ["RICE_HUSK"],
                        }
                    ]
                },
            )

        assert response.status_code == 201
        assert response.json() == {
            "success": True,
            "data": {
                "lab_id": str(profile.id),
                "verification_status": "PENDING_VERIFICATION",
            },
        }
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)


def test_lab_results_errors_use_standard_api_error_envelope() -> None:
    user = MagicMock()
    user.id = uuid4()
    db = MagicMock()
    previous_overrides = app.dependency_overrides.copy()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: user

    try:
        with patch(
            "app.api.v1.labs.submit_lab_results",
            side_effect=HTTPException(
                status_code=409,
                detail={
                    "code": "INVALID_STATE_TRANSITION",
                    "message": "Only IN_TESTING requests can submit results.",
                },
            ),
        ):
            response = TestClient(app).post(
                f"/api/v1/lab/requests/{uuid4()}/results",
                json={
                    "results": [
                        {
                            "attribute_name": "Moisture",
                            "result_value": "3.14",
                            "unit": "PERCENT",
                            "method": "Oven dry",
                            "test_date": "2026-12-04",
                        }
                    ]
                },
            )

        assert response.status_code == 409
        assert response.json() == {
            "success": False,
            "error": {
                "code": "INVALID_STATE_TRANSITION",
                "message": "Only IN_TESTING requests can submit results.",
            },
        }
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)
