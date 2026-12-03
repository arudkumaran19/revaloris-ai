from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.business_member import BusinessMember
from app.models.user import User


def get_user_profile(db: Session, user: User) -> User:
    """Load the current user with their business memberships."""

    statement = (
        select(User)
        .where(User.id == user.id)
        .options(selectinload(User.memberships).selectinload(BusinessMember.business))
    )

    return db.scalar(statement) or user
