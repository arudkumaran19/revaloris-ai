"""Reusable platform-level authorization checks."""

from fastapi import HTTPException, status

from app.database.enums import PlatformRole
from app.models.user import User


def require_platform_admin(current_user: User) -> None:
    """Require the canonical platform ADMIN role."""

    if current_user.platform_role != PlatformRole.ADMIN.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Platform administrator access is required.",
        )
