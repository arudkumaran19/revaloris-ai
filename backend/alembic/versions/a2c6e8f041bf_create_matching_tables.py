"""create curated application profiles and immutable match snapshots

Revision ID: a2c6e8f041bf
Revises: d402aae586ba
Create Date: 2026-12-03 23:00:00

"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "a2c6e8f041bf"
down_revision: str | Sequence[str] | None = "d402aae586ba"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Create the application profile and match snapshot tables."""
    op.create_table(
        "application_profiles",
        sa.Column("category_id", sa.Uuid(), nullable=False),
        sa.Column("material", sa.Text(), nullable=False),
        sa.Column("application_name", sa.Text(), nullable=False),
        sa.Column("required_properties", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column(
            "processing_requirements",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
        ),
        sa.Column("limitations", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("source_references", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("source_date", sa.Date(), nullable=True),
        sa.Column(
            "validation_status",
            sa.Text(),
            server_default="PENDING_SOURCE_VERIFICATION",
            nullable=False,
        ),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.CheckConstraint(
            "validation_status IN "
            "('PENDING_SOURCE_VERIFICATION', 'CANDIDATE_WITH_SOURCES', "
            "'ESTABLISHED_REFERENCE', 'REJECTED')",
            name=op.f(
                "ck_application_profiles_validation_status_applicationvalidationstatus"
            ),
        ),
        sa.ForeignKeyConstraint(
            ["category_id"],
            ["material_categories.id"],
            name=op.f("fk_application_profiles_category_id_material_categories"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_application_profiles")),
    )
    op.create_index(
        "ix_application_profiles_category_id",
        "application_profiles",
        ["category_id"],
        unique=False,
    )
    op.create_index(
        "ix_application_profiles_validation_status",
        "application_profiles",
        ["validation_status"],
        unique=False,
    )

    op.create_table(
        "matches",
        sa.Column("matching_run_id", sa.Uuid(), nullable=False),
        sa.Column("passport_id", sa.Uuid(), nullable=False),
        sa.Column("requirement_id", sa.Uuid(), nullable=False),
        sa.Column("score", sa.Numeric(5, 2), nullable=False),
        sa.Column("breakdown", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("eligibility_status", sa.Text(), nullable=False),
        sa.Column(
            "missing_information",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
        ),
        sa.Column("explanation", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.CheckConstraint(
            "eligibility_status IN ('ELIGIBLE', 'PROVISIONAL', 'INELIGIBLE')",
            name=op.f("ck_matches_eligibility_status_matcheligibilitystatus"),
        ),
        sa.CheckConstraint(
            "eligibility_status != 'INELIGIBLE' OR score = 0",
            name=op.f("ck_matches_ck_matches_ineligible_score_zero"),
        ),
        sa.CheckConstraint(
            "score >= 0 AND score <= 100",
            name=op.f("ck_matches_ck_matches_score_range"),
        ),
        sa.ForeignKeyConstraint(
            ["passport_id"],
            ["material_passports.id"],
            name=op.f("fk_matches_passport_id_material_passports"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["requirement_id"],
            ["buyer_requirements.id"],
            name=op.f("fk_matches_requirement_id_buyer_requirements"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_matches")),
        sa.UniqueConstraint(
            "matching_run_id",
            "passport_id",
            name=op.f("uq_matches_matching_run_id"),
        ),
    )
    op.create_index(
        "ix_matches_matching_run_id",
        "matches",
        ["matching_run_id"],
        unique=False,
    )
    op.create_index(
        "ix_matches_passport_id",
        "matches",
        ["passport_id"],
        unique=False,
    )
    op.create_index(
        "ix_matches_requirement_id",
        "matches",
        ["requirement_id"],
        unique=False,
    )


def downgrade() -> None:
    """Drop match snapshots and application profiles."""
    op.drop_index("ix_matches_requirement_id", table_name="matches")
    op.drop_index("ix_matches_passport_id", table_name="matches")
    op.drop_index("ix_matches_matching_run_id", table_name="matches")
    op.drop_table("matches")
    op.drop_index(
        "ix_application_profiles_validation_status",
        table_name="application_profiles",
    )
    op.drop_index("ix_application_profiles_category_id", table_name="application_profiles")
    op.drop_table("application_profiles")
