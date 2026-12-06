import re
from ipaddress import IPv6Address, ip_address
from typing import Literal
from urllib.parse import urlsplit

from pydantic import ValidationError
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import URL, make_url
from sqlalchemy.exc import ArgumentError

SUPABASE_PROJECT_REF_PATTERN = re.compile(r"^[a-z]{20}$")


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "REVALORIS API"
    app_env: Literal["development", "test", "production"] | None = None
    api_v1_prefix: str = "/api/v1"
    frontend_origin: str = "http://localhost:5173"
    database_url: str
    supabase_url: str = ""
    supabase_jwks_url: str = ""
    supabase_issuer: str = ""
    supabase_service_role_key: str = ""
    supabase_storage_bucket: str = "revaloris-evidence-private"
    max_upload_size_bytes: int = 10_485_760
    signed_url_ttl_seconds: int = 300
    google_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    rate_limit_requests_per_minute: int = 60
    log_level: str = "INFO"


def _is_loopback_host(host: str | None) -> bool:
    if host is None:
        return True

    normalized_host = host.lower().rstrip(".")
    if normalized_host in {"localhost", "localhost.localdomain"} or normalized_host.endswith(
        ".localhost"
    ):
        return True

    try:
        address = ip_address(normalized_host)
        mapped_address = address.ipv4_mapped if isinstance(address, IPv6Address) else None
        return address.is_loopback or (mapped_address is not None and mapped_address.is_loopback)
    except ValueError:
        return False


def _is_secure_https_url(value: str) -> bool:
    if not value or any(
        marker in value.lower()
        for marker in (
            "your_project",
            "replace_me",
            "replace-me",
            "change_me",
            "changeme",
            "example.com",
            ".example/",
        )
    ):
        return False

    try:
        parsed = urlsplit(value)
        return (
            parsed.scheme == "https"
            and parsed.hostname is not None
            and not _is_loopback_host(parsed.hostname)
            and parsed.username is None
            and parsed.password is None
        )
    except ValueError:
        return False


def _secure_database_url(value: str) -> bool:
    try:
        url: URL = make_url(value)
    except (ArgumentError, TypeError, ValueError):
        return False

    sslmode = url.query.get("sslmode")
    if isinstance(sslmode, tuple):
        sslmode = sslmode[0] if sslmode else None

    return (
        url.drivername.startswith("postgresql")
        and not _is_loopback_host(url.host)
        and bool(url.username)
        and bool(url.password)
        and sslmode in {"require", "verify-ca", "verify-full"}
    )


def _supabase_project_host(value: str) -> str | None:
    """Validate the hosted Supabase URL and return its canonical project hostname."""

    if not value or value != value.strip() or "?" in value or "#" in value:
        return None
    if any(ord(character) <= 0x20 or ord(character) == 0x7F for character in value):
        return None

    try:
        parsed = urlsplit(value)
        host = parsed.hostname
        if (
            parsed.scheme != "https"
            or host is None
            or parsed.netloc != host
            or parsed.username is not None
            or parsed.password is not None
            or parsed.path != ""
        ):
            return None

        canonical_host = host
        project_ref, separator, domain = canonical_host.partition(".")
        if (
            not separator
            or domain != "supabase.co"
            or SUPABASE_PROJECT_REF_PATTERN.fullmatch(project_ref) is None
        ):
            return None
        return canonical_host
    except ValueError:
        return None


def _matches_supabase_endpoint(value: str, project_host: str, path: str) -> bool:
    if not value or value != value.strip() or "?" in value or "#" in value:
        return False
    if any(ord(character) <= 0x20 or ord(character) == 0x7F for character in value):
        return False

    try:
        parsed = urlsplit(value)
        return (
            parsed.scheme == "https"
            and parsed.hostname is not None
            and parsed.hostname == project_host
            and parsed.netloc == parsed.hostname
            and parsed.username is None
            and parsed.password is None
            and parsed.path == path
        )
    except ValueError:
        return False


def validate_runtime_settings(config: Settings) -> None:
    """Reject incomplete or insecure settings when running in production."""

    if config.app_env is None:
        raise RuntimeError("Invalid application configuration: APP_ENV must be set")
    if config.app_env != "production":
        return

    invalid_fields = []
    if not _secure_database_url(config.database_url):
        invalid_fields.append("DATABASE_URL")
    project_host = _supabase_project_host(config.supabase_url)
    if project_host is None:
        invalid_fields.append("SUPABASE_URL")
    if project_host is None or not _matches_supabase_endpoint(
        config.supabase_jwks_url,
        project_host,
        "/auth/v1/.well-known/jwks.json",
    ):
        invalid_fields.append("SUPABASE_JWKS_URL")
    if project_host is None or not _matches_supabase_endpoint(
        config.supabase_issuer,
        project_host,
        "/auth/v1",
    ):
        invalid_fields.append("SUPABASE_ISSUER")
    if not _is_secure_https_url(config.frontend_origin):
        invalid_fields.append("FRONTEND_ORIGIN")
    if config.rate_limit_requests_per_minute <= 0:
        invalid_fields.append("RATE_LIMIT_REQUESTS_PER_MINUTE")

    if invalid_fields:
        raise RuntimeError(
            "Invalid production configuration for: " + ", ".join(sorted(invalid_fields))
        )


def load_settings() -> Settings:
    """Load settings without exposing validation inputs in startup errors."""

    try:
        config = Settings()
    except ValidationError:
        raise RuntimeError("Invalid application configuration; check required settings") from None

    validate_runtime_settings(config)
    return config


settings = load_settings()
