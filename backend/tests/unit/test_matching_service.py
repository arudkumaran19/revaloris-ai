from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import UUID, uuid4

import pytest
from fastapi import HTTPException

from app.database.enums import MatchEligibilityStatus
from app.schemas.match import MatchResponse
from app.services.matching_service import (
    _require_requirement_membership,
    _resolve_unavailable_dimension,
    ApplicationKnowledge,
    ApplicationProfileFact,
    AttributeFact,
    DimensionResult,
    MaterialFact,
    RequirementFact,
    _resolve_unavailable_dimension,
    calculate_weighted_score,
    evaluate_match,
    evaluate_required_evidence,
    get_authorized_match,
    normalise_to_30_days,
    score_contamination,
    score_economics,
    score_quantity_compatibility,
    score_quality,
    score_supply_consistency,
)

CATEGORY_ID = UUID("4d13b2c2-9855-4e16-b9f0-81fe5ac99e22")


def _material(**overrides: object) -> MaterialFact:
    values: dict[str, object] = {
        "id": uuid4(),
        "category_id": CATEGORY_ID,
        "category_code": "AGRICULTURAL_BYPRODUCT",
        "category_active": True,
        "material_name": "Rice husk",
        "source_process": "Rice milling",
        "available_quantity": Decimal("1000"),
        "quantity_unit": "KG",
        "availability_frequency": "MONTHLY",
        "district": "Colombo",
        "unit_price": Decimal("10"),
        "price_currency": "LKR",
        "listing_status": "PUBLISHED",
        "supplier_business_status": "ACTIVE",
        "attributes": (),
        "evidence_types": frozenset(),
        "restricted_classification": False,
    }
    values.update(overrides)
    return MaterialFact(**values)  # type: ignore[arg-type]


def _requirement(**overrides: object) -> RequirementFact:
    values: dict[str, object] = {
        "id": uuid4(),
        "category_id": CATEGORY_ID,
        "category_code": "AGRICULTURAL_BYPRODUCT",
        "category_active": True,
        "intended_application": "Biomass energy",
        "required_quantity": Decimal("500"),
        "quantity_unit": "KG",
        "availability_frequency": "MONTHLY",
        "specifications": {},
        "budget_per_unit": Decimal("20"),
        "conventional_unit_cost": Decimal("30"),
        "currency": "LKR",
        "preferred_district": "Colombo",
        "buyer_business_status": "ACTIVE",
        "status": "ACTIVE",
        "buyer_business_id": uuid4(),
    }
    values.update(overrides)
    return RequirementFact(**values)  # type: ignore[arg-type]


def _established_knowledge() -> ApplicationKnowledge:
    profile = ApplicationProfileFact(
        profile_id="APP-RH-001",
        category_code="AGRICULTURAL_BYPRODUCT",
        material="Rice husk",
        application_name="Biomass energy",
        validation_status="ESTABLISHED_REFERENCE",
        source_ids=("SRC-1",),
    )
    return ApplicationKnowledge(
        profiles=(profile,),
        source_ids=frozenset({"SRC-1"}),
        missing_information=(),
    )


def test_weighted_score_keeps_original_weights_for_neutral_dimension() -> None:
    breakdown = {
        "process_compatibility": Decimal("100"),
        "quality_compatibility": Decimal("100"),
        "quantity_compatibility": Decimal("100"),
        "logistics": Decimal("100"),
        "economics": Decimal("50"),
        "supply_consistency": Decimal("100"),
    }

    assert calculate_weighted_score(breakdown) == Decimal("92.50")
    unavailable = _resolve_unavailable_dimension(
        DimensionResult(
            score=None,
            missing_information=("Supplier price is missing.",),
        )
    )
    assert unavailable.score == Decimal("50")
    assert unavailable.provisional is True
    assert unavailable.missing_information == ("Supplier price is missing.",)


def test_match_response_serializes_decimal_scores_as_json_numbers() -> None:
    response = MatchResponse(
        match_id=uuid4(),
        eligibility=MatchEligibilityStatus.PROVISIONAL,
        score=Decimal("92.50"),
        breakdown={
            "process_compatibility": Decimal("100"),
            "quality_compatibility": Decimal("80"),
            "quantity_compatibility": Decimal("100"),
            "logistics": Decimal("100"),
            "economics": Decimal("50"),
            "supply_consistency": Decimal("100"),
        },
        missing_information=["verification is pending"],
    )

    payload = response.model_dump(mode="json")

    assert isinstance(payload["score"], float)
    assert isinstance(payload["breakdown"]["economics"], float)


