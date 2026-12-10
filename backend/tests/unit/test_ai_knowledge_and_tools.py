"""Unit and security tests for knowledge grounding and AI tool boundaries."""

from __future__ import annotations

import asyncio
import json
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch
from uuid import uuid4

import pytest
from fastapi import HTTPException

from app.ai.exceptions import AIAuthorizationError
from app.ai.schemas import ActorContext, ApplicationProfileRecord
from app.ai.tools.categories import get_material_categories
from app.ai.tools.extraction import extract_material_attributes
from app.ai.tools.knowledge_search import (
    NO_GROUNDED_RECORD_NOTICE,
    search_application_knowledge,
)
from app.ai.tools.matching import (
    calculate_material_matches,
    get_authorised_match_payload,
    get_authorised_material_passport,
    get_authorised_requirement,
)
from app.ai.tools.value_calculator import calculate_circular_value
from app.database.enums import ApplicationValidationStatus, PlatformRole
from app.models.application_profile import ApplicationProfile
from app.models.material_category import MaterialCategory
from app.schemas.value import ValueCalculationRequest
from app.services.value_service import calculate_circular_value as service_value


def test_repo_knowledge_profiles_match_schema_and_block_unverified_records() -> None:
    repo_knowledge = Path(__file__).resolve().parents[3] / "knowledge"
    profiles = json.loads(
        (repo_knowledge / "application_profiles.json").read_text(encoding="utf-8")
    )
    for item in profiles:
        ApplicationProfileRecord.model_validate(item)

    # Repo knowledge contains curated grounded records plus unverified drafts (APP-PP-001).
    # Default search must never surface PENDING_SOURCE_VERIFICATION records.
    food_result = search_application_knowledge(
        category_code="FOOD_PROCESSING_BYPRODUCT",
        knowledge_dir=repo_knowledge,
    )
    assert food_result.grounded_count == 1
    assert [item.id for item in food_result.applications] == ["APP-PP-002"]

    textile_result = search_application_knowledge(
        category_code="TEXTILE_MANUFACTURING_RESIDUE",
        knowledge_dir=repo_knowledge,
    )
    assert textile_result.grounded_count == 0
    assert textile_result.applications == []
    assert textile_result.notice == NO_GROUNDED_RECORD_NOTICE


def test_grounded_search_returns_only_profiles_with_resolving_sources(tmp_path: Path) -> None:
    (tmp_path / "material_categories.json").write_text(
        json.dumps([{"code": "AGRICULTURAL_BYPRODUCT", "label": "Agricultural by-product"}]),
        encoding="utf-8",
    )
    (tmp_path / "sources.json").write_text(
        json.dumps(
            [
                {
                    "id": "SRC-001",
                    "title": "Sample Curated Study",
                    "publisher": "Research Institute",
                    "publication_date": "2025-01-15",
                    "citation_or_url": "https://example.org/study",
                }
            ]
        ),
        encoding="utf-8",
    )
    (tmp_path / "application_profiles.json").write_text(
        json.dumps(
            [
                {
                    "id": "APP-VALID-001",
                    "category_code": "AGRICULTURAL_BYPRODUCT",
                    "material": "Rice husk",
                    "application": "Biomass boiler fuel",
                    "required_properties": ["moisture_content", "ash_content"],
                    "processing_requirements": ["Drying below 15% moisture"],
                    "limitations": ["High silica ash content"],
                    "source_date": "2025-01-15",
                    "validation_status": "ESTABLISHED_REFERENCE",
                    "source_ids": ["SRC-001"],
                },
                {
                    "id": "APP-UNRESOLVABLE-002",
                    "category_code": "AGRICULTURAL_BYPRODUCT",
                    "material": "Rice husk",
                    "application": "Unverified claim",
                    "required_properties": ["moisture_content"],
                    "processing_requirements": ["Unknown"],
                    "limitations": ["Missing source"],
                    "source_date": None,
                    "validation_status": "ESTABLISHED_REFERENCE",
                    "source_ids": ["SRC-MISSING"],
                },
            ]
        ),
        encoding="utf-8",
    )

    result = search_application_knowledge(
        category_code="AGRICULTURAL_BYPRODUCT",
        knowledge_dir=tmp_path,
    )
    assert result.grounded_count == 1
    assert result.applications[0].id == "APP-VALID-001"
    assert result.notice is None


