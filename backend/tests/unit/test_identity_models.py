"""Tests for the first REVALORIS ORM model group."""

from sqlalchemy import CheckConstraint, UniqueConstraint
from sqlalchemy.orm import configure_mappers

from app.database.base import Base
from app.database.enums import (
    BusinessType,
    BusinessVerificationStatus,
    MembershipRole,
    MembershipStatus,
    PlatformRole,
    UserStatus,
)
from app.models import Business, BusinessMember, MaterialCategory, User


def test_identity_models_register_expected_tables() -> None:
    assert {
        "users",
        "businesses",
        "business_members",
        "material_categories",
    }.issubset(Base.metadata.tables)


def test_all_identity_model_mappers_configure() -> None:
    configure_mappers()


def test_user_constraints_and_defaults_are_defined() -> None:
    table = User.__table__
    unique_columns = {
        tuple(column.name for column in constraint.columns)
        for constraint in table.constraints
        if isinstance(constraint, UniqueConstraint)
    }
    check_names = {
        constraint.name
        for constraint in table.constraints
        if isinstance(constraint, CheckConstraint)
    }

    assert {("auth_uid",), ("email",)}.issubset(unique_columns)
    assert "ck_users_platform_role_platformrole" in check_names
    assert "ck_users_status_userstatus" in check_names
    assert table.c.status.server_default is not None
    assert PlatformRole.ADMIN.value == "ADMIN"
    assert {item.value for item in UserStatus} == {"ACTIVE", "SUSPENDED", "DEACTIVATED"}


def test_business_constraints_and_defaults_are_defined() -> None:
    table = Business.__table__
    check_names = {
        constraint.name
        for constraint in table.constraints
        if isinstance(constraint, CheckConstraint)
    }

    assert "ck_businesses_business_type_businesstype" in check_names
    assert "ck_businesses_verification_status_businessverificationstatus" in check_names
    assert table.c.business_roles.nullable is False
    assert table.c.verification_status.server_default is not None
    assert {item.value for item in BusinessType} == {
        "SUPPLIER",
        "BUYER",
        "LABORATORY",
        "HYBRID",
    }
    assert "PENDING_VERIFICATION" in {item.value for item in BusinessVerificationStatus}


def test_business_membership_has_composite_uniqueness_and_foreign_keys() -> None:
    table = BusinessMember.__table__
    unique_pairs = {
        tuple(column.name for column in constraint.columns)
        for constraint in table.constraints
        if isinstance(constraint, UniqueConstraint)
    }
    foreign_key_targets = {foreign_key.target_fullname for foreign_key in table.foreign_keys}

    assert ("business_id", "user_id") in unique_pairs
    assert foreign_key_targets == {"businesses.id", "users.id"}
    assert "SUPPLIER" in {item.value for item in MembershipRole}
    assert "ACTIVE" in {item.value for item in MembershipStatus}


def test_material_categories_are_dynamic_and_self_referential() -> None:
    table = MaterialCategory.__table__
    foreign_key_targets = {foreign_key.target_fullname for foreign_key in table.foreign_keys}

    assert "material_categories.id" in foreign_key_targets
    assert table.c.code.nullable is False
    assert table.c.is_active.server_default is not None
    assert table.c.parent_id.nullable is True
