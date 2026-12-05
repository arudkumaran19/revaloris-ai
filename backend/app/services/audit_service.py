"""Shared audit-event persistence helpers."""

from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.audit_log import AuditLog


def write_audit_event(
    db: Session,
    *,
    actor_id: UUID,
    organisation_id: UUID | None,
    action: str,
    resource_type: str,
    resource_id: UUID | None,
    metadata: dict[str, object],
) -> None:
    """Add an audit row to the caller's transaction."""

    db.add(
        AuditLog(
            actor_id=actor_id,
            organisation_id=organisation_id,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            event_metadata=metadata,
        )
    )


def list_audit_events(
    db: Session,
    *,
    resource_type: str | None,
    organisation_id: UUID | None,
    page: int,
    page_size: int,
) -> tuple[list[AuditLog], int]:
    """Return a paginated, filtered audit view for platform administrators."""

    filters = []
    if resource_type is not None:
        filters.append(AuditLog.resource_type == resource_type)
    if organisation_id is not None:
        filters.append(AuditLog.organisation_id == organisation_id)

    total = db.scalar(select(func.count(AuditLog.id)).where(*filters)) or 0
    items = list(
        db.scalars(
            select(AuditLog)
            .where(*filters)
            .order_by(AuditLog.timestamp.desc(), AuditLog.id)
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    return items, total