def test_tool_permission_boundaries_block_unauthorised_actors() -> None:
    buyer_actor = ActorContext(
        user_id=uuid4(),
        buyer_business_ids=frozenset({uuid4()}),
    )
    db = MagicMock()

    with pytest.raises(AIAuthorizationError):
        get_authorised_material_passport(uuid4(), buyer_actor, db)

    other_business_id = uuid4()
    db.scalar.return_value = SimpleNamespace(
        id=uuid4(),
        buyer_business_id=other_business_id,
        category=SimpleNamespace(code="AGRICULTURAL_BYPRODUCT"),
        intended_application="Biomass",
        required_quantity=Decimal("100"),
        quantity_unit="KG",
        availability_frequency="WEEKLY",
        preferred_district="Colombo",
        status="ACTIVE",
    )
    with pytest.raises(AIAuthorizationError):
        get_authorised_requirement(uuid4(), buyer_actor, db)

    supplier_only_actor = ActorContext(
        user_id=uuid4(),
        supplier_business_ids=frozenset({uuid4()}),
    )
    user = SimpleNamespace(id=supplier_only_actor.user_id, platform_role=None)
    with pytest.raises(AIAuthorizationError):
        calculate_material_matches(
            uuid4(),
            supplier_only_actor,
            db,
            user,  # type: ignore[arg-type]
        )

    mismatch_user = SimpleNamespace(id=uuid4(), platform_role=None)
    with pytest.raises(AIAuthorizationError):
        get_authorised_match_payload(
            uuid4(),
            buyer_actor,
            db,
            mismatch_user,  # type: ignore[arg-type]
        )


def test_authorised_passport_summary_minimizes_pii_and_storage_paths() -> None:
    supplier_biz_id = uuid4()
    user_id = uuid4()
    actor = ActorContext(
        user_id=user_id,
        platform_role=PlatformRole.ADMIN,
        supplier_business_ids=frozenset({supplier_biz_id}),
    )
    passport_id = uuid4()
    fake_passport = SimpleNamespace(
        id=passport_id,
        supplier_business_id=supplier_biz_id,
        category=SimpleNamespace(code="AGRICULTURAL_BYPRODUCT"),
        material_name="Rice Husk",
        source_process="Milling",
        available_quantity=Decimal("500"),
        quantity_unit="KG",
        availability_frequency="WEEKLY",
        district="Anuradhapura",
        listing_status="DRAFT",
        verification_status="SUPPLIER_DECLARED",
        attributes=[],
        evidence=[SimpleNamespace(file_path="private/secret.pdf")],
    )
    db = MagicMock()
    from unittest.mock import patch

    with patch("app.ai.tools.matching.get_material", return_value=fake_passport):
        summary = get_authorised_material_passport(passport_id, actor, db)

    dumped = summary.model_dump()
    assert "file_path" not in dumped
    assert "contact_email" not in dumped
    assert summary.material_name == "Rice Husk"


def test_authorised_requirement_raises_404_when_missing() -> None:
    actor = ActorContext(user_id=uuid4(), buyer_business_ids=frozenset({uuid4()}))
    db = MagicMock()
    db.scalar.return_value = None
    with pytest.raises(AIAuthorizationError):
        get_authorised_requirement(uuid4(), actor, db)


def test_circular_value_tool_delegates_to_deterministic_service() -> None:
    actor = ActorContext(user_id=uuid4())
    req = ValueCalculationRequest(
        conventional_cost_per_unit=Decimal("20"),
        material_cost=Decimal("3"),
        transport_cost=Decimal("1"),
        processing_cost=Decimal("2"),
        testing_cost=Decimal("1"),
        handling_cost=Decimal("1"),
        storage_cost=Decimal("1"),
        usable_yield_ratio=Decimal("0.75"),
        unit="KG",
        currency="LKR",
    )
    assert calculate_circular_value(req, actor) == service_value(req)


def test_match_payload_propagates_service_authorization_error() -> None:
    user_id = uuid4()
    actor = ActorContext(user_id=user_id)
    user = SimpleNamespace(id=user_id, platform_role=None)
    db = MagicMock()
    from unittest.mock import patch

    with (
        patch(
            "app.ai.tools.matching.get_authorized_match",
            side_effect=HTTPException(status_code=404, detail="Match not found"),
        ),
        pytest.raises(HTTPException) as exc_info,
    ):
        get_authorised_match_payload(uuid4(), actor, db, user)  # type: ignore[arg-type]

    assert exc_info.value.status_code == 404


