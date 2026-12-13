"""Server-side private object storage adapters for evidence files."""

from __future__ import annotations

from typing import Protocol
from urllib.parse import quote, urlsplit

import httpx
from fastapi import HTTPException, status

from app.core.config import settings


class StorageClient(Protocol):
    """Minimal private storage interface injectable for API routes and tests."""

    def upload_object(
        self,
        *,
        object_path: str,
        content: bytes,
        content_type: str,
    ) -> None:
        """Persist raw bytes to the private bucket."""

    def create_signed_url(
        self,
        *,
        object_path: str,
        expires_in_seconds: int,
    ) -> str:
        """Generate a short-lived signed download URL for an existing object."""

    def delete_object(
        self,
        *,
        object_path: str,
    ) -> None:
        """Delete an object from the private bucket (used for rollback cleanup)."""


class SupabaseStorageClient:
    """HTTP adapter targeting Supabase Storage private buckets with service-role auth."""

    def __init__(
        self,
        *,
        supabase_url: str | None = None,
        service_role_key: str | None = None,
        bucket: str | None = None,
        timeout_seconds: float = 15.0,
    ) -> None:
        self._supabase_url = (supabase_url or settings.supabase_url).rstrip("/")
        self._service_role_key = service_role_key or settings.supabase_service_role_key
        self._bucket = bucket or settings.supabase_storage_bucket
        self._timeout = timeout_seconds

    def _require_configured(self) -> tuple[str, str, str]:
        if not self._supabase_url or not self._service_role_key or not self._bucket:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Private evidence storage is not configured.",
            )
        return self._supabase_url, self._service_role_key, self._bucket

    def upload_object(
        self,
        *,
        object_path: str,
        content: bytes,
        content_type: str,
    ) -> None:
        base_url, service_key, bucket = self._require_configured()
        safe_key = quote(object_path, safe="/")
        url = f"{base_url}/storage/v1/object/{quote(bucket, safe='')}/{safe_key}"
        headers = {
            "Authorization": f"Bearer {service_key}",
            "apikey": service_key,
            "Content-Type": content_type,
            "x-upsert": "false",
        }
        try:
            with httpx.Client(timeout=self._timeout) as client:
                response = client.post(url, headers=headers, content=content)
        except httpx.HTTPError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Unable to reach private evidence storage service.",
            ) from exc

        if response.status_code >= 400:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Private evidence storage upload failed.",
            )

    def create_signed_url(
        self,
        *,
        object_path: str,
        expires_in_seconds: int,
    ) -> str:
        base_url, service_key, bucket = self._require_configured()
        safe_key = quote(object_path, safe="/")
        url = f"{base_url}/storage/v1/object/sign/{quote(bucket, safe='')}/{safe_key}"
        headers = {
            "Authorization": f"Bearer {service_key}",
            "apikey": service_key,
            "Content-Type": "application/json",
        }
        try:
            with httpx.Client(timeout=self._timeout) as client:
                response = client.post(
                    url,
                    headers=headers,
                    json={"expiresIn": expires_in_seconds},
                )
        except httpx.HTTPError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Unable to generate signed download URL.",
            ) from exc

        if response.status_code >= 400:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Private evidence storage failed to sign URL.",
            )

        payload = response.json()
        signed_path = payload.get("signedURL") or payload.get("signedUrl")
        if not isinstance(signed_path, str) or not signed_path.strip():
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Private evidence storage returned an invalid signed URL payload.",
            )

        parsed = urlsplit(signed_path)
        if parsed.scheme in {"http", "https"}:
            return signed_path
        normalized = signed_path if signed_path.startswith("/") else f"/{signed_path}"
        if normalized.startswith("/storage/v1/"):
            return f"{base_url}{normalized}"
        return f"{base_url}/storage/v1{normalized}"

    def delete_object(
        self,
        *,
        object_path: str,
    ) -> None:
        base_url, service_key, bucket = self._require_configured()
        safe_key = quote(object_path, safe="/")
        url = f"{base_url}/storage/v1/object/{quote(bucket, safe='')}/{safe_key}"
        headers = {
            "Authorization": f"Bearer {service_key}",
            "apikey": service_key,
        }
        with httpx.Client(timeout=self._timeout) as client:
            client.delete(url, headers=headers)


def get_storage_client() -> StorageClient:
    """FastAPI dependency returning the configured private storage client."""

    return SupabaseStorageClient()
