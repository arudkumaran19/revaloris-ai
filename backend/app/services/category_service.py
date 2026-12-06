"""Business logic for material category operations."""

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.material_category import MaterialCategory
from app.models.user import User
from app.schemas.category import AdminCategoryCreateRequest, AdminCategoryUpdateRequest
from app.security.authorization import require_platform_admin
from app.services.audit_service import write_audit_event


def list_active_categories(db: Session) -> list[MaterialCategory]:
    """Return all active material categories."""

    statement = (
        select(MaterialCategory)
        .where(MaterialCategory.is_active.is_(True))
        .order_by(MaterialCategory.label.asc(), MaterialCategory.code.asc())
    )

    return list(db.scalars(statement).all())


def create_category(
    db: Session,
    current_user: User,
    request: AdminCategoryCreateRequest,
) -> MaterialCategory:
    """Create a category through the platform-admin workflow."""

    require_platform_admin(current_user)
    if (
        request.parent_id is not None
        and db.scalar(select(MaterialCategory.id).where(MaterialCategory.id == request.parent_id))
        is None
    ):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Parent material category does not exist",
        )

    category = MaterialCategory(
        code=request.code,
        label=request.label,
        description=request.description,
        parent_id=request.parent_id,
    )
    try:
        db.add(category)
        db.flush()
        write_audit_event(
            db,
            actor_id=current_user.id,
            organisation_id=None,
            action="MATERIAL_CATEGORY_CREATED",
            resource_type="MATERIAL_CATEGORY",
            resource_id=category.id,
            metadata={"code": category.code, "label": category.label},
        )
        db.commit()
        db.refresh(category)
    except IntegrityError as exc:
        db.rollback()
        constraint_name = getattr(getattr(exc.orig, "diag", None), "constraint_name", None)
        if constraint_name == "uq_material_categories_code":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Material category code already exists",
            ) from exc
        raise
    except Exception:
        db.rollback()
        raise
    return category


def update_category(
    db: Session,
    current_user: User,
    code: str,
    request: AdminCategoryUpdateRequest,
) -> MaterialCategory:
    """Update approved category metadata or deactivate the category."""

    require_platform_admin(current_user)
    category = db.scalar(
        select(MaterialCategory).where(MaterialCategory.code == code).with_for_update()
    )
    if category is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Material category not found",
        )

    changes = request.model_dump(exclude_unset=True)
    for field, value in changes.items():
        setattr(category, field, value)

    try:
        write_audit_event(
            db,
            actor_id=current_user.id,
            organisation_id=None,
            action="MATERIAL_CATEGORY_UPDATED",
            resource_type="MATERIAL_CATEGORY",
            resource_id=category.id,
            metadata={"code": category.code, "changes": changes},
        )
        db.commit()
        db.refresh(category)
    except Exception:
        db.rollback()
        raise
    return category
