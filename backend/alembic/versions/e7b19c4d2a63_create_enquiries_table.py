"""create enquiries table

Revision ID: e7b19c4d2a63
Revises: a2c6e8f041bf
Create Date: 2026-12-04

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "e7b19c4d2a63"
down_revision: str | Sequence[str] | None = "a2c6e8f041bf"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Create enquiry records linked to matches and participating businesses."""
    op.create_table(
        "enquiries",
        sa.Column("match_id", sa.Uuid(), nullable=False),
        sa.Column("supplier_business_id", sa.Uuid(), nullable=False),
        sa.Column("buyer_business_id", sa.Uuid(), nullable=False),
        sa.Column("requested_quantity", sa.Numeric(), nullable=False),
        sa.Column("quantity_unit", sa.Text(), nullable=False),
        sa.Column("proposed_price", sa.Numeric(), nullable=True),
        sa.Column("currency", sa.Text(), server_default="LKR", nullable=False),
        sa.Column("status", sa.Text(), server_default="SUBMITTED", nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "requested_quantity > 0",
            name=op.f("ck_enquiries_ck_enquiries_requested_quantity_positive"),
        ),
        sa.CheckConstraint(
            "proposed_price IS NULL OR proposed_price >= 0",
            name=op.f("ck_enquiries_ck_enquiries_proposed_price_nonnegative"),
        ),
        sa.CheckConstraint(
            "quantity_unit IN ('KG', 'TONNE', 'LITER', 'CUBIC_METER', 'UNIT')",
            name=op.f("ck_enquiries_quantity_unit_quantityunit"),
        ),
        sa.CheckConstraint(
            "status IN ('SUBMITTED', 'RECEIVED', 'UNDER_DISCUSSION', "
            "'SAMPLE_REQUESTED', 'SAMPLE_RECEIVED', 'TECHNICAL_REVIEW', "
            "'ACCEPTED', 'REJECTED', 'AGREEMENT_REACHED', 'COMPLETED', 'CANCELLED')",
            name=op.f("ck_enquiries_status_enquirystatus"),
        ),
        sa.ForeignKeyConstraint(
            ["match_id"],
            ["matches.id"],
            name=op.f("fk_enquiries_match_id_matches"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["supplier_business_id"],
            ["businesses.id"],
            name=op.f("fk_enquiries_supplier_business_id_businesses"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["buyer_business_id"],
            ["businesses.id"],
            name=op.f("fk_enquiries_buyer_business_id_businesses"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_enquiries")),
    )
    op.create_index("ix_enquiries_match_id", "enquiries", ["match_id"], unique=False)
    op.create_index(
        "ix_enquiries_supplier_business_id",
        "enquiries",
        ["supplier_business_id"],
        unique=False,
    )
    op.create_index(
        "ix_enquiries_buyer_business_id",
        "enquiries",
        ["buyer_business_id"],
        unique=False,
    )
    op.create_index("ix_enquiries_status", "enquiries", ["status"], unique=False)


def downgrade() -> None:
    """Drop the enquiry table."""
    op.drop_index("ix_enquiries_status", table_name="enquiries")
    op.drop_index("ix_enquiries_buyer_business_id", table_name="enquiries")
    op.drop_index("ix_enquiries_supplier_business_id", table_name="enquiries")
    op.drop_index("ix_enquiries_match_id", table_name="enquiries")
    op.drop_table("enquiries")
