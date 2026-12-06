from typing import Annotated, Any

from fastapi import Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.enums import PlatformRole, UserStatus
from app.database.session import get_db
from app.models.user import User
from app.security.auth import get_current_token_payload


def get_current_user(
    payload: Annotated[dict[str, Any], Depends(get_current_token_payload)],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    """Resolve the verified Supabase identity to an active application user."""

    auth_uid = payload.get("sub")

    if not isinstance(auth_uid, str) or not auth_uid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication identity",
        )

    user = db.scalar(select(User).where(User.auth_uid == auth_uid))

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found",
        )

    if user.status != UserStatus.ACTIVE.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is not active",
        )

    if (
        getattr(user, "platform_role", None) == PlatformRole.ADMIN.value
        and payload.get("aal") != "aal2"
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "MFA_REQUIRED",
                "message": (
                    "Multi-factor authentication (aal2) is required for administrator access."
                ),
            },
        )

    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
