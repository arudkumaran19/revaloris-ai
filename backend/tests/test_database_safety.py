"""Tests for database target safeguards used by the pytest harness."""

import pytest

from database_safety import validate_test_database_url


def test_accepts_local_dedicated_test_database() -> None:
    url = validate_test_database_url(
        "postgresql+psycopg://test_user:test_password@127.0.0.1:5434/revaloris_test",
        "revaloris_test",
        "local",
    )

    assert url.database == "revaloris_test"


def test_accepts_github_runner_service_database() -> None:
    url = validate_test_database_url(
        "postgresql+psycopg://test_user:test_password@127.0.0.1:5432/revaloris_test",
        "revaloris_test",
        "github-runner",
    )

    assert url.host == "127.0.0.1"


def test_accepts_service_alias_only_for_container_execution_mode() -> None:
    url = validate_test_database_url(
        "postgresql+psycopg://test_user:test_password@postgres:5432/revaloris_test",
        "revaloris_test",
        "github-container",
    )

    assert url.host == "postgres"


def test_rejects_service_alias_for_local_execution() -> None:
    with pytest.raises(RuntimeError, match="host"):
        validate_test_database_url(
            "postgresql+psycopg://test_user:test_password@postgres:5432/revaloris_test",
            "revaloris_test",
            "local",
        )


@pytest.mark.parametrize(
    ("database_url", "execution_mode"),
    [
        (
            "postgresql+psycopg://test_user:test_password@localhost:5434/revaloris_test",
            "local",
        ),
        (
            "postgresql+psycopg://test_user:test_password@127.0.0.1:5432/revaloris_test",
            "local",
        ),
        (
            "postgresql+psycopg://test_user:test_password@postgres:5432/revaloris_test",
            "github-runner",
        ),
        (
            "postgresql+psycopg://test_user:test_password@postgres:5433/revaloris_test",
            "github-container",
        ),
        (
            "postgresql+psycopg://test_user:test_password@127.0.0.1:5433/revaloris_test",
            "github-runner",
        ),
        (
            "postgresql+psycopg://test_user:test_password@db.example.net:5432/revaloris_test",
            "local",
        ),
    ],
)
def test_rejects_unapproved_execution_endpoints(
    database_url: str,
    execution_mode: str,
) -> None:
    with pytest.raises(RuntimeError):
        validate_test_database_url(database_url, "revaloris_test", execution_mode)


def test_rejects_non_test_database_name() -> None:
    with pytest.raises(RuntimeError, match="end with _test"):
        validate_test_database_url(
            "postgresql+psycopg://test_user:test_password@127.0.0.1:5432/revaloris",
            "revaloris",
            "local",
        )


def test_rejects_mismatched_database_name() -> None:
    with pytest.raises(RuntimeError, match="must match"):
        validate_test_database_url(
            "postgresql+psycopg://test_user:test_password@127.0.0.1:5432/other_test",
            "revaloris_test",
            "local",
        )


def test_rejects_compose_database_endpoint() -> None:
    with pytest.raises(RuntimeError, match="Compose"):
        validate_test_database_url(
            "postgresql+psycopg://test_user:test_password@127.0.0.1:5433/revaloris_test",
            "revaloris_test",
            "github-runner",
        )


def test_rejects_remote_database_host() -> None:
    with pytest.raises(RuntimeError, match="host"):
        validate_test_database_url(
            "postgresql+psycopg://test_user:test_password@db.example.net:5432/revaloris_test",
            "revaloris_test",
            "local",
        )


def test_rejects_missing_or_malformed_execution_mode() -> None:
    for mode in ("", "runner", "docker"):
        with pytest.raises(RuntimeError, match="TEST_DATABASE_MODE"):
            validate_test_database_url(
                "postgresql+psycopg://test_user:test_password@127.0.0.1:5434/revaloris_test",
                "revaloris_test",
                mode,
            )


@pytest.mark.parametrize(
    ("database_url", "database_name"),
    [
        ("", "revaloris_test"),
        ("not-a-postgresql-url", "revaloris_test"),
        (
            "postgresql+psycopg://test_user:test_password@127.0.0.1:5434/revaloris_test",
            "",
        ),
    ],
)
def test_rejects_missing_or_malformed_database_settings(
    database_url: str,
    database_name: str,
) -> None:
    with pytest.raises(RuntimeError):
        validate_test_database_url(database_url, database_name, "local")


def test_rejects_missing_port() -> None:
    with pytest.raises(RuntimeError):
        validate_test_database_url(
            "postgresql+psycopg://test_user:test_password@127.0.0.1/revaloris_test",
            "revaloris_test",
            "local",
        )


def test_rejects_missing_credentials() -> None:
    with pytest.raises(RuntimeError, match="credentials"):
        validate_test_database_url(
            "postgresql+psycopg://127.0.0.1:5434/revaloris_test",
            "revaloris_test",
            "local",
        )