def test_economics_uses_decimal_under_and_over_budget_proposed_formula() -> None:
    under_budget = score_economics(
        Decimal("90"),
        "LKR",
        "KG",
        Decimal("100"),
        "LKR",
        "KG",
    )
    over_budget = score_economics(
        Decimal("125"),
        "LKR",
        "KG",
        Decimal("100"),
        "LKR",
        "KG",
    )

    assert under_budget.score == Decimal("100")
    assert over_budget.score == Decimal("80")


def test_missing_price_uses_neutral_economics_and_marks_provisional() -> None:
    result = score_economics(None, "LKR", "KG", Decimal("100"), "LKR", "KG")

    assert result.score == Decimal("50")
    assert result.provisional is True
    assert result.missing_information == ("Supplier price is not specified.",)


def test_quantity_conversion_and_unavailable_frequency() -> None:
    converted = score_quantity_compatibility(
        _material(
            available_quantity=Decimal("1"),
            quantity_unit="TONNE",
            availability_frequency="MONTHLY",
        ),
        _requirement(
            required_quantity=Decimal("1500"),
            quantity_unit="KG",
        ),
    )
    unavailable_period = normalise_to_30_days(
        Decimal("100"),
        "CONTINUOUS",
    )

    assert converted.score == Decimal("66.66666666666666666666666667")
    assert unavailable_period is None


def test_weekly_supply_does_not_assume_free_text_is_a_storage_buffer() -> None:
    unavailable = score_supply_consistency("WEEKLY", "DAILY")
    documented_buffer = score_supply_consistency(
        "WEEKLY",
        "DAILY",
        storage_buffer_documented=True,
    )

    assert unavailable.score is None
    assert unavailable.provisional is False
    assert documented_buffer.score == Decimal("75")


def test_critical_attribute_quality_respects_its_own_verification() -> None:
    attributes = (
        AttributeFact(
            name="moisture_content",
            numeric_value=Decimal("15"),
            text_value=None,
            unit="PERCENT",
            source_type="SUPPLIER_DECLARED",
            verification_status="SUPPLIER_DECLARED",
        ),
        AttributeFact(
            name="ash_content",
            numeric_value=Decimal("4"),
            text_value=None,
            unit="PERCENT",
            source_type="LAB_SUBMITTED",
            verification_status="LAB_VERIFIED",
        ),
    )
    requirements = {
        "required_attributes": [
            {
                "name": "moisture_content",
                "min": 10,
                "max": 20,
                "unit": "PERCENT",
                "critical": True,
                "required_verification_status": "LAB_VERIFIED",
            }
        ]
    }

    result = score_quality(attributes, requirements)

    assert result.score == Decimal("70")
    assert result.provisional is True
    assert "Laboratory verification for 'moisture_content' is required." in (
        result.missing_information
    )


def test_ai_extracted_critical_attribute_is_not_treated_as_verified() -> None:
    result = score_quality(
        (
            AttributeFact(
                name="moisture_content",
                numeric_value=Decimal("15"),
                text_value=None,
                unit="PERCENT",
                source_type="AI_EXTRACTED",
                verification_status="UNVERIFIED",
            ),
        ),
        {
            "required_attributes": [
                {
                    "name": "moisture_content",
                    "min": 10,
                    "max": 20,
                    "unit": "PERCENT",
                    "critical": True,
                }
            ]
        },
    )

    assert result.score == Decimal("30")
    assert result.provisional is True
    assert "Attribute 'moisture_content' is unverified." in result.missing_information


def test_missing_critical_attribute_is_provisional_not_a_pass() -> None:
    result = score_quality(
        (),
        {
            "required_attributes": [
                {"name": "moisture_content", "critical": True}
            ]
        },
    )

    assert result.score == Decimal("30")
    assert result.provisional is True
    assert "Required attribute 'moisture_content' is missing." in result.missing_information


def test_known_critical_attribute_conflict_is_ineligible() -> None:
    evaluation = evaluate_match(
        _material(
            attributes=(
                AttributeFact(
                    name="moisture_content",
                    numeric_value=Decimal("30"),
                    text_value=None,
                    unit="PERCENT",
                    source_type="SUPPLIER_DECLARED",
                    verification_status="SUPPLIER_DECLARED",
                ),
            )
        ),
        _requirement(
            specifications={
                "required_attributes": [
                    {
                        "name": "moisture_content",
                        "min": 10,
                        "max": 20,
                        "unit": "PERCENT",
                        "critical": True,
                    }
                ]
            }
        ),
        _established_knowledge(),
    )

    assert evaluation.eligibility == MatchEligibilityStatus.INELIGIBLE
    assert evaluation.score == Decimal("0.00")
    assert any(
        "conflicts with the required bounds" in item
        for item in evaluation.missing_information
    )


