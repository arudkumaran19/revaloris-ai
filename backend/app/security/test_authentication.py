"""Security tests for protected API authentication."""

from fastapi.testclient import TestClient

from app.main import app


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
