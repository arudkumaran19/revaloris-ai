
"""create_buyer_requirements

Revision ID: d402aae586ba
Revises: db6820c0074b
Create Date: 2026-12-02 22:53:02.766268

"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "d402aae586ba"
down_revision: str | Sequence[str] | None = "db6820c0074b"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "buyer_requirements",
        sa.Column("buyer_business_id", sa.Uuid(), nullable=False),
        sa.Column("category_id", sa.Uuid(), nullable=False),
        sa.Column("intended_application", sa.Text(), nullable=False),
        sa.Column("required_quantity", sa.Numeric(), nullable=False),
        sa.Column("quantity_unit", sa.Text(), nullable=False),
        sa.Column("availability_frequency", sa.Text(), nullable=True),
        sa.Column(
            "specifications",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
        ),
        sa.Column("conventional_unit_cost", sa.Numeric(), nullable=True),
        sa.Column("budget_per_unit", sa.Numeric(), nullable=True),
        sa.Column("currency", sa.Text(), server_default="LKR", nullable=False),
        sa.Column("preferred_location", sa.Text(), nullable=True),
        sa.Column("preferred_district", sa.Text(), nullable=True),
        sa.Column("status", sa.Text(), server_default="DRAFT", nullable=False),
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
            "availability_frequency IN "
            "('ONE_OFF', 'DAILY', 'WEEKLY', 'MONTHLY', 'SEASONAL', 'CONTINUOUS')",
            name=op.f(
                "ck_buyer_requirements_availability_frequency_availabilityfrequency"
            ),
        ),
        sa.CheckConstraint(
            "quantity_unit IN ('KG', 'TONNE', 'LITER', 'CUBIC_METER', 'UNIT')",
            name=op.f("ck_buyer_requirements_quantity_unit_quantityunit"),
        ),
        sa.CheckConstraint(
            "status IN ('DRAFT', 'ACTIVE', 'PAUSED', 'FULFILLED', 'ARCHIVED')",
            name=op.f("ck_buyer_requirements_status_requirementstatus"),
        ),
        sa.CheckConstraint(
            "budget_per_unit IS NULL OR budget_per_unit >= 0",
            name=op.f(
                "ck_buyer_requirements_ck_buyer_requirements_budget_nonnegative"
            ),
        ),
        sa.CheckConstraint(
            "conventional_unit_cost IS NULL OR conventional_unit_cost >= 0",
            name=op.f(
                "ck_buyer_requirements_ck_buyer_requirements_conventional_cost_nonnegative"
            ),
        ),
        sa.CheckConstraint(
            "required_quantity > 0",
            name=op.f(
                "ck_buyer_requirements_ck_buyer_requirements_quantity_positive"
            ),
        ),
        sa.ForeignKeyConstraint(
            ["buyer_business_id"],
            ["businesses.id"],
            name=op.f("fk_buyer_requirements_buyer_business_id_businesses"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["category_id"],
            ["material_categories.id"],
            name=op.f("fk_buyer_requirements_category_id_material_categories"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_buyer_requirements")),
    )

    op.create_index(
        "ix_buyer_requirements_buyer_business_id",
        "buyer_requirements",
        ["buyer_business_id"],
        unique=False,
    )
    op.create_index(
        "ix_buyer_requirements_category_id",
        "buyer_requirements",
        ["category_id"],
        unique=False,
    )
    op.create_index(
        "ix_buyer_requirements_status",
        "buyer_requirements",
        ["status"],
        unique=False,
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(
        "ix_buyer_requirements_status",
        table_name="buyer_requirements",
    )
    op.drop_index(
        "ix_buyer_requirements_category_id",
        table_name="buyer_requirements",
    )
    op.drop_index(
        "ix_buyer_requirements_buyer_business_id",
        table_name="buyer_requirements",
    )
    op.drop_table("buyer_requirements")