def test_unprofiled_or_unknown_hazard_results_are_provisional() -> None:
    evaluation = evaluate_match(
        _material(restricted_classification=None),
        _requirement(),
        ApplicationKnowledge((), frozenset(), ()),
    )

    assert evaluation.eligibility == MatchEligibilityStatus.PROVISIONAL
    assert (
        "No approved hazard-classification reference is available; "
        "safety eligibility has not been established."
    ) in (
        evaluation.missing_information
    )
    assert any(
        "No exact curated application profile" in item
        for item in evaluation.missing_information
    )


def test_category_mismatch_fails_gate_and_forces_zero_score() -> None:
    evaluation = evaluate_match(
        _material(),
        _requirement(category_id=uuid4()),
        _established_knowledge(),
    )

    assert evaluation.eligibility == MatchEligibilityStatus.INELIGIBLE
    assert evaluation.score == Decimal("0.00")
    assert (
        "Material and requirement categories are incompatible."
        in evaluation.missing_information
    )


def test_cross_family_units_fail_the_mandatory_gate() -> None:
    evaluation = evaluate_match(
        _material(quantity_unit="KG"),
        _requirement(quantity_unit="LITER"),
        _established_knowledge(),
    )

    assert evaluation.eligibility == MatchEligibilityStatus.INELIGIBLE
    assert evaluation.score == Decimal("0.00")
    assert "Material and requirement quantity units are incompatible." in (
        evaluation.missing_information
    )


def test_fully_supported_match_is_eligible_with_deterministic_score() -> None:
    evaluation = evaluate_match(
        _material(),
        _requirement(),
        _established_knowledge(),
    )

    assert evaluation.eligibility == MatchEligibilityStatus.ELIGIBLE
    assert evaluation.score == Decimal("100.00")
    assert set(evaluation.breakdown) == {
        "process_compatibility",
        "quality_compatibility",
        "quantity_compatibility",
        "logistics",
        "economics",
        "supply_consistency",
    }


def test_missing_contamination_and_lab_evidence_remain_provisional() -> None:
    material = _material()
    specifications = {
        "contamination_constraints": [
            {"name": "heavy_metals", "max": 10, "unit": "PPM"}
        ],
        "required_evidence": ["LAB_CERTIFICATE"],
    }

    contamination = score_contamination(material, specifications)
    evidence = evaluate_required_evidence(material, specifications)
    evaluation = evaluate_match(
        material,
        _requirement(specifications=specifications),
        _established_knowledge(),
    )

    assert contamination.provisional is True
    assert evidence.provisional is True
    assert evaluation.eligibility == MatchEligibilityStatus.PROVISIONAL
    assert any(
        "Critical contamination information" in item
        for item in evaluation.missing_information
    )
    assert "Required evidence 'LAB_CERTIFICATE' is missing." in evaluation.missing_information


def test_known_contamination_conflict_fails_mandatory_gate() -> None:
    evaluation = evaluate_match(
        _material(
            attributes=(
                AttributeFact(
                    name="heavy_metals",
                    numeric_value=Decimal("15"),
                    text_value=None,
                    unit="PPM",
                    source_type="SUPPLIER_DECLARED",
                    verification_status="SUPPLIER_DECLARED",
                ),
            )
        ),
        _requirement(
            specifications={
                "contamination_constraints": [
                    {"name": "heavy_metals", "max": 10, "unit": "PPM"}
                ]
            }
        ),
        _established_knowledge(),
    )

    assert evaluation.eligibility == MatchEligibilityStatus.INELIGIBLE
    assert evaluation.score == Decimal("0.00")
    assert any("violates the buyer constraint" in item for item in evaluation.missing_information)


def test_application_profile_required_properties_are_not_assumed() -> None:
    knowledge = ApplicationKnowledge(
        profiles=(
            ApplicationProfileFact(
                profile_id="APP-RH-001",
                category_code="AGRICULTURAL_BYPRODUCT",
                material="Rice husk",
                application_name="Biomass energy",
                validation_status="ESTABLISHED_REFERENCE",
                source_ids=("SRC-1",),
                required_properties=("moisture_content",),
            ),
        ),
        source_ids=frozenset({"SRC-1"}),
        missing_information=(),
    )

    evaluation = evaluate_match(_material(), _requirement(), knowledge)

    assert evaluation.eligibility == MatchEligibilityStatus.PROVISIONAL
    assert evaluation.breakdown["process_compatibility"] == Decimal("60.00")
    assert "Required application property 'moisture_content' is missing or unverified." in (
        evaluation.missing_information
    )


