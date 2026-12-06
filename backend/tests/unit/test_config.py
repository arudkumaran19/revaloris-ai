import pytest

from app.core.config import Settings, validate_runtime_settings

VALID_PROJECT_REF = "bvykdyhlwawojivopztl"
VALID_PROJECT_HOST = f"{VALID_PROJECT_REF}.supabase.co"


def _production_settings(**overrides: str) -> Settings:
    values = {
        "app_env": "production",
        "database_url": (
            "postgresql+psycopg://db_user:db_password@db.internal:5432/revaloris?sslmode=require"
        ),
        "frontend_origin": "https://revaloris.app",
        "supabase_url": f"https://{VALID_PROJECT_HOST}",
        "supabase_jwks_url": f"https://{VALID_PROJECT_HOST}/auth/v1/.well-known/jwks.json",
        "supabase_issuer": f"https://{VALID_PROJECT_HOST}/auth/v1",
    }
    values.update(overrides)
    return Settings(_env_file=None, **values)


def test_production_settings_require_secure_database_and_auth_endpoints() -> None:
    validate_runtime_settings(_production_settings())


def test_production_settings_reject_insecure_values_without_echoing_them() -> None:
    secret = "db_password_not_for_logs"
    settings = _production_settings(
        database_url=f"postgresql+psycopg://db_user:{secret}@localhost/revaloris",
        frontend_origin="http://localhost:5173",
        supabase_jwks_url="",
    )

    with pytest.raises(RuntimeError) as exception:
        validate_runtime_settings(settings)

    message = str(exception.value)
    assert "DATABASE_URL" in message
    assert "FRONTEND_ORIGIN" in message
    assert "SUPABASE_JWKS_URL" in message
    assert secret not in message


def test_production_settings_reject_ipv4_mapped_loopback_database_host() -> None:
    settings = _production_settings(
        database_url=(
            "postgresql+psycopg://db_user:db_password@[::ffff:127.0.0.1]:5432/"
            "revaloris?sslmode=require"
        )
    )

    with pytest.raises(RuntimeError, match="DATABASE_URL"):
        validate_runtime_settings(settings)


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("supabase_url", "http://abcdefghijklmnopqrst.supabase.co"),
        ("supabase_issuer", "https://zyxwvutsrqponmlkjihg.supabase.co/auth/v1"),
        (
            "supabase_jwks_url",
            "https://zyxwvutsrqponmlkjihg.supabase.co/auth/v1/.well-known/jwks.json",
        ),
        ("supabase_issuer", f"https://{VALID_PROJECT_HOST}/wrong/path"),
        (
            "supabase_jwks_url",
            f"https://{VALID_PROJECT_HOST}/auth/v1/wrong-jwks.json",
        ),
    ],
)
def test_production_settings_require_auth_endpoints_for_configured_project(
    field: str,
    value: str,
) -> None:
    with pytest.raises(RuntimeError, match=field.upper()):
        validate_runtime_settings(_production_settings(**{field: value}))


