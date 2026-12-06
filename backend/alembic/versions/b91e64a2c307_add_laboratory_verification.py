"""add laboratory profiles, verification requests, results, and audit events

Revision ID: b91e64a2c307
Revises: c4f9a6b27d31
Create Date: 2026-12-04

"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "b91e64a2c307"
down_revision: str | Sequence[str] | None = "c4f9a6b27d31"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Create the documented laboratory verification persistence layer."""
    op.create_table(
        "lab_profiles",
        sa.Column("business_id", sa.Uuid(), nullable=False),
        sa.Column("accreditation_reference", sa.Text(), nullable=True),
        sa.Column("approved_scope", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column(
            "verification_status",
            sa.Text(),
            server_default="PENDING_VERIFICATION",
            nullable=False,
        ),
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
            "jsonb_typeof(approved_scope) = 'array' AND jsonb_array_length(approved_scope) > 0",
            name=op.f("ck_lab_profiles_approved_scope_nonempty_array"),
        ),
        sa.CheckConstraint(
            "verification_status IN ('PENDING_VERIFICATION', 'APPROVED', 'SUSPENDED', 'REJECTED')",
            name=op.f("ck_lab_profiles_verification_status_labverificationstatus"),
        ),
        sa.ForeignKeyConstraint(
            ["business_id"],
            ["businesses.id"],
            name=op.f("fk_lab_profiles_business_id_businesses"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_lab_profiles")),
        sa.UniqueConstraint("business_id", name=op.f("uq_lab_profiles_business_id")),
    )
    op.create_index(
        "ix_lab_profiles_verification_status",
        "lab_profiles",
        ["verification_status"],
        unique=False,
    )

    op.create_table(
        "verification_requests",
        sa.Column("passport_id", sa.Uuid(), nullable=False),
        sa.Column("lab_id", sa.Uuid(), nullable=True),
        sa.Column("enquiry_id", sa.Uuid(), nullable=True),
        sa.Column("requested_by", sa.Uuid(), nullable=False),
        sa.Column("requested_tests", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("status", sa.Text(), server_default="REQUESTED", nullable=False),
        sa.Column("assigned_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("sample_received_at", sa.DateTime(timezone=True), nullable=True),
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
            "jsonb_typeof(requested_tests) = 'array' AND jsonb_array_length(requested_tests) > 0",
            name=op.f("ck_verification_requests_requested_tests_nonempty_array"),
        ),
        sa.CheckConstraint(
            "status IN ('REQUESTED', 'ASSIGNED', 'SAMPLE_RECEIVED', "
            "'IN_TESTING', 'RESULTS_SUBMITTED', 'CANCELLED')",
            name=op.f("ck_verification_requests_status_verificationrequeststatus"),
        ),
        sa.ForeignKeyConstraint(
            ["passport_id"],
            ["material_passports.id"],
            name=op.f("fk_verification_requests_passport_id_material_passports"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["lab_id"],
            ["lab_profiles.id"],
            name=op.f("fk_verification_requests_lab_id_lab_profiles"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["enquiry_id"],
            ["enquiries.id"],
            name=op.f("fk_verification_requests_enquiry_id_enquiries"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["requested_by"],
            ["users.id"],
            name=op.f("fk_verification_requests_requested_by_users"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_verification_requests")),
    )
    op.create_index(
        "ix_verification_requests_passport_id",
        "verification_requests",
        ["passport_id"],
        unique=False,
    )
    op.create_index(
        "ix_verification_requests_lab_id",
        "verification_requests",
        ["lab_id"],
        unique=False,
    )
    op.create_index(
        "ix_verification_requests_enquiry_id",
        "verification_requests",
        ["enquiry_id"],
        unique=False,
    )
    op.create_index(
        "ix_verification_requests_requested_by",
        "verification_requests",
        ["requested_by"],
        unique=False,
    )
    op.create_index(
        "ix_verification_requests_status",
        "verification_requests",
        ["status"],
        unique=False,
    )

    op.create_table(
        "lab_test_results",
        sa.Column("verification_request_id", sa.Uuid(), nullable=False),
        sa.Column("attribute_name", sa.Text(), nullable=False),
        sa.Column("result_value", sa.Numeric(), nullable=True),
        sa.Column("result_text", sa.Text(), nullable=True),
        sa.Column("unit", sa.Text(), nullable=True),
        sa.Column("method", sa.Text(), nullable=False),
        sa.Column("test_date", sa.Date(), nullable=False),
        sa.Column("report_path", sa.Text(), nullable=True),
        sa.Column("submitted_by", sa.Uuid(), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "(result_value IS NOT NULL AND result_text IS NULL) OR "
            "(result_value IS NULL AND result_text IS NOT NULL)",
            name=op.f("ck_lab_test_results_exactly_one_result_value"),
        ),
        sa.CheckConstraint(
            "result_value IS NULL OR unit IS NOT NULL",
            name=op.f("ck_lab_test_results_numeric_result_requires_unit"),
        ),
        sa.CheckConstraint(
            "unit IN ('KG', 'TONNE', 'LITER', 'CUBIC_METER', 'UNIT', 'PERCENT', "
            "'MJ_PER_KG', 'MM', 'PH', 'PPM', 'DAYS', 'TEXT')",
            name=op.f("ck_lab_test_results_unit_attributeunit"),
        ),
        sa.ForeignKeyConstraint(
            ["verification_request_id"],
            ["verification_requests.id"],
            name=op.f("fk_lab_test_results_verification_request_id_verification_requests"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["submitted_by"],
            ["users.id"],
            name=op.f("fk_lab_test_results_submitted_by_users"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_lab_test_results")),
        sa.UniqueConstraint(
            "verification_request_id",
            "attribute_name",
            name=op.f("uq_lab_test_results_verification_request_id"),
        ),
    )
    op.create_index(
        "ix_lab_test_results_verification_request_id",
        "lab_test_results",
        ["verification_request_id"],
        unique=False,
    )
    op.create_index(
        "ix_lab_test_results_submitted_by",
        "lab_test_results",
        ["submitted_by"],
        unique=False,
    )

    op.create_table(
        "audit_logs",
        sa.Column("actor_id", sa.Uuid(), nullable=True),
        sa.Column("organisation_id", sa.Uuid(), nullable=True),
        sa.Column("action", sa.Text(), nullable=False),
        sa.Column("resource_type", sa.Text(), nullable=False),
        sa.Column("resource_id", sa.Uuid(), nullable=True),
        sa.Column(
            "timestamp",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("metadata", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(
            ["actor_id"],
            ["users.id"],
            name=op.f("fk_audit_logs_actor_id_users"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["organisation_id"],
            ["businesses.id"],
            name=op.f("fk_audit_logs_organisation_id_businesses"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_audit_logs")),
    )
    op.create_index("ix_audit_logs_actor_id", "audit_logs", ["actor_id"], unique=False)
    op.create_index(
        "ix_audit_logs_organisation_id",
        "audit_logs",
        ["organisation_id"],
        unique=False,
    )
    op.create_index(
        "ix_audit_logs_resource",
        "audit_logs",
        ["resource_type", "resource_id"],
        unique=False,
    )
    op.create_index("ix_audit_logs_timestamp", "audit_logs", ["timestamp"], unique=False)

    op.add_column(
        "samples",
        sa.Column("verification_request_id", sa.Uuid(), nullable=True),
    )
    op.create_foreign_key(
        op.f("fk_samples_verification_request_id_verification_requests"),
        "samples",
        "verification_requests",
        ["verification_request_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index(
        "ix_samples_verification_request_id",
        "samples",
        ["verification_request_id"],
        unique=False,
    )


def downgrade() -> None:
    """Drop the laboratory verification persistence layer."""
    op.drop_index("ix_samples_verification_request_id", table_name="samples")
    op.drop_constraint(
        op.f("fk_samples_verification_request_id_verification_requests"),
        "samples",
        type_="foreignkey",
    )
    op.drop_column("samples", "verification_request_id")

    op.drop_index("ix_audit_logs_timestamp", table_name="audit_logs")
    op.drop_index("ix_audit_logs_resource", table_name="audit_logs")
    op.drop_index("ix_audit_logs_organisation_id", table_name="audit_logs")
    op.drop_index("ix_audit_logs_actor_id", table_name="audit_logs")
    op.drop_table("audit_logs")

    op.drop_index("ix_lab_test_results_submitted_by", table_name="lab_test_results")
    op.drop_index(
        "ix_lab_test_results_verification_request_id",
        table_name="lab_test_results",
    )
    op.drop_table("lab_test_results")

    op.drop_index("ix_verification_requests_status", table_name="verification_requests")
    op.drop_index(
        "ix_verification_requests_requested_by",
        table_name="verification_requests",
    )
    op.drop_index(
        "ix_verification_requests_enquiry_id",
        table_name="verification_requests",
    )
    op.drop_index("ix_verification_requests_lab_id", table_name="verification_requests")
    op.drop_index(
        "ix_verification_requests_passport_id",
        table_name="verification_requests",
    )
    op.drop_table("verification_requests")

    op.drop_index("ix_lab_profiles_verification_status", table_name="lab_profiles")
    op.drop_table("lab_profiles")
