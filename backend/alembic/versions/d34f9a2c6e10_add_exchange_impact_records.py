"""add transactional exchange and impact records

Revision ID: d34f9a2c6e10
Revises: b91e64a2c307
Create Date: 2026-12-04

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "d34f9a2c6e10"
down_revision: str | Sequence[str] | None = "b91e64a2c307"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Create the exchange lifecycle and one traceable record per completion."""
    op.create_table(
        "exchanges",
        sa.Column("enquiry_id", sa.Uuid(), nullable=False),
        sa.Column("confirmed_quantity", sa.Numeric(), nullable=False),
        sa.Column("quantity_unit", sa.Text(), nullable=False),
        sa.Column("agreed_price", sa.Numeric(), nullable=True),
        sa.Column("currency", sa.Text(), server_default="LKR", nullable=False),
        sa.Column("completion_evidence_path", sa.Text(), nullable=True),
        sa.Column("status", sa.Text(), server_default="AGREED", nullable=False),
        sa.Column("completion_date", sa.Date(), nullable=True),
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
            "confirmed_quantity > 0",
            name=op.f("ck_exchanges_confirmed_quantity_positive"),
        ),
        sa.CheckConstraint(
            "agreed_price IS NULL OR agreed_price >= 0",
            name=op.f("ck_exchanges_agreed_price_nonnegative"),
        ),
        sa.CheckConstraint(
            "quantity_unit IN ('KG', 'TONNE', 'LITER', 'CUBIC_METER', 'UNIT')",
            name=op.f("ck_exchanges_quantity_unit_quantityunit"),
        ),
        sa.CheckConstraint(
            "status IN ('AGREED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')",
            name=op.f("ck_exchanges_status_exchangestatus"),
        ),
        sa.ForeignKeyConstraint(
            ["enquiry_id"],
            ["enquiries.id"],
            name=op.f("fk_exchanges_enquiry_id_enquiries"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_exchanges")),
        sa.UniqueConstraint("enquiry_id", name=op.f("uq_exchanges_enquiry_id")),
    )
    op.create_index("ix_exchanges_status", "exchanges", ["status"], unique=False)

    op.create_table(
        "impact_records",
        sa.Column("exchange_id", sa.Uuid(), nullable=False),
        sa.Column("material_quantity", sa.Numeric(), nullable=False),
        sa.Column("quantity_unit", sa.Text(), nullable=False),
        sa.Column("baseline_disposal_route", sa.Text(), nullable=True),
        sa.Column("evidence_reference", sa.Text(), nullable=True),
        sa.Column(
            "verification_status",
            sa.Text(),
            server_default="EXCHANGE_RECORDED",
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.CheckConstraint(
            "material_quantity > 0",
            name=op.f("ck_impact_records_material_quantity_positive"),
        ),
        sa.CheckConstraint(
            "quantity_unit IN ('KG', 'TONNE', 'LITER', 'CUBIC_METER', 'UNIT')",
            name=op.f("ck_impact_records_quantity_unit_quantityunit"),
        ),
        sa.CheckConstraint(
            "verification_status IN "
            "('ESTIMATED_POTENTIAL', 'EXCHANGE_RECORDED', 'BASELINE_SUPPORTED')",
            name=op.f("ck_impact_records_verification_status_impactverificationstatus"),
        ),
        sa.ForeignKeyConstraint(
            ["exchange_id"],
            ["exchanges.id"],
            name=op.f("fk_impact_records_exchange_id_exchanges"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_impact_records")),
        sa.UniqueConstraint("exchange_id", name=op.f("uq_impact_records_exchange_id")),
    )
    op.create_index(
        "ix_impact_records_verification_status",
        "impact_records",
        ["verification_status"],
        unique=False,
    )


def downgrade() -> None:
    """Remove exchange and impact tables."""
    op.drop_index(
        "ix_impact_records_verification_status",
        table_name="impact_records",
    )
    op.drop_table("impact_records")
    op.drop_index("ix_exchanges_status", table_name="exchanges")
    op.drop_table("exchanges")
