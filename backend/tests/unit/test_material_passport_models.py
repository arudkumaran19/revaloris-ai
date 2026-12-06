"""Tests for material passport, attribute, and evidence ORM models."""

from sqlalchemy import CheckConstraint
from sqlalchemy.orm import configure_mappers

from app.database.base import Base
from app.models import MaterialAttribute, MaterialEvidence, MaterialPassport


def test_material_models_register_expected_tables() -> None:
    assert {
        "material_passports",
        "material_attributes",
        "material_evidence",
    }.issubset(Base.metadata.tables)


def test_material_model_mappers_configure() -> None:
    configure_mappers()


def test_material_passport_has_required_defaults_and_constraints() -> None:
    table = MaterialPassport.__table__
    assert table.c.listing_status.server_default is not None
    assert table.c.verification_status.server_default is not None
    checks = [item for item in table.constraints if isinstance(item, CheckConstraint)]
    assert any("available_quantity > 0" in str(item.sqltext) for item in checks)
    assert any("unit_price" in str(item.sqltext) and ">= 0" in str(item.sqltext) for item in checks)


def test_material_attribute_requires_a_value_and_provenance() -> None:
    table = MaterialAttribute.__table__
    assert not table.c.source_type.nullable
    assert not table.c.verification_status.nullable
    checks = [item for item in table.constraints if isinstance(item, CheckConstraint)]
    assert any(
        "numeric_value IS NOT NULL OR text_value IS NOT NULL" in str(item.sqltext)
        for item in checks
    )


def test_material_evidence_has_required_uploader_and_passport_foreign_keys() -> None:
    table = MaterialEvidence.__table__
    assert not table.c.uploaded_by.nullable
    assert not table.c.file_path.nullable
    foreign_keys = {
        fk.target_fullname for fk in table.foreign_key_constraints for fk in fk.elements
    }
    assert {"material_passports.id", "users.id"}.issubset(foreign_keys)
