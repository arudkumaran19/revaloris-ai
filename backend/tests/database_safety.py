"""Guardrails that keep automated tests on a dedicated PostgreSQL database."""

import re

from sqlalchemy.engine import URL, make_url
from sqlalchemy.exc import ArgumentError

_TEST_DATABASE_NAME = re.compile(r"^[A-Za-z0-9_]+_test$", re.IGNORECASE)
_LOCAL_TEST_ENDPOINT = ("127.0.0.1", 5434)
_GITHUB_RUNNER_ENDPOINT = ("127.0.0.1", 5432)
_GITHUB_CONTAINER_ENDPOINT = ("postgres", 5432)
_EXECUTION_MODES = {"local", "github-runner", "github-container"}


def validate_test_database_url(
    database_url: str,
    database_name: str,
    execution_mode: str,
) -> URL:
    """Validate and return the exact test URL without rewriting its target DB."""

    if not isinstance(execution_mode, str) or execution_mode not in _EXECUTION_MODES:
        raise RuntimeError("TEST_DATABASE_MODE is missing or invalid")
    if not isinstance(database_name, str) or not _TEST_DATABASE_NAME.fullmatch(database_name):
        raise RuntimeError("TEST_DATABASE_NAME must end with _test")
    if not isinstance(database_url, str) or not database_url.strip():
        raise RuntimeError("TEST_DATABASE_URL is required")

    try:
        url = make_url(database_url)
    except (ArgumentError, TypeError, ValueError):
        raise RuntimeError("TEST_DATABASE_URL must be a valid PostgreSQL URL") from None

    if not url.drivername.startswith("postgresql"):
        raise RuntimeError("TEST_DATABASE_URL must target PostgreSQL")
    if url.database != database_name:
        raise RuntimeError("TEST_DATABASE_URL database must match TEST_DATABASE_NAME")
    if not url.username or not url.password:
        raise RuntimeError("TEST_DATABASE_URL must include test database credentials")

    host = (url.host or "").lower()
    expected_host = "postgres" if execution_mode == "github-container" else "127.0.0.1"
    if host != expected_host:
        raise RuntimeError("TEST_DATABASE_URL host is not approved for this execution mode")
    if url.port == 5433:
        raise RuntimeError("Tests cannot use the Docker Compose PostgreSQL endpoint")

    endpoint = (host, url.port)
    if execution_mode == "local" and endpoint != _LOCAL_TEST_ENDPOINT:
        raise RuntimeError("Local tests must use 127.0.0.1:5434")
    if execution_mode == "github-runner" and endpoint != _GITHUB_RUNNER_ENDPOINT:
        raise RuntimeError("Runner-hosted CI tests must use 127.0.0.1:5432")
    if execution_mode == "github-container" and endpoint != _GITHUB_CONTAINER_ENDPOINT:
        raise RuntimeError("Container-hosted CI tests must use postgres:5432")

    return url
