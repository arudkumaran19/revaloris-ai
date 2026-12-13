"""Unit tests for Fix 4: stale LAB_VERIFIED reset on spec edits and multi-org selection."""

from __future__ import annotations

from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import uuid4

import pytest
from fastapi import HTTPException

from app.database.enums import (
    AvailabilityFrequency,
    BusinessVerificationStatus,
    ListingStatus,
    QuantityUnit,
    VerificationStatus,
)
from app.schemas.lab import LabProfileCreateRequest, LabScopeEntry
from app.schemas.material import MaterialCreateRequest, MaterialUpdateRequest
from app.services import lab_verification_service, material_service


def test_update_material_resets_lab_verified_on_spec_change_and_audits(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    passport_id = uuid4()
    supplier_biz_id = uuid4()
    user_id = uuid4()

    material = SimpleNamespace(
        id=passport_id,
        supplier_business_id=supplier_biz_id,
        listing_status=ListingStatus.PUBLISHED.value,
        verification_status=VerificationStatus.LAB_VERIFIED.value,
        material_name="Raw Rice Husk",
        source_process="Paddy milling",
        description="Clean dry rice husk from single-origin mill.",
        storage_conditions="Dry warehouse",
        contamination_notes=None,
        unit_price=Decimal("45.00"),
        price_currency="USD",
        category_id=uuid4(),
    )

    mock_db = MagicMock()
    mock_db.scalar.return_value = material
    audit_calls: list[dict[str, object]] = []
    monkeypatch.setattr(
        material_service,
        "write_audit_event",
        lambda db, **kwargs: audit_calls.append(kwargs),
    )

    updated = material_service.update_material(
        mock_db,
        user_id,
        passport_id,
        MaterialUpdateRequest(source_process="Wet parboiling + milling"),
    )

    assert updated.verification_status == VerificationStatus.SUPPLIER_DECLARED.value
    mock_db.commit.assert_called_once()
    assert len(audit_calls) == 1
    assert audit_calls[0]["action"] == "MATERIAL_PASSPORT_UPDATED"
    assert audit_calls[0]["metadata"]["verification_reset"] is True  # type: ignore[index]


def test_update_material_preserves_lab_verified_on_price_only_change(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    passport_id = uuid4()
    material = SimpleNamespace(
        id=passport_id,
        supplier_business_id=uuid4(),
        listing_status=ListingStatus.PUBLISHED.value,
        verification_status=VerificationStatus.LAB_VERIFIED.value,
        material_name="Raw Rice Husk",
        source_process="Paddy milling",
        description="Clean dry rice husk from single-origin mill.",
        storage_conditions="Dry warehouse",
        contamination_notes=None,
        unit_price=Decimal("45.00"),
        price_currency="USD",
        category_id=uuid4(),
    )

    mock_db = MagicMock()
    mock_db.scalar.return_value = material
    audit_calls: list[dict[str, object]] = []
    monkeypatch.setattr(
        material_service,
        "write_audit_event",
        lambda db, **kwargs: audit_calls.append(kwargs),
    )

    updated = material_service.update_material(
        mock_db,
        uuid4(),
        passport_id,
        MaterialUpdateRequest(unit_price=Decimal("52.00"), price_currency="USD"),
    )

    assert updated.verification_status == VerificationStatus.LAB_VERIFIED.value
    assert audit_calls[0]["metadata"]["verification_reset"] is False  # type: ignore[index]


def test_create_material_allows_explicit_supplier_business_id_for_multiorg() -> None:
    biz_a = SimpleNamespace(id=uuid4(), verification_status=BusinessVerificationStatus.ACTIVE.value)
    biz_b = SimpleNamespace(id=uuid4(), verification_status=BusinessVerificationStatus.ACTIVE.value)
    member_a = SimpleNamespace(business_id=biz_a.id)
    member_b = SimpleNamespace(business_id=biz_b.id)
    category = SimpleNamespace(id=uuid4(), code="RICE_HUSK", is_active=True)

    mock_db = MagicMock()
    mock_db.execute.return_value.all.return_value = [(member_a, biz_a), (member_b, biz_b)]
    mock_db.scalar.side_effect = [category, None]

    request = MaterialCreateRequest(
        supplier_business_id=biz_b.id,
        material_name="Selected Org Rice Husk",
        category_code="RICE_HUSK",
        source_process="Milling",
        description="Clean rice husk produced in second facility.",
        quantity=Decimal("10.00"),
        unit=QuantityUnit.TONNE,
        availability_frequency=AvailabilityFrequency.MONTHLY,
        location="Kurunegala",
        district="Kurunegala",
    )

    passport = material_service.create_material(
        mock_db,
        SimpleNamespace(id=uuid4()),  # type: ignore[arg-type]
        request,
    )
    assert passport.supplier_business_id == biz_b.id


def test_create_lab_profile_allows_explicit_business_id_for_multiorg() -> None:
    biz_a_id = uuid4()
    biz_b_id = uuid4()
    memberships = [SimpleNamespace(business_id=biz_a_id), SimpleNamespace(business_id=biz_b_id)]

    mock_db = MagicMock()
    mock_db.scalars.return_value.all.side_effect = [memberships, ["RICE_HUSK"]]
    mock_db.scalar.return_value = None

    request = LabProfileCreateRequest(
        business_id=biz_b_id,
        accreditation_reference="ISO-17025-B",
        approved_scope=[
            LabScopeEntry(
                attribute_name="moisture_pct",
                methods=["ASTM D4442"],
                category_codes=["RICE_HUSK"],
            )
        ],
    )

    profile = lab_verification_service.create_lab_profile(
        mock_db,
        SimpleNamespace(id=uuid4()),  # type: ignore[arg-type]
        request,
    )
    assert profile.business_id == biz_b_id

    bad_request = request.model_copy(update={"business_id": uuid4()})
    mock_db.scalars.return_value.all.side_effect = [memberships]
    with pytest.raises(HTTPException) as exc_info:
        lab_verification_service.create_lab_profile(
            mock_db,
            SimpleNamespace(id=uuid4()),  # type: ignore[arg-type]
            bad_request,
        )
    assert exc_info.value.status_code == 403
