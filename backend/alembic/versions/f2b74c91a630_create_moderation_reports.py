"""create moderation reports

Revision ID: f2b74c91a630
Revises: d34f9a2c6e10
Create Date: 2026-12-04

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "f2b74c91a630"
down_revision: str | Sequence[str] | None = "d34f9a2c6e10"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Create persisted user reports and their review-state constraints."""
    op.create_table(
        "reports",
        sa.Column("reporter_id", sa.Uuid(), nullable=False),
        sa.Column("resource_type", sa.Text(), nullable=False),
        sa.Column("resource_id", sa.Uuid(), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("details", sa.Text(), nullable=True),
        sa.Column("status", sa.Text(), server_default="OPEN", nullable=False),
        sa.Column("reviewed_by", sa.Uuid(), nullable=True),
        sa.Column("resolution_note", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.CheckConstraint(
            "status = 'OPEN' OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)",
            name="ck_reports_review_fields_required",
        ),
        sa.CheckConstraint(
            "resource_type IN ('MATERIAL_PASSPORT', 'BUSINESS', 'BUYER_REQUIREMENT')",
            name="ck_reports_resource_type_reportresourcetype",
        ),
        sa.CheckConstraint(
            "status IN ('OPEN', 'UNDER_REVIEW', 'RESOLVED_ACTION_TAKEN', 'DISMISSED')",
            name="ck_reports_status_reportstatus",
        ),
        sa.ForeignKeyConstraint(
            ["reporter_id"],
            ["users.id"],
            name="fk_reports_reporter_id_users",
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["reviewed_by"],
            ["users.id"],
            name="fk_reports_reviewed_by_users",
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_reports"),
    )
    op.create_index(
        "ix_reports_status_created_at",
        "reports",
        ["status", "created_at"],
    )
    op.create_index(
        "ix_reports_resource",
        "reports",
        ["resource_type", "resource_id"],
    )


def downgrade() -> None:
    """Remove moderation reports."""
    op.drop_index("ix_reports_resource", table_name="reports")
    op.drop_index("ix_reports_status_created_at", table_name="reports")
    op.drop_table("reports")