@pytest.mark.parametrize(
    "value",
    [
        "",
        "https://.supabase.co",
        "https://your-project-ref.supabase.co",
        "https://YOUR_PROJECT.supabase.co",
        "https://ABCDEFGHIJKLMNOPQRST.supabase.co",
        "https://short.supabase.co",
        "https://abcdefghijklmnopqrs-.supabase.co",
        "https://abc_defghijklmnopq.supabase.co",
        "https://abcdefghijklmnopqrst.extra.supabase.co",
        "https://abcdefghijklmnopqrst.supabase.co.evil.example",
        "https://abcdefghijklmnopqrst.supabase.com",
        "https://abcdefghijklmnopqrst.supabase.co/",
    ],
)
def test_production_settings_reject_malformed_or_placeholder_project_urls(value: str) -> None:
    with pytest.raises(RuntimeError, match="SUPABASE_URL"):
        validate_runtime_settings(_production_settings(supabase_url=value))


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("supabase_url", f"https://user:password@{VALID_PROJECT_HOST}"),
        ("supabase_issuer", f"https://user:password@{VALID_PROJECT_HOST}/auth/v1"),
        (
            "supabase_jwks_url",
            f"https://user:password@{VALID_PROJECT_HOST}/auth/v1/.well-known/jwks.json",
        ),
        ("supabase_url", f"https://{VALID_PROJECT_HOST}:443"),
        ("supabase_issuer", f"https://{VALID_PROJECT_HOST}:443/auth/v1"),
        (
            "supabase_jwks_url",
            f"https://{VALID_PROJECT_HOST}:443/auth/v1/.well-known/jwks.json",
        ),
        ("supabase_url", f"https://{VALID_PROJECT_HOST}:8443"),
        ("supabase_issuer", f"https://{VALID_PROJECT_HOST}:8443/auth/v1"),
        (
            "supabase_jwks_url",
            f"https://{VALID_PROJECT_HOST}:8443/auth/v1/.well-known/jwks.json",
        ),
        ("supabase_url", f"https://{VALID_PROJECT_HOST}?region=us"),
        ("supabase_issuer", f"https://{VALID_PROJECT_HOST}/auth/v1?tenant=x"),
        (
            "supabase_jwks_url",
            f"https://{VALID_PROJECT_HOST}/auth/v1/.well-known/jwks.json?key=1",
        ),
        ("supabase_url", f"https://{VALID_PROJECT_HOST}#fragment"),
        ("supabase_issuer", f"https://{VALID_PROJECT_HOST}/auth/v1#fragment"),
        (
            "supabase_jwks_url",
            f"https://{VALID_PROJECT_HOST}/auth/v1/.well-known/jwks.json#fragment",
        ),
        ("supabase_url", f"https://{VALID_PROJECT_HOST}?"),
        ("supabase_issuer", f"https://{VALID_PROJECT_HOST}/auth/v1?"),
        (
            "supabase_jwks_url",
            f"https://{VALID_PROJECT_HOST}/auth/v1/.well-known/jwks.json?",
        ),
        ("supabase_url", f"https://{VALID_PROJECT_HOST}#"),
        ("supabase_issuer", f"https://{VALID_PROJECT_HOST}/auth/v1#"),
        (
            "supabase_jwks_url",
            f"https://{VALID_PROJECT_HOST}/auth/v1/.well-known/jwks.json#",
        ),
        ("supabase_issuer", f"https://{VALID_PROJECT_HOST}/auth/v1/extra"),
        (
            "supabase_jwks_url",
            f"https://{VALID_PROJECT_HOST}/auth/v1/.well-known/jwks.json/extra",
        ),
        (
            "supabase_issuer",
            f"https://subdomain.{VALID_PROJECT_HOST}/auth/v1",
        ),
        (
            "supabase_jwks_url",
            f"https://subdomain.{VALID_PROJECT_HOST}/auth/v1/.well-known/jwks.json",
        ),
    ],
)
def test_production_settings_reject_unexpected_supabase_url_components(
    field: str,
    value: str,
) -> None:
    with pytest.raises(RuntimeError, match=field.upper()):
        validate_runtime_settings(_production_settings(**{field: value}))


def test_development_settings_allow_local_database_and_auth_placeholders() -> None:
    settings = Settings(
        _env_file=None,
        app_env="development",
        database_url="postgresql+psycopg://user:password@localhost/revaloris",
    )

    validate_runtime_settings(settings)


def test_nonproduction_settings_do_not_enforce_supabase_production_urls() -> None:
    settings = Settings(
        _env_file=None,
        app_env="test",
        database_url="postgresql+psycopg://user:password@localhost/revaloris_test",
        supabase_url="http://localhost:54321",
        supabase_issuer="http://localhost:54321/auth/v1/alternate",
        supabase_jwks_url="http://localhost:54321/auth/v1/alternate/jwks.json?debug=1",
    )

    validate_runtime_settings(settings)


def test_missing_app_environment_fails_without_exposing_other_settings(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("APP_ENV", raising=False)
    secret = "db_password_not_for_logs"
    settings = Settings(
        _env_file=None,
        database_url=f"postgresql+psycopg://db_user:{secret}@localhost/revaloris",
    )

    with pytest.raises(RuntimeError) as exception:
        validate_runtime_settings(settings)

    assert str(exception.value) == "Invalid application configuration: APP_ENV must be set"
    assert secret not in str(exception.value)
