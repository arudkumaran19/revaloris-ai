
"""Business logic for material category operations."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.material_category import MaterialCategory


def list_active_categories(db: Session) -> list[MaterialCategory]:
    """Return all active material categories."""

    statement = (
        select(MaterialCategory)
        .where(MaterialCategory.is_active.is_(True))
        .order_by(MaterialCategory.label.asc(), MaterialCategory.code.asc())
    )

    return list(db.scalars(statement).all())
