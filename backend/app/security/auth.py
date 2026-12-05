from typing import Annotated, Any

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import InvalidTokenError, PyJWKClient, PyJWKClientError

from app.core.config import settings

bearer_scheme = HTTPBearer(auto_error=False)

jwks_client = PyJWKClient(settings.supabase_jwks_url) if settings.supabase_jwks_url else None
SUPPORTED_SIGNING_ALGORITHMS = frozenset({"ES256", "RS256"})


def get_current_token_payload(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None,
        Depends(bearer_scheme),
    ],
) -> dict[str, Any]:
    """Verify a Supabase access token and return its validated claims."""

    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )

    if jwks_client is None or not settings.supabase_issuer:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication service is not configured",
        )

    try:
        signing_key = jwks_client.get_signing_key_from_jwt(credentials.credentials)
        if signing_key.algorithm_name not in SUPPORTED_SIGNING_ALGORITHMS:
            raise InvalidTokenError("Unsupported signing algorithm")

        payload = jwt.decode(
            credentials.credentials,
            signing_key.key,
            algorithms=[signing_key.algorithm_name],
            audience="authenticated",
            issuer=settings.supabase_issuer,
            options={
                "require": ["exp", "iat", "sub", "iss", "aud"],
            },
        )

        return payload

    except (InvalidTokenError, PyJWKClientError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired access token",
        ) from exc
