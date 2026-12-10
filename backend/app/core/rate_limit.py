"""In-memory per-caller rate limiter for the single-instance MVP API."""

from __future__ import annotations

import hashlib
import math
import threading
import time
from collections import defaultdict, deque
from collections.abc import Awaitable, Callable

from fastapi import Request, Response
from fastapi.responses import JSONResponse

from app.schemas.common import ApiErrorDetail, ApiErrorResponse


class InMemoryRateLimiter:
    """Thread-safe sliding-window HTTP request limiter (ADR-008)."""

    def __init__(
        self,
        *,
        requests_per_minute: int = 60,
        enabled: bool = True,
        window_seconds: float = 60.0,
    ) -> None:
        self._requests_per_minute = max(1, requests_per_minute)
        self._enabled = enabled
        self._window_seconds = window_seconds
        self._lock = threading.Lock()
        self._buckets: dict[str, deque[float]] = defaultdict(deque)

    @property
    def enabled(self) -> bool:
        return self._enabled

    @property
    def requests_per_minute(self) -> int:
        return self._requests_per_minute

    def configure(
        self,
        *,
        requests_per_minute: int | None = None,
        enabled: bool | None = None,
    ) -> None:
        """Update rate-limit configuration cleanly (used by tests)."""
        with self._lock:
            if requests_per_minute is not None:
                self._requests_per_minute = max(1, requests_per_minute)
            if enabled is not None:
                self._enabled = enabled
            self._buckets.clear()

    def reset(self) -> None:
        """Clear all recorded request timestamps."""
        with self._lock:
            self._buckets.clear()

    def check(self, key: str) -> tuple[bool, int]:
        """Record one request for key and return (allowed, retry_after_seconds)."""
        now = time.monotonic()
        cutoff = now - self._window_seconds

        with self._lock:
            if len(self._buckets) > 1024:
                stale_keys = [
                    existing_key
                    for existing_key, timestamps in self._buckets.items()
                    if not timestamps or timestamps[-1] <= cutoff
                ]
                for stale_key in stale_keys:
                    del self._buckets[stale_key]

            bucket = self._buckets[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()

            if len(bucket) >= self._requests_per_minute:
                oldest = bucket[0]
                retry_after = max(1, math.ceil(self._window_seconds - (now - oldest)))
                return False, retry_after

            bucket.append(now)
            return True, 0


def resolve_rate_limit_key(request: Request) -> str:
    """Derive a collision-resistant caller bucket key without trusting proxy spoofing."""
    auth_header = request.headers.get("authorization", "")
    if auth_header.lower().startswith("bearer ") and len(auth_header) > 7:
        token_hash = hashlib.sha256(auth_header[7:].strip().encode("utf-8")).hexdigest()[:16]
        return f"bearer:{token_hash}"

    client_host = request.client.host if request.client else "unknown"
    return f"ip:{client_host}"


async def enforce_rate_limit(
    limiter: InMemoryRateLimiter,
    request: Request,
    call_next: Callable[[Request], Awaitable[Response]],
    *,
    api_prefix: str,
) -> Response:
    """Enforce sliding-window limits on API routes while keeping health probes exempt."""
    if (
        not limiter.enabled
        or request.method == "OPTIONS"
        or not request.url.path.startswith(f"{api_prefix}/")
    ):
        return await call_next(request)

    key = resolve_rate_limit_key(request)
    allowed, retry_after = limiter.check(key)
    if not allowed:
        payload = ApiErrorResponse(
            error=ApiErrorDetail(
                code="RATE_LIMIT_EXCEEDED",
                message="Too many requests. Please wait before retrying.",
            )
        )
        return JSONResponse(
            status_code=429,
            headers={"Retry-After": str(retry_after)},
            content=payload.model_dump(mode="json"),
        )

    return await call_next(request)
