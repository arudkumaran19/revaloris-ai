"""create samples table

Revision ID: c4f9a6b27d31
Revises: e7b19c4d2a63
Create Date: 2026-12-04

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "c4f9a6b27d31"
down_revision: str | Sequence[str] | None = "e7b19c4d2a63"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Create traceable samples linked to enquiries."""
    op.create_table(
        "samples",
        sa.Column("enquiry_id", sa.Uuid(), nullable=False),
        sa.Column("sample_reference", sa.Text(), nullable=False),
        sa.Column("status", sa.Text(), server_default="REQUESTED", nullable=False),
        sa.Column("dispatched_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("received_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.CheckConstraint(
            "status IN ('REQUESTED', 'DISPATCHED', 'RECEIVED', 'TESTED', 'CANCELLED')",
            name=op.f("ck_samples_status_samplestatus"),
        ),
        sa.ForeignKeyConstraint(
            ["enquiry_id"],
            ["enquiries.id"],
            name=op.f("fk_samples_enquiry_id_enquiries"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_samples")),
        sa.UniqueConstraint(
            "sample_reference",
            name=op.f("uq_samples_sample_reference"),
        ),
    )
    op.create_index("ix_samples_enquiry_id", "samples", ["enquiry_id"], unique=False)
    op.create_index("ix_samples_status", "samples", ["status"], unique=False)


def downgrade() -> None:
    """Drop the samples table."""
    op.drop_index("ix_samples_status", table_name="samples")
    op.drop_index("ix_samples_enquiry_id", table_name="samples")
    op.drop_table("samples")