def test_candidate_application_profile_is_not_presented_as_established() -> None:
    knowledge = ApplicationKnowledge(
        profiles=(
            ApplicationProfileFact(
                profile_id="APP-RH-CANDIDATE",
                category_code="AGRICULTURAL_BYPRODUCT",
                material="Rice husk",
                application_name="Biomass energy",
                validation_status="CANDIDATE_WITH_SOURCES",
                source_ids=("SRC-1",),
            ),
        ),
        source_ids=frozenset({"SRC-1"}),
        missing_information=(),
    )

    evaluation = evaluate_match(_material(), _requirement(), knowledge)

    assert evaluation.eligibility == MatchEligibilityStatus.PROVISIONAL
    assert evaluation.breakdown["process_compatibility"] == Decimal("60.00")
    assert any(
        "CANDIDATE_WITH_SOURCES; it is not established compatibility" in item
        for item in evaluation.missing_information
    )


def test_duplicate_application_profiles_require_manual_resolution() -> None:
    established = _established_knowledge().profiles[0]
    rejected = ApplicationProfileFact(
        profile_id="APP-RH-REJECTED",
        category_code=established.category_code,
        material=established.material,
        application_name=established.application_name,
        validation_status="REJECTED",
        source_ids=("SRC-1",),
    )
    knowledge = ApplicationKnowledge(
        profiles=(established, rejected),
        source_ids=frozenset({"SRC-1"}),
        missing_information=(),
    )

    evaluation = evaluate_match(_material(), _requirement(), knowledge)

    assert evaluation.eligibility == MatchEligibilityStatus.PROVISIONAL
    assert evaluation.breakdown["process_compatibility"] == Decimal("60.00")
    assert any(
        "Multiple curated application profiles" in item
        for item in evaluation.missing_information
    )


def test_matching_requires_active_buyer_membership_and_business() -> None:
    requirement = SimpleNamespace(
        buyer_business_id=uuid4(),
        buyer_business=SimpleNamespace(verification_status="ACTIVE"),
        status="ACTIVE",
    )
    user = SimpleNamespace(id=uuid4())
    non_member_db = MagicMock()
    non_member_db.scalar.return_value = None

    with pytest.raises(HTTPException) as not_member:
        _require_requirement_membership(
            non_member_db,
            requirement,
            user,
        )
    assert not_member.value.status_code == 404

    unverified_business_db = MagicMock()
    unverified_business_db.scalar.return_value = uuid4()
    with pytest.raises(HTTPException) as unverified_business:
        _require_requirement_membership(
            unverified_business_db,
            SimpleNamespace(
                buyer_business_id=requirement.buyer_business_id,
                buyer_business=SimpleNamespace(verification_status="PENDING_VERIFICATION"),
                status="ACTIVE",
            ),
            user,
        )
    assert unverified_business.value.status_code == 403
    assert unverified_business.value.detail["code"] == "BUSINESS_NOT_VERIFIED"


def test_match_details_are_hidden_from_unrelated_users_but_admin_can_read() -> None:
    match = SimpleNamespace(
        requirement=SimpleNamespace(buyer_business_id=uuid4()),
        passport=SimpleNamespace(
            supplier_business_id=uuid4(),
            listing_status="PUBLISHED",
        ),
    )
    unauthorized_db = MagicMock()
    unauthorized_db.scalar.side_effect = [match, None, None]

    with pytest.raises(HTTPException) as unauthorized:
        get_authorized_match(
            unauthorized_db,
            uuid4(),
            SimpleNamespace(id=uuid4(), platform_role=None),
        )
    assert unauthorized.value.status_code == 404

    admin_db = MagicMock()
    admin_db.scalar.return_value = match
    result = get_authorized_match(
        admin_db,
        uuid4(),
        SimpleNamespace(id=uuid4(), platform_role="ADMIN"),
    )
    assert result is match
    assert admin_db.scalar.call_count == 1


def test_supplier_cannot_read_ineligible_match_details() -> None:
    match = SimpleNamespace(
        eligibility_status="INELIGIBLE",
        requirement=SimpleNamespace(buyer_business_id=uuid4()),
        passport=SimpleNamespace(
            supplier_business_id=uuid4(),
            listing_status="PUBLISHED",
        ),
    )
    db = MagicMock()
    db.scalar.side_effect = [match, None, uuid4()]

    with pytest.raises(HTTPException) as unauthorized:
        get_authorized_match(
            db,
            uuid4(),
            SimpleNamespace(id=uuid4(), platform_role=None),
        )

    assert unauthorized.value.status_code == 404
