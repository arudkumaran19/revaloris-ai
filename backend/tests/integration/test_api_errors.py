"""Integration tests for standardized API error responses."""

from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from app.core.exception_handlers import register_exception_handlers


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
