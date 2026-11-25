from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "REVALORIS API"
    app_env: str = "development"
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
    gemini_model: str = "gemini-2.5-flash"
    rate_limit_requests_per_minute: int = 60
    log_level: str = "INFO"


settings = Settings()