def test_get_material_categories_prefers_db_and_falls_back_to_knowledge() -> None:
    db = MagicMock()
    db.scalars.return_value.all.return_value = [
        SimpleNamespace(
            code="AGRICULTURAL_BYPRODUCT",
            label="Agricultural By-products",
            description="Crop harvesting and agro-processing residues.",
            is_active=True,
        ),
    ]
    db_items = get_material_categories(db=db)
    assert [item.code for item in db_items] == ["AGRICULTURAL_BYPRODUCT"]

    fallback_items = get_material_categories(db=None)
    assert len(fallback_items) > 0
    assert any(item.code == "AGRICULTURAL_BYPRODUCT" for item in fallback_items)


def test_search_application_knowledge_merges_grounded_db_profiles_only() -> None:
    cat = MaterialCategory(
        code="AGRICULTURAL_BYPRODUCT",
        label="Agricultural By-products",
        is_active=True,
    )
    grounded_db_profile = ApplicationProfile(
        id=uuid4(),
        category_id=uuid4(),
        material="Rice Husk",
        application_name="Biogenic Silica Insulator Brick",
        required_properties=["SiO2 >= 80%"],
        processing_requirements=["Calcination at 650C"],
        limitations=["Requires ash purity control"],
        source_references=["SRC-IRRI-RH-01"],
        source_date=None,
        validation_status=ApplicationValidationStatus.ESTABLISHED_REFERENCE.value,
    )
    grounded_db_profile.category = cat

    ungrounded_db_profile = ApplicationProfile(
        id=uuid4(),
        category_id=uuid4(),
        material="Rice Husk",
        application_name="Ungrounded Hallucinated Additive",
        required_properties=["Unknown"],
        processing_requirements=[],
        limitations=[],
        source_references=["SRC-999"],
        source_date=None,
        validation_status=ApplicationValidationStatus.ESTABLISHED_REFERENCE.value,
    )
    ungrounded_db_profile.category = cat

    pending_db_profile = ApplicationProfile(
        id=uuid4(),
        category_id=uuid4(),
        material="Rice Husk",
        application_name="Pending Draft Profile",
        required_properties=["Unknown"],
        processing_requirements=[],
        limitations=[],
        source_references=["SRC-IRRI-RH-01"],
        source_date=None,
        validation_status=ApplicationValidationStatus.PENDING_SOURCE_VERIFICATION.value,
    )
    pending_db_profile.category = cat

    db = MagicMock()
    db.scalars.return_value.all.return_value = [
        grounded_db_profile,
        ungrounded_db_profile,
        pending_db_profile,
    ]

    result = search_application_knowledge(
        material="Rice Husk",
        category_code="AGRICULTURAL_BYPRODUCT",
        db=db,
    )
    names = {item.application for item in result.applications}
    assert "Biogenic Silica Insulator Brick" in names
    assert "Ungrounded Hallucinated Additive" not in names
    assert "Pending Draft Profile" not in names


def test_extract_material_attributes_tool_delegates_to_extraction_agent() -> None:
    expected = {"material_name": "Rice Husk"}
    with patch(
        "app.ai.tools.extraction.extract_material_draft",
        return_value=expected,
    ) as mocked_extract:
        result = asyncio.run(extract_material_attributes("Clean rice husk batch"))
    mocked_extract.assert_awaited_once()
    assert result == expected


def test_db_profiles_do_not_duplicate_curated_json_profiles() -> None:
    cat = MaterialCategory(code="AGRICULTURAL_BYPRODUCT", label="Agricultural by-product")
    duplicate_seeded_row = ApplicationProfile(
        id=uuid4(),
        category_id=uuid4(),
        material="Rice husk",
        application_name="Biomass energy and silica ash recovery",
        required_properties=["moisture_content", "ash_content", "calorific_value"],
        processing_requirements=["Controlled boiler combustion"],
        limitations=["Site-specific characterization required"],
        source_references=["SRC-IRRI-RH-01"],
        source_date=None,
        validation_status=ApplicationValidationStatus.CANDIDATE_WITH_SOURCES.value,
    )
    duplicate_seeded_row.category = cat

    db = MagicMock()
    db.scalars.return_value.all.return_value = [duplicate_seeded_row]

    result = search_application_knowledge(
        material="Rice husk",
        category_code="AGRICULTURAL_BYPRODUCT",
        db=db,
    )
    matches = [
        item
        for item in result.applications
        if item.application.lower() == "biomass energy and silica ash recovery"
    ]
    assert len(matches) == 1
