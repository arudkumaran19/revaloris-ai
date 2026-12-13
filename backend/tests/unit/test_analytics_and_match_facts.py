"""Unit tests for Fix 5: impact analytics unit normalization and _material_fact hazard mapping."""

from __future__ import annotations

from datetime import UTC, datetime
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import uuid4

from app.database.enums import (
    BusinessVerificationStatus,
    ListingStatus,
    PlatformRole,
    ProvenanceSourceType,
    QuantityUnit,
    VerificationStatus,
)
from app.services import analytics_service, matching_service


def test_impact_analytics_normalizes_kg_and_tonne_without_mixing_incompatible_units() -> None:
    admin = SimpleNamespace(id=uuid4(), platform_role=PlatformRole.ADMIN.value)
    mock_db = MagicMock()

    # Execution order in get_impact_analytics when admin:
    # 1. reg_rows: [(500, "KG"), (2, "TONNE"), (100, "LITER")] -> 2500 KG (LITER excluded from mass)
    # 2. matched_ids: [uuid1]
    # 3. matched_rows: [(Decimal("1.5"), "TONNE")] -> 1500 KG
    # 4. completed_rows: [(Decimal("250"), "KG"), (Decimal("1"), "TONNE")] -> 1250 KG
    # 5. supported_rows: [(Decimal("0.5"), "TONNE")] -> 500 KG
    mock_db.execute.return_value.all.side_effect = [
        [
            (Decimal("500"), QuantityUnit.KG.value),
            (Decimal("2"), QuantityUnit.TONNE.value),
            (Decimal("100"), QuantityUnit.LITER.value),
        ],
        [(Decimal("1.5"), QuantityUnit.TONNE.value)],
        [(Decimal("250"), QuantityUnit.KG.value), (Decimal("1"), QuantityUnit.TONNE.value)],
        [(Decimal("0.5"), QuantityUnit.TONNE.value)],
    ]
    mock_db.scalars.return_value.all.return_value = [uuid4()]

    result = analytics_service.get_impact_analytics(mock_db, admin)  # type: ignore[arg-type]

    assert result.registered_quantity == Decimal("2500")
    assert result.matched_quantity == Decimal("1500")
    assert result.completed_exchange_quantity == Decimal("1250")
    assert result.supported_diversion_quantity == Decimal("500")


def test_material_fact_reads_verified_hazard_classification_and_ignores_unverified() -> None:
    now = datetime.now(UTC)

    unverified_attr = SimpleNamespace(
        attribute_name="hazard_classification",
        numeric_value=None,
        text_value="NON_HAZARDOUS",
        unit=None,
        source_type=ProvenanceSourceType.SUPPLIER_DECLARED.value,
        verification_status=VerificationStatus.SUPPLIER_DECLARED.value,
        measured_at=None,
        created_at=now,
    )
    passport_unverified = SimpleNamespace(
        id=uuid4(),
        category_id=uuid4(),
        category=SimpleNamespace(code="RICE_HUSK", is_active=True),
        material_name="Rice Husk",
        source_process="Milling",
        available_quantity=Decimal("1000"),
        quantity_unit="KG",
        availability_frequency="MONTHLY",
        district="Kurunegala",
        unit_price=None,
        price_currency=None,
        listing_status=ListingStatus.PUBLISHED.value,
        supplier_business=SimpleNamespace(
            verification_status=BusinessVerificationStatus.ACTIVE.value
        ),
        attributes=[unverified_attr],
        evidence=[],
    )
    fact_unverified = matching_service._material_fact(passport_unverified)  # type: ignore[arg-type]
    assert fact_unverified.restricted_classification is None

    verified_attr = SimpleNamespace(
        attribute_name="hazard_classification",
        numeric_value=None,
        text_value="NON_HAZARDOUS",
        unit=None,
        source_type=ProvenanceSourceType.LAB_SUBMITTED.value,
        verification_status=VerificationStatus.LAB_VERIFIED.value,
        measured_at=now,
        created_at=now,
    )
    passport_verified = SimpleNamespace(
        **{**passport_unverified.__dict__, "attributes": [verified_attr]}
    )
    fact_verified = matching_service._material_fact(passport_verified)  # type: ignore[arg-type]
    assert fact_verified.restricted_classification is False
