"""Unit tests for curated material synonym matching and list_materials evidence redaction."""

from __future__ import annotations

from datetime import UTC, datetime
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import uuid4

from fastapi.testclient import TestClient

from app.api.v1 import materials as materials_api
from app.database.enums import (
    ApplicationValidationStatus,
    AvailabilityFrequency,
    BusinessVerificationStatus,
    EvidenceType,
    ListingStatus,
    QuantityUnit,
    UserStatus,
    VerificationStatus,
)
from app.database.session import get_db
from app.main import app
from app.security.current_user import get_current_user
from app.services import matching_service
from app.services.matching_service import (
    ApplicationKnowledge,
    ApplicationProfileFact,
    MaterialFact,
    RequirementFact,
)


def test_find_application_profile_matches_material_name_containing_curated_name() -> None:
    profile = ApplicationProfileFact(
        profile_id="APP-RH-001",
        category_code="AGRICULTURAL_BYPRODUCT",
        material="Rice husk",
        application_name="Biomass energy and silica ash recovery",
        validation_status=ApplicationValidationStatus.ESTABLISHED_REFERENCE.value,
        source_ids=("SRC-IRRI-RH-01",),
        required_properties=(),
    )
    knowledge = ApplicationKnowledge(
        profiles=(profile,),
        source_ids=frozenset({"SRC-IRRI-RH-01"}),
        missing_information=(),
    )
    material = MaterialFact(
        id=uuid4(),
        category_id=uuid4(),
        category_code="AGRICULTURAL_BYPRODUCT",
        category_active=True,
        material_name="Parboiled Rice Husk",
        source_process="Paddy milling",
        available_quantity=Decimal("1000"),
        quantity_unit=QuantityUnit.KG.value,
        availability_frequency=AvailabilityFrequency.MONTHLY.value,
        district="Kurunegala",
        unit_price=Decimal("10"),
        price_currency="LKR",
        listing_status=ListingStatus.PUBLISHED.value,
        supplier_business_status=BusinessVerificationStatus.ACTIVE.value,
        attributes=(),
        evidence_types=frozenset(),
    )
    requirement = RequirementFact(
        id=uuid4(),
        category_id=material.category_id,
        category_code="AGRICULTURAL_BYPRODUCT",
        category_active=True,
        intended_application="Biomass energy and silica ash recovery",
        required_quantity=Decimal("500"),
        quantity_unit=QuantityUnit.KG.value,
        availability_frequency=AvailabilityFrequency.MONTHLY.value,
        specifications={},
        budget_per_unit=Decimal("15"),
        conventional_unit_cost=Decimal("20"),
        currency="LKR",
        preferred_district="Kurunegala",
        buyer_business_status=BusinessVerificationStatus.ACTIVE.value,
        status="ACTIVE",
        buyer_business_id=uuid4(),
    )

    result = matching_service._find_application_profile(material, requirement, knowledge)
    assert result.score == Decimal("100")
    assert result.provisional is False


def test_read_materials_redacts_evidence_for_unverified_caller(monkeypatch) -> None:
    now = datetime.now(UTC)
    passport = SimpleNamespace(
        id=uuid4(),
        supplier_business_id=uuid4(),
        category=SimpleNamespace(code="AGRICULTURAL_BYPRODUCT"),
        material_name="Rice Husk",
        source_process="Milling",
        description="Clean dry rice husk.",
        available_quantity=Decimal("1000"),
        quantity_unit=QuantityUnit.KG.value,
        availability_frequency=AvailabilityFrequency.MONTHLY.value,
        location="Kurunegala",
        district="Kurunegala",
        storage_conditions=None,
        contamination_notes=None,
        unit_price=None,
        price_currency=None,
        listing_status=ListingStatus.PUBLISHED.value,
        verification_status=VerificationStatus.EVIDENCE_ATTACHED.value,
        attributes=[],
        evidence=[
            SimpleNamespace(
                id=uuid4(),
                evidence_type=EvidenceType.LAB_CERTIFICATE.value,
                mime_type="application/pdf",
                file_size_bytes=1024,
                issuer="SGS",
                created_at=now,
            )
        ],
        created_at=now,
        updated_at=now,
    )
    unverified_user = SimpleNamespace(
        id=uuid4(),
        auth_uid="unverified-list-user",
        email="new@example.com",
        full_name="New User",
        platform_role=None,
        status=UserStatus.ACTIVE.value,
    )

    monkeypatch.setattr(materials_api, "list_materials", lambda *a, **kw: ([passport], 1))
    monkeypatch.setattr(materials_api, "_can_view_listing_evidence", lambda db, uid, mat: False)

    previous = app.dependency_overrides.copy()
    try:
        app.dependency_overrides[get_current_user] = lambda: unverified_user
        app.dependency_overrides[get_db] = lambda: MagicMock()
        with TestClient(app) as client:
            resp = client.get("/api/v1/materials")
        assert resp.status_code == 200
        assert resp.json()["data"]["items"][0]["evidence"] == []
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)
