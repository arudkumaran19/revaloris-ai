"""Deterministic matching calculations and persistence orchestration.

Several rules in this module are explicitly proposed assumptions in
docs/MATCHING_SPEC.md and require founder/team approval before being treated as
approved business policy.
"""

from __future__ import annotations

import json
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import date, datetime
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database.enums import (
    ApplicationValidationStatus,
    BusinessVerificationStatus,
    ListingStatus,
    MatchEligibilityStatus,
    MembershipRole,
    MembershipStatus,
    PlatformRole,
    ProvenanceSourceType,
    QuantityUnit,
    RequirementStatus,
    VerificationStatus,
)
from app.models.application_profile import ApplicationProfile
from app.models.business_member import BusinessMember
from app.models.buyer_requirement import BuyerRequirement
from app.models.match import Match
from app.models.material_passport import MaterialPassport
from app.models.user import User

SCORE_QUANTUM = Decimal("0.01")
NEUTRAL_SCORE = Decimal("50")
WEIGHTS: dict[str, Decimal] = {
    "process_compatibility": Decimal("0.30"),
    "quality_compatibility": Decimal("0.25"),
    "quantity_compatibility": Decimal("0.15"),
    "logistics": Decimal("0.10"),
    "economics": Decimal("0.15"),
    "supply_consistency": Decimal("0.05"),
}
HAZARD_REFERENCE_MISSING = (
    "No approved hazard-classification reference is available; safety eligibility "
    "has not been established."
)

UNIT_FAMILY: dict[str, str] = {
    QuantityUnit.KG.value: "mass",
    QuantityUnit.TONNE.value: "mass",
    QuantityUnit.LITER.value: "volume",
    QuantityUnit.CUBIC_METER.value: "volume",
    QuantityUnit.UNIT.value: "count",
}
UNIT_TO_BASE: dict[str, Decimal] = {
    QuantityUnit.KG.value: Decimal("1"),
    QuantityUnit.TONNE.value: Decimal("1000"),
    QuantityUnit.LITER.value: Decimal("1"),
    QuantityUnit.CUBIC_METER.value: Decimal("1000"),
    QuantityUnit.UNIT.value: Decimal("1"),
}

DISTRICT_TO_PROVINCE: dict[str, str] = {
    "ampara": "eastern",
    "anuradhapura": "north central",
    "badulla": "uva",
    "batticaloa": "eastern",
    "colombo": "western",
    "galle": "southern",
    "gampaha": "western",
    "hambantota": "southern",
    "jaffna": "northern",
    "kalutara": "western",
    "kandy": "central",
    "kegalle": "sabaragamuwa",
    "kilinochchi": "northern",
    "kurunegala": "north western",
    "mannar": "northern",
    "matale": "central",
    "matara": "southern",
    "monaragala": "uva",
    "mullaitivu": "northern",
    "nuwara eliya": "central",
    "polonnaruwa": "north central",
    "puttalam": "north western",
    "ratnapura": "sabaragamuwa",
    "trincomalee": "eastern",
    "vavuniya": "northern",
}
ADJACENT_PROVINCES: dict[str, frozenset[str]] = {
    "central": frozenset(
        {"eastern", "north central", "north western", "sabaragamuwa", "uva", "western"}
    ),
    "eastern": frozenset({"central", "northern", "north central", "southern", "uva"}),
    "northern": frozenset({"eastern", "north central"}),
    "north central": frozenset({"central", "eastern", "northern", "north western"}),
    "north western": frozenset({"central", "north central", "sabaragamuwa", "western"}),
    "sabaragamuwa": frozenset({"central", "north western", "southern", "uva", "western"}),
    "southern": frozenset({"eastern", "sabaragamuwa", "uva", "western"}),
    "uva": frozenset({"central", "eastern", "sabaragamuwa", "southern"}),
    "western": frozenset({"central", "north western", "sabaragamuwa", "southern"}),
}


@dataclass(frozen=True)
class AttributeFact:
    name: str
    numeric_value: Decimal | None
    text_value: str | None
    unit: str | None
    source_type: str
    verification_status: str
    measured_at: datetime | None = None
    created_at: datetime | None = None


@dataclass(frozen=True)
class MaterialFact:
    id: UUID
    category_id: UUID
    category_code: str
    category_active: bool
    material_name: str
    source_process: str
    available_quantity: Decimal
    quantity_unit: str
    availability_frequency: str
    district: str
    unit_price: Decimal | None
    price_currency: str | None
    listing_status: str
    supplier_business_status: str
    attributes: tuple[AttributeFact, ...]
    evidence_types: frozenset[str]
    restricted_classification: bool | None = None
    capacity_period_days: int | None = None
    season_start: date | None = None
    season_end: date | None = None


@dataclass(frozen=True)
class RequirementFact:
    id: UUID
    category_id: UUID
    category_code: str
    category_active: bool
    intended_application: str
    required_quantity: Decimal
    quantity_unit: str
    availability_frequency: str | None
    specifications: Mapping[str, Any]
    budget_per_unit: Decimal | None
    conventional_unit_cost: Decimal | None
    currency: str
    preferred_district: str | None
    buyer_business_status: str
    status: str
    buyer_business_id: UUID


@dataclass(frozen=True)
class ApplicationProfileFact:
    profile_id: str
    category_code: str
    material: str
    application_name: str
    validation_status: str
    source_ids: tuple[str, ...]
    required_properties: tuple[str, ...] = ()
    processing_requirements: tuple[str, ...] = ()
    limitations: tuple[str, ...] = ()


@dataclass(frozen=True)
class ApplicationKnowledge:
    profiles: tuple[ApplicationProfileFact, ...]
    source_ids: frozenset[str]
    missing_information: tuple[str, ...]


@dataclass(frozen=True)
class DimensionResult:
    score: Decimal | None
    missing_information: tuple[str, ...] = ()
    provisional: bool = False
    ineligible_reasons: tuple[str, ...] = ()


@dataclass(frozen=True)
class MatchEvaluation:
    eligibility: MatchEligibilityStatus
    score: Decimal
    breakdown: dict[str, Decimal]
    missing_information: tuple[str, ...]


def _decimal(value: Any) -> Decimal | None:
    if isinstance(value, Decimal):
        return value if value.is_finite() else None
    if isinstance(value, bool) or value is None:
        return None
    try:
        converted = Decimal(str(value))
    except (InvalidOperation, ValueError):
        return None
    return converted if converted.is_finite() else None


def _normalise_text(value: str | None) -> str:
    return " ".join((value or "").casefold().split())


def _deduplicate(items: Sequence[str]) -> tuple[str, ...]:
    return tuple(dict.fromkeys(item for item in items if item))


def _quantize_score(value: Decimal) -> Decimal:
    return min(Decimal("100"), max(Decimal("0"), value)).quantize(
        SCORE_QUANTUM,
        rounding=ROUND_HALF_UP,
    )


def _resolve_unavailable_dimension(
    result: DimensionResult,
) -> DimensionResult:
    """Apply the proposed neutral fallback without changing the six weights."""
    if result.score is not None:
        return result
    return DimensionResult(
        score=NEUTRAL_SCORE,
        missing_information=result.missing_information,
        provisional=True,
        ineligible_reasons=result.ineligible_reasons,
    )


def calculate_weighted_score(breakdown: Mapping[str, Decimal]) -> Decimal:
    """Calculate the six-dimension score using Decimal arithmetic."""
    weighted_score = sum(
        (breakdown[key] * weight for key, weight in WEIGHTS.items()),
        start=Decimal("0"),
    )
    return _quantize_score(weighted_score)


def _unit_family(unit: str) -> str | None:
    return UNIT_FAMILY.get(unit)


def units_are_compatible(first: str, second: str) -> bool:
    first_family = _unit_family(first)
    return first_family is not None and first_family == _unit_family(second)


def convert_quantity(value: Decimal, source_unit: str, target_unit: str) -> Decimal | None:
    if not units_are_compatible(source_unit, target_unit):
        return None
    return value * UNIT_TO_BASE[source_unit] / UNIT_TO_BASE[target_unit]


def normalise_to_base(value: Decimal, unit: str) -> Decimal | None:
    factor = UNIT_TO_BASE.get(unit)
    return value * factor if factor is not None else None


def normalise_to_30_days(
    amount: Decimal,
    frequency: str | None,
    *,
    capacity_period_days: int | None = None,
    season_dates_documented: bool = False,
    one_off_window: bool = False,
) -> Decimal | None:
    """Convert known supply/demand periods to a 30-day comparison quantity."""
    if frequency == "DAILY":
        return amount * Decimal("30")
    if frequency == "WEEKLY":
        return amount * Decimal("30") / Decimal("7")
    if frequency == "MONTHLY":
        return amount
    if frequency == "ONE_OFF":
        return amount
    if frequency == "CONTINUOUS":
        return amount if capacity_period_days == 30 else None
    if frequency == "SEASONAL":
        if one_off_window and season_dates_documented:
            return amount
        return None
    return None


def score_quantity_compatibility(
    material: MaterialFact,
    requirement: RequirementFact,
) -> DimensionResult:
    if requirement.availability_frequency is None:
        return DimensionResult(
            score=None,
            missing_information=("Buyer availability frequency is not specified.",),
        )

    supplier_amount = normalise_to_30_days(
        material.available_quantity,
        material.availability_frequency,
        capacity_period_days=material.capacity_period_days,
        season_dates_documented=(
            material.season_start is not None and material.season_end is not None
        ),
        one_off_window=requirement.availability_frequency == "ONE_OFF",
    )
    buyer_amount = normalise_to_30_days(
        requirement.required_quantity,
        requirement.availability_frequency,
        one_off_window=requirement.availability_frequency == "ONE_OFF",
    )

    if supplier_amount is None:
        if material.availability_frequency == "CONTINUOUS":
            message = "A documented 30-day continuous supply capacity is required."
        elif material.availability_frequency == "SEASONAL":
            message = "Season dates are required to assess seasonal supply."
        else:
            message = "Supplier availability period cannot be established."
        return DimensionResult(score=None, missing_information=(message,))
    if buyer_amount is None:
        return DimensionResult(
            score=None,
            missing_information=("Buyer demand period cannot be established.",),
        )

    supplier_base = normalise_to_base(supplier_amount, material.quantity_unit)
    buyer_base = normalise_to_base(buyer_amount, requirement.quantity_unit)
    if supplier_base is None or buyer_base is None or buyer_base <= 0:
        return DimensionResult(
            score=None,
            missing_information=("Comparable quantity units are unavailable.",),
        )

    ratio = supplier_base / buyer_base * Decimal("100")
    return DimensionResult(score=min(Decimal("100"), ratio))


def score_logistics(
    supplier_district: str,
    preferred_district: str | None,
) -> DimensionResult:
    if not preferred_district:
        return DimensionResult(score=Decimal("50"))

    supplier = _normalise_text(supplier_district)
    preferred = _normalise_text(preferred_district)
    if supplier == preferred:
        return DimensionResult(score=Decimal("100"))

    supplier_province = DISTRICT_TO_PROVINCE.get(supplier)
    preferred_province = DISTRICT_TO_PROVINCE.get(preferred)
    if supplier_province is None or preferred_province is None:
        return DimensionResult(
            score=None,
            missing_information=("A district could not be resolved to a province.",),
        )
    if supplier_province == preferred_province:
        return DimensionResult(score=Decimal("75"))
    if preferred_province in ADJACENT_PROVINCES[supplier_province]:
        return DimensionResult(score=Decimal("45"))
    return DimensionResult(score=Decimal("25"))


def score_economics(
    supplier_price: Decimal | None,
    supplier_currency: str | None,
    supplier_unit: str,
    budget_per_unit: Decimal | None,
    buyer_currency: str,
    buyer_unit: str,
) -> DimensionResult:
    if supplier_price is None:
        return DimensionResult(
            score=Decimal("50"),
            missing_information=("Supplier price is not specified.",),
            provisional=True,
        )
    if budget_per_unit is None:
        return DimensionResult(
            score=Decimal("50"),
            missing_information=("Buyer budget is not specified.",),
            provisional=True,
        )
    if not supplier_currency or supplier_currency != buyer_currency:
        return DimensionResult(
            score=Decimal("50"),
            missing_information=(
                "A configured currency conversion is required to compare prices.",
            ),
            provisional=True,
        )

    comparable_price = convert_quantity(
        supplier_price,
        supplier_unit,
        buyer_unit,
    )
    if comparable_price is None:
        return DimensionResult(
            score=None,
            missing_information=("Supplier price unit is not comparable to buyer budget unit.",),
            provisional=True,
        )
    if comparable_price <= budget_per_unit:
        return DimensionResult(score=Decimal("100"))

    return DimensionResult(
        score=max(
            Decimal("0"),
            min(
                Decimal("100"),
                budget_per_unit / comparable_price * Decimal("100"),
            ),
        )
    )


def score_supply_consistency(
    supplier_frequency: str,
    buyer_frequency: str | None,
    *,
    storage_buffer_documented: bool = False,
    season_dates_documented: bool = False,
) -> DimensionResult:
    if buyer_frequency is None:
        return DimensionResult(
            score=Decimal("70"),
            missing_information=("Buyer availability frequency is not specified.",),
        )
    if supplier_frequency == buyer_frequency:
        return DimensionResult(score=Decimal("100"))

    if buyer_frequency == "ONE_OFF" and supplier_frequency in {
        "DAILY",
        "WEEKLY",
        "MONTHLY",
        "CONTINUOUS",
    }:
        return DimensionResult(score=Decimal("100"))

    recurring_rank = {
        "MONTHLY": 1,
        "WEEKLY": 2,
        "DAILY": 3,
        "CONTINUOUS": 4,
    }
    supplier_rank = recurring_rank.get(supplier_frequency)
    buyer_rank = recurring_rank.get(buyer_frequency)
    if supplier_rank is not None and buyer_rank is not None and supplier_rank > buyer_rank:
        return DimensionResult(score=Decimal("100"))

    if supplier_frequency == "ONE_OFF" and buyer_frequency in {
        "DAILY",
        "WEEKLY",
        "MONTHLY",
        "CONTINUOUS",
    }:
        return DimensionResult(score=Decimal("40"))
    if supplier_frequency == "WEEKLY" and buyer_frequency == "DAILY":
        if storage_buffer_documented:
            return DimensionResult(score=Decimal("75"))
        return DimensionResult(
            score=None,
            missing_information=(
                "Storage buffer documentation is required for weekly supply against daily demand.",
            ),
        )
    if supplier_frequency == "SEASONAL":
        if buyer_frequency == "ONE_OFF" and season_dates_documented:
            return DimensionResult(score=Decimal("75"))
        return DimensionResult(
            score=None,
            missing_information=("Season dates are required to assess seasonal consistency.",),
        )

    return DimensionResult(
        score=None,
        missing_information=("Supply frequency compatibility is not established.",),
    )


def _attribute_authority(attribute: AttributeFact) -> int:
    if attribute.source_type == ProvenanceSourceType.AI_EXTRACTED.value:
        return 0
    if attribute.verification_status == VerificationStatus.TRANSACTION_VALIDATED.value:
        return 4
    if (
        attribute.source_type == ProvenanceSourceType.LAB_SUBMITTED.value
        and attribute.verification_status == VerificationStatus.LAB_VERIFIED.value
    ):
        return 3
    if attribute.verification_status == VerificationStatus.EVIDENCE_ATTACHED.value:
        return 2
    if attribute.verification_status == VerificationStatus.SUPPLIER_DECLARED.value:
        return 1
    return 0


def _verification_level(status_value: str) -> int:
    levels = {
        VerificationStatus.UNVERIFIED.value: 0,
        VerificationStatus.SUPPLIER_DECLARED.value: 1,
        VerificationStatus.EVIDENCE_ATTACHED.value: 2,
        VerificationStatus.LAB_VERIFIED.value: 3,
        VerificationStatus.TRANSACTION_VALIDATED.value: 4,
    }
    return levels.get(status_value, 0)


def _best_attribute(
    attributes: Sequence[AttributeFact],
    attribute_name: str,
) -> AttributeFact | None:
    matching = [
        item for item in attributes if _normalise_text(item.name) == _normalise_text(attribute_name)
    ]
    if not matching:
        return None
    return max(
        matching,
        key=lambda item: (
            _attribute_authority(item),
            item.measured_at.isoformat() if item.measured_at else "",
            item.created_at.isoformat() if item.created_at else "",
        ),
    )


def _convert_attribute_value(
    value: Decimal,
    source_unit: str | None,
    target_unit: str | None,
) -> Decimal | None:
    if target_unit is None:
        return value
    if source_unit is None:
        return None
    if source_unit == target_unit:
        return value
    if source_unit not in UNIT_TO_BASE or target_unit not in UNIT_TO_BASE:
        return None
    return convert_quantity(value, source_unit, target_unit)


def _required_attribute_entries(
    specifications: Mapping[str, Any],
) -> tuple[list[Mapping[str, Any]], str | None]:
    entries = specifications.get("required_attributes", [])
    if not isinstance(entries, list):
        return [], "Required attribute specifications are malformed."
    valid_entries = [item for item in entries if isinstance(item, Mapping)]
    if len(valid_entries) != len(entries):
        return valid_entries, "One or more required attribute specifications are malformed."
    return valid_entries, None


def score_quality(
    attributes: Sequence[AttributeFact],
    specifications: Mapping[str, Any],
) -> DimensionResult:
    entries, malformed = _required_attribute_entries(specifications)
    if malformed:
        return DimensionResult(
            score=NEUTRAL_SCORE,
            missing_information=(malformed,),
            provisional=True,
        )
    if not entries:
        return DimensionResult(score=Decimal("100"))

    scores: list[Decimal] = []
    missing: list[str] = []
    provisional = False
    hard_conflicts: list[str] = []

    for requirement in entries:
        name = requirement.get("name")
        critical_setting = requirement.get("critical", False)
        if not isinstance(critical_setting, bool):
            missing.append(f"Critical flag for required attribute '{name}' is invalid.")
            provisional = True
        critical = critical_setting is True
        if not isinstance(name, str) or not name.strip():
            scores.append(Decimal("30"))
            missing.append("A required material attribute has no valid name.")
            provisional = True
            continue

        attribute = _best_attribute(attributes, name)
        if attribute is None:
            scores.append(Decimal("30"))
            missing.append(f"Required attribute '{name}' is missing.")
            provisional = provisional or critical
            continue

        effective_authority = _attribute_authority(attribute)
        if attribute.numeric_value is None:
            scores.append(Decimal("30"))
            missing.append(f"Numeric measurement for '{name}' is unavailable.")
            provisional = provisional or critical
            continue

        expected_unit = requirement.get("unit")
        converted_value = _convert_attribute_value(
            attribute.numeric_value,
            attribute.unit,
            expected_unit if isinstance(expected_unit, str) else None,
        )
        if converted_value is None:
            scores.append(Decimal("30"))
            missing.append(f"Comparable units for required attribute '{name}' are unavailable.")
            provisional = provisional or critical
            continue

        minimum = _decimal(requirement.get("min"))
        maximum = _decimal(requirement.get("max"))
        if requirement.get("min") is not None and minimum is None:
            missing.append(f"Minimum bound for '{name}' is invalid.")
            provisional = True
            scores.append(Decimal("30"))
            continue
        if requirement.get("max") is not None and maximum is None:
            missing.append(f"Maximum bound for '{name}' is invalid.")
            provisional = True
            scores.append(Decimal("30"))
            continue
        if minimum is not None and maximum is not None and minimum > maximum:
            missing.append(f"Required bounds for '{name}' are contradictory.")
            provisional = True
            scores.append(Decimal("30"))
            continue

        within_bounds = (minimum is None or converted_value >= minimum) and (
            maximum is None or converted_value <= maximum
        )
        required_verification = requirement.get(
            "required_verification_status",
            requirement.get("verification_status"),
        )
        valid_verification_statuses = {
            verification_status.value for verification_status in VerificationStatus
        }
        invalid_verification = (
            required_verification is not None
            and required_verification not in valid_verification_statuses
        )
        if invalid_verification:
            missing.append(f"Required verification status for '{name}' is invalid.")
            provisional = True
        verification_missing = invalid_verification or (
            isinstance(required_verification, str)
            and effective_authority < _verification_level(required_verification)
        )

        if not within_bounds:
            scores.append(Decimal("0"))
            if critical and effective_authority > 0:
                hard_conflicts.append(
                    f"Critical attribute '{name}' conflicts with the required bounds."
                )
            elif critical:
                missing.append(
                    f"Unverified attribute '{name}' appears outside the required bounds."
                )
                provisional = True
        elif effective_authority >= 3:
            scores.append(Decimal("100"))
        elif effective_authority in {1, 2}:
            scores.append(Decimal("70"))
        else:
            scores.append(Decimal("30"))
            missing.append(f"Attribute '{name}' is unverified.")
            provisional = provisional or critical

        if verification_missing:
            if required_verification == VerificationStatus.LAB_VERIFIED.value:
                missing.append(f"Laboratory verification for '{name}' is required.")
            else:
                missing.append(
                    f"Required {required_verification} verification for "
                    f"'{name}' is not established."
                )
            provisional = True

    return DimensionResult(
        score=sum(scores, Decimal("0")) / Decimal(len(scores)),
        missing_information=_deduplicate(missing),
        provisional=provisional,
        ineligible_reasons=_deduplicate(hard_conflicts),
    )


def score_contamination(
    material: MaterialFact,
    specifications: Mapping[str, Any],
) -> DimensionResult:
    constraints = specifications.get("contamination_constraints", [])
    if not isinstance(constraints, list):
        return DimensionResult(
            score=None,
            missing_information=("Contamination constraints are malformed.",),
            provisional=True,
        )
    if not constraints:
        return DimensionResult(score=Decimal("100"))

    missing: list[str] = []
    conflicts: list[str] = []
    for constraint in constraints:
        if isinstance(constraint, str):
            missing.append(f"Numeric contamination bounds for '{constraint}' are not specified.")
            continue
        elif isinstance(constraint, Mapping):
            name: object = constraint.get("name")
            minimum = _decimal(constraint.get("min"))
            maximum = _decimal(constraint.get("max"))
        else:
            missing.append("A contamination constraint is malformed.")
            continue

        if not isinstance(name, str) or not name.strip():
            missing.append("A contamination constraint has no valid attribute name.")
            continue
        if not isinstance(constraint, Mapping) or (
            constraint.get("min") is None and constraint.get("max") is None
        ):
            missing.append(f"Numeric contamination bounds for '{name}' are not specified.")
            continue

        attribute = _best_attribute(material.attributes, name)
        if attribute is None:
            missing.append(f"Critical contamination information for '{name}' is missing.")
            continue

        if attribute.numeric_value is None or attribute.unit is None:
            missing.append(f"Contamination measurement and unit for '{name}' are unavailable.")
            continue

        expected_unit = (
            constraint.get("unit") if isinstance(constraint, Mapping) else attribute.unit
        )
        if not isinstance(expected_unit, str):
            missing.append(f"Comparable units for contamination '{name}' are unavailable.")
            continue
        value = _convert_attribute_value(
            attribute.numeric_value,
            attribute.unit,
            expected_unit,
        )
        if value is None:
            missing.append(f"Comparable units for contamination '{name}' are unavailable.")
            continue

        if isinstance(constraint, Mapping):
            if constraint.get("min") is not None and minimum is None:
                missing.append(f"Minimum contamination bound for '{name}' is invalid.")
                continue
            if constraint.get("max") is not None and maximum is None:
                missing.append(f"Maximum contamination bound for '{name}' is invalid.")
                continue
        outside = (minimum is not None and value < minimum) or (
            maximum is not None and value > maximum
        )
        authority = _attribute_authority(attribute)
        if outside and authority > 0:
            conflicts.append(
                f"Known contamination value for '{name}' violates the buyer constraint."
            )
        elif outside or authority < 3:
            missing.append(f"Laboratory verification for contamination '{name}' is unavailable.")

    return DimensionResult(
        score=Decimal("100"),
        missing_information=_deduplicate(missing),
        provisional=bool(missing),
        ineligible_reasons=_deduplicate(conflicts),
    )


def evaluate_required_evidence(
    material: MaterialFact,
    specifications: Mapping[str, Any],
) -> DimensionResult:
    required_evidence = specifications.get("required_evidence", [])
    if not isinstance(required_evidence, list):
        return DimensionResult(
            score=None,
            missing_information=("Required evidence specifications are malformed.",),
            provisional=True,
        )

    missing: list[str] = []
    for requirement in required_evidence:
        evidence_type_value: object
        required_verification: object | None
        if isinstance(requirement, str):
            evidence_type_value = requirement
            required_verification = None
        elif isinstance(requirement, Mapping):
            evidence_type_value = requirement.get("type")
            required_verification = requirement.get("required_verification_status")
        else:
            missing.append("A required evidence specification is malformed.")
            continue

        if not isinstance(evidence_type_value, str) or not evidence_type_value:
            missing.append("A required evidence specification has no valid type.")
            continue
        valid_verification_statuses = {
            verification_status.value for verification_status in VerificationStatus
        }
        if (
            required_verification is not None
            and required_verification not in valid_verification_statuses
        ):
            missing.append(
                f"Required verification status for evidence '{evidence_type_value}' is invalid."
            )
            continue
        if evidence_type_value not in material.evidence_types:
            missing.append(f"Required evidence '{evidence_type_value}' is missing.")
            continue
        verification_needed = max(
            _verification_level(required_verification)
            if isinstance(required_verification, str)
            else 0,
            _verification_level(VerificationStatus.LAB_VERIFIED.value)
            if evidence_type_value == "LAB_CERTIFICATE"
            else 0,
        ) > _verification_level(VerificationStatus.EVIDENCE_ATTACHED.value)
        if verification_needed:
            missing.append(
                f"Attached '{evidence_type_value}' evidence does not establish the "
                "required verification status."
            )

    return DimensionResult(
        score=Decimal("100"),
        missing_information=_deduplicate(missing),
        provisional=bool(missing),
    )


def _profile_key(profile: ApplicationProfileFact) -> tuple[str, str, str]:
    return (
        _normalise_text(profile.category_code),
        _normalise_text(profile.material),
        _normalise_text(profile.application_name),
    )


def _material_name_matches_curated(material_name: str, curated_material: str) -> bool:
    mat_norm = _normalise_text(material_name)
    for variant in curated_material.split("/"):
        var_norm = _normalise_text(variant)
        if var_norm and (var_norm in mat_norm or mat_norm in var_norm):
            return True
    return False


def _find_application_profile(
    material: MaterialFact,
    requirement: RequirementFact,
    knowledge: ApplicationKnowledge,
) -> DimensionResult:
    matching_key = (
        _normalise_text(requirement.category_code),
        _normalise_text(material.material_name),
        _normalise_text(requirement.intended_application),
    )
    matching_profiles = [
        profile for profile in knowledge.profiles if _profile_key(profile) == matching_key
    ]
    if not matching_profiles:
        req_cat = _normalise_text(requirement.category_code)
        req_app = _normalise_text(requirement.intended_application)
        matching_profiles = [
            profile
            for profile in knowledge.profiles
            if _normalise_text(profile.category_code) == req_cat
            and _normalise_text(profile.application_name) == req_app
            and _material_name_matches_curated(material.material_name, profile.material)
        ]

    if not matching_profiles:
        return DimensionResult(
            score=Decimal("60"),
            missing_information=(
                "No exact curated application profile supports this material and application.",
                *knowledge.missing_information,
            ),
            provisional=True,
        )
    if len(matching_profiles) > 1:
        profile_statuses = ", ".join(
            sorted({profile.validation_status for profile in matching_profiles})
        )
        return DimensionResult(
            score=Decimal("60"),
            missing_information=(
                f"Multiple curated application profiles match this material and application "
                f"(statuses: {profile_statuses}); manual resolution is required.",
                *knowledge.missing_information,
            ),
            provisional=True,
        )

    source_valid = [
        profile
        for profile in matching_profiles
        if profile.source_ids
        and all(source_id in knowledge.source_ids for source_id in profile.source_ids)
    ]
    established = [
        profile
        for profile in source_valid
        if profile.validation_status == ApplicationValidationStatus.ESTABLISHED_REFERENCE.value
    ]
    if established:
        profile = established[0]
        property_gaps: list[str] = []
        for property_name in profile.required_properties:
            attribute = _best_attribute(material.attributes, property_name)
            if attribute is None or _attribute_authority(attribute) == 0:
                property_gaps.append(property_name)

        unresolved_profile_data = bool(
            property_gaps or profile.processing_requirements or profile.limitations
        )
        if unresolved_profile_data:
            missing = [
                f"Required application property '{name}' is missing or unverified."
                for name in property_gaps
            ]
            if profile.processing_requirements:
                missing.append(
                    "Curated processing requirements need confirmation against "
                    "the supplier process."
                )
            if profile.limitations:
                missing.append("Curated application limitations require review for this material.")
            missing.extend(knowledge.missing_information)
            return DimensionResult(
                score=Decimal("60"),
                missing_information=_deduplicate(missing),
                provisional=True,
            )
        return DimensionResult(
            score=Decimal("100"),
            missing_information=knowledge.missing_information,
            provisional=bool(knowledge.missing_information),
        )

    candidate = [
        profile
        for profile in source_valid
        if profile.validation_status == ApplicationValidationStatus.CANDIDATE_WITH_SOURCES.value
    ]
    if candidate:
        return DimensionResult(
            score=Decimal("60"),
            missing_information=(
                "Curated application profile status is CANDIDATE_WITH_SOURCES; "
                "it is not established compatibility.",
                *knowledge.missing_information,
            ),
            provisional=True,
        )

    invalid_sources = any(
        profile.source_ids
        and any(source_id not in knowledge.source_ids for source_id in profile.source_ids)
        for profile in matching_profiles
    )
    if invalid_sources or any(not profile.source_ids for profile in matching_profiles):
        profile_note = (
            f"Application profile status is {matching_profiles[0].validation_status}; "
            "source references are missing or unresolved."
        )
    elif any(
        profile.validation_status == ApplicationValidationStatus.REJECTED.value
        for profile in matching_profiles
    ):
        profile_note = "A rejected application profile cannot establish compatibility."
    else:
        profile_note = (
            f"Application profile status is {matching_profiles[0].validation_status}; "
            "source verification is pending."
        )

    return DimensionResult(
        score=Decimal("60"),
        missing_information=(profile_note, *knowledge.missing_information),
        provisional=True,
    )


def score_process_compatibility(
    material: MaterialFact,
    requirement: RequirementFact,
    knowledge: ApplicationKnowledge,
) -> DimensionResult:
    return _find_application_profile(material, requirement, knowledge)


def load_curated_application_knowledge(
    repository_root: Path | None = None,
) -> ApplicationKnowledge:
    root = repository_root or Path(__file__).resolve().parents[3]
    profiles_path = root / "knowledge" / "application_profiles.json"
    sources_path = root / "knowledge" / "sources.json"
    missing: list[str] = []

    if profiles_path.is_file():
        profiles_payload = json.loads(profiles_path.read_text(encoding="utf-8"))
    else:
        profiles_payload = []
        missing.append("Curated application profile file is unavailable.")

    if sources_path.is_file():
        sources_payload = json.loads(sources_path.read_text(encoding="utf-8"))
    else:
        sources_payload = []
        missing.append("Curated application source file is unavailable.")

    if not isinstance(profiles_payload, list) or not isinstance(sources_payload, list):
        raise ValueError("Curated application knowledge files must contain JSON arrays.")

    profiles: list[ApplicationProfileFact] = []
    for record in profiles_payload:
        if not isinstance(record, Mapping):
            raise ValueError("Each curated application profile must be a JSON object.")
        category_code = record.get("category_code")
        material = record.get("material")
        application_name = record.get("application", record.get("application_name"))
        source_ids = record.get("source_ids", record.get("source_references", []))
        required_properties = record.get("required_properties", [])
        processing_requirements = record.get("processing_requirements", [])
        limitations = record.get("limitations", [])
        if not (
            isinstance(category_code, str)
            and isinstance(material, str)
            and isinstance(application_name, str)
            and isinstance(source_ids, list)
            and all(isinstance(item, str) for item in source_ids)
            and isinstance(required_properties, list)
            and all(isinstance(item, str) for item in required_properties)
            and isinstance(processing_requirements, list)
            and all(isinstance(item, str) for item in processing_requirements)
            and isinstance(limitations, list)
            and all(isinstance(item, str) for item in limitations)
        ):
            raise ValueError("A curated application profile has invalid required fields.")
        validation_status = record.get("validation_status")
        if validation_status not in {member.value for member in ApplicationValidationStatus}:
            raise ValueError("A curated application profile has an invalid validation status.")
        profiles.append(
            ApplicationProfileFact(
                profile_id=str(record.get("id", "")),
                category_code=category_code,
                material=material,
                application_name=application_name,
                validation_status=validation_status,
                source_ids=tuple(source_ids),
                required_properties=tuple(required_properties),
                processing_requirements=tuple(processing_requirements),
                limitations=tuple(limitations),
            )
        )

    curated_source_ids: set[str] = set()
    for source in sources_payload:
        if not isinstance(source, Mapping) or not isinstance(source.get("id"), str):
            raise ValueError("Each curated source must contain a string id.")
        curated_source_ids.add(source["id"])

    return ApplicationKnowledge(
        profiles=tuple(profiles),
        source_ids=frozenset(curated_source_ids),
        missing_information=tuple(missing),
    )


def _database_application_profiles(db: Session) -> tuple[ApplicationProfileFact, ...]:
    statement = select(ApplicationProfile).options(selectinload(ApplicationProfile.category))
    records = db.scalars(statement).all()
    return tuple(
        ApplicationProfileFact(
            profile_id=str(profile.id),
            category_code=profile.category.code,
            material=profile.material,
            application_name=profile.application_name,
            validation_status=profile.validation_status,
            source_ids=tuple(profile.source_references),
            required_properties=tuple(profile.required_properties),
            processing_requirements=tuple(profile.processing_requirements),
            limitations=tuple(profile.limitations),
        )
        for profile in records
    )


def combine_application_profiles(
    knowledge: ApplicationKnowledge,
    database_profiles: Sequence[ApplicationProfileFact],
) -> ApplicationKnowledge:
    database_keys = {_profile_key(profile) for profile in database_profiles}
    profiles = [
        profile for profile in knowledge.profiles if _profile_key(profile) not in database_keys
    ]
    profiles.extend(database_profiles)
    return ApplicationKnowledge(
        profiles=tuple(profiles),
        source_ids=knowledge.source_ids,
        missing_information=knowledge.missing_information,
    )


def _base_gate_failures(
    material: MaterialFact,
    requirement: RequirementFact,
) -> tuple[list[str], list[str]]:
    failures: list[str] = []
    missing: list[str] = []
    if material.listing_status != ListingStatus.PUBLISHED.value:
        failures.append("Material listing is not PUBLISHED.")
    if material.supplier_business_status != BusinessVerificationStatus.ACTIVE.value:
        failures.append("Supplier business is not ACTIVE.")
    if requirement.status != RequirementStatus.ACTIVE.value:
        failures.append("Buyer requirement is not ACTIVE.")
    if requirement.buyer_business_status != BusinessVerificationStatus.ACTIVE.value:
        failures.append("Buyer business is not ACTIVE.")
    if not material.category_active or not requirement.category_active:
        failures.append("Material category is not active.")
    if material.category_id != requirement.category_id:
        failures.append("Material and requirement categories are incompatible.")
    if not units_are_compatible(material.quantity_unit, requirement.quantity_unit):
        failures.append("Material and requirement quantity units are incompatible.")
    if material.available_quantity <= 0:
        failures.append("Available quantity must be positive.")
    if requirement.required_quantity <= 0:
        failures.append("Required quantity must be positive.")
    if material.restricted_classification is True:
        failures.append("Material has a restricted classification.")

    minimum_batch_value = requirement.specifications.get("minimum_viable_batch")
    minimum_batch = _decimal(minimum_batch_value)
    if minimum_batch_value is not None and (minimum_batch is None or minimum_batch < 0):
        missing.append("Minimum viable batch specification is invalid.")
    if minimum_batch is not None and minimum_batch >= 0:
        minimum_unit = requirement.specifications.get(
            "minimum_viable_batch_unit",
            requirement.quantity_unit,
        )
        if not isinstance(minimum_unit, str) or not units_are_compatible(
            material.quantity_unit,
            minimum_unit,
        ):
            missing.append("Minimum viable batch unit is not comparable.")
        else:
            available = convert_quantity(
                material.available_quantity,
                material.quantity_unit,
                minimum_unit,
            )
            if available is None:
                missing.append("Minimum viable batch quantity cannot be normalized.")
            elif available < minimum_batch:
                failures.append("Available quantity is below the minimum viable batch.")
    return failures, missing


def evaluate_match(
    material: MaterialFact,
    requirement: RequirementFact,
    knowledge: ApplicationKnowledge,
) -> MatchEvaluation:
    """Evaluate one candidate deterministically without database access."""
    hard_failures, gate_missing = _base_gate_failures(material, requirement)

    process = score_process_compatibility(material, requirement, knowledge)
    quality = score_quality(material.attributes, requirement.specifications)
    contamination = score_contamination(material, requirement.specifications)
    required_evidence = evaluate_required_evidence(
        material,
        requirement.specifications,
    )
    quantity = score_quantity_compatibility(material, requirement)
    logistics = score_logistics(material.district, requirement.preferred_district)
    economics = score_economics(
        material.unit_price,
        material.price_currency,
        material.quantity_unit,
        requirement.budget_per_unit,
        requirement.currency,
        requirement.quantity_unit,
    )
    supply = score_supply_consistency(
        material.availability_frequency,
        requirement.availability_frequency,
        season_dates_documented=(
            material.season_start is not None and material.season_end is not None
        ),
    )

    hard_failures.extend(quality.ineligible_reasons)
    hard_failures.extend(contamination.ineligible_reasons)
    results = {
        "process_compatibility": process,
        "quality_compatibility": quality,
        "quantity_compatibility": quantity,
        "logistics": logistics,
        "economics": economics,
        "supply_consistency": supply,
    }

    missing: list[str] = list(knowledge.missing_information)
    missing.extend(gate_missing)
    provisional = material.restricted_classification is None or bool(gate_missing)
    if material.restricted_classification is None:
        missing.append(HAZARD_REFERENCE_MISSING)
    missing.extend(required_evidence.missing_information)
    provisional = provisional or required_evidence.provisional
    missing.extend(contamination.missing_information)
    provisional = provisional or contamination.provisional
    for result in results.values():
        missing.extend(result.missing_information)
        provisional = provisional or result.provisional

    scores: dict[str, Decimal] = {}
    for name, result in results.items():
        resolved = _resolve_unavailable_dimension(result)
        if resolved.score is None:
            raise ValueError(f"Unable to resolve score for dimension {name}")
        scores[name] = _quantize_score(resolved.score)

    if hard_failures:
        missing.extend(hard_failures)
        return MatchEvaluation(
            eligibility=MatchEligibilityStatus.INELIGIBLE,
            score=Decimal("0.00"),
            breakdown=scores,
            missing_information=_deduplicate(missing),
        )

    eligibility = (
        MatchEligibilityStatus.PROVISIONAL if provisional else MatchEligibilityStatus.ELIGIBLE
    )
    return MatchEvaluation(
        eligibility=eligibility,
        score=calculate_weighted_score(scores),
        breakdown=scores,
        missing_information=_deduplicate(missing),
    )


def _extract_verified_restricted_classification(material: MaterialPassport) -> bool | None:
    """Derive restricted status only from lab-verified hazard attributes."""
    restricted_tokens = {
        "HAZARDOUS",
        "RESTRICTED",
        "TOXIC",
        "FLAMMABLE",
        "CORROSIVE",
        "TRUE",
        "YES",
    }
    safe_tokens = {
        "NON_HAZARDOUS",
        "NON-HAZARDOUS",
        "SAFE",
        "EXEMPT",
        "NOT_RESTRICTED",
        "FALSE",
        "NO",
    }
    for attribute in material.attributes:
        if attribute.verification_status != VerificationStatus.LAB_VERIFIED.value:
            continue
        name = attribute.attribute_name.strip().lower().replace(" ", "_")
        if name not in {"hazard_classification", "restricted_classification", "hazardous"}:
            continue
        raw_text = (attribute.text_value or "").strip().upper()
        if raw_text in restricted_tokens:
            return True
        if raw_text in safe_tokens:
            return False
    return None


def _material_fact(material: MaterialPassport) -> MaterialFact:
    return MaterialFact(
        id=material.id,
        category_id=material.category_id,
        category_code=material.category.code,
        category_active=material.category.is_active,
        material_name=material.material_name,
        source_process=material.source_process,
        available_quantity=material.available_quantity,
        quantity_unit=material.quantity_unit,
        availability_frequency=material.availability_frequency,
        district=material.district,
        unit_price=material.unit_price,
        price_currency=material.price_currency,
        listing_status=material.listing_status,
        supplier_business_status=material.supplier_business.verification_status,
        attributes=tuple(
            AttributeFact(
                name=attribute.attribute_name,
                numeric_value=attribute.numeric_value,
                text_value=attribute.text_value,
                unit=attribute.unit,
                source_type=attribute.source_type,
                verification_status=attribute.verification_status,
                measured_at=attribute.measured_at,
                created_at=attribute.created_at,
            )
            for attribute in material.attributes
        ),
        evidence_types=frozenset(evidence.evidence_type for evidence in material.evidence),
        restricted_classification=_extract_verified_restricted_classification(material),
    )


def _requirement_fact(requirement: BuyerRequirement) -> RequirementFact:
    return RequirementFact(
        id=requirement.id,
        category_id=requirement.category_id,
        category_code=requirement.category.code,
        category_active=requirement.category.is_active,
        intended_application=requirement.intended_application,
        required_quantity=requirement.required_quantity,
        quantity_unit=requirement.quantity_unit,
        availability_frequency=requirement.availability_frequency,
        specifications=requirement.specifications,
        budget_per_unit=requirement.budget_per_unit,
        conventional_unit_cost=requirement.conventional_unit_cost,
        currency=requirement.currency,
        preferred_district=requirement.preferred_district,
        buyer_business_status=requirement.buyer_business.verification_status,
        status=requirement.status,
        buyer_business_id=requirement.buyer_business_id,
    )


def _require_requirement_membership(
    db: Session,
    requirement: BuyerRequirement,
    user: User,
) -> None:
    membership_id = db.scalar(
        select(BusinessMember.id).where(
            BusinessMember.business_id == requirement.buyer_business_id,
            BusinessMember.user_id == user.id,
            BusinessMember.role == MembershipRole.BUYER.value,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
        )
    )
    if membership_id is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Buyer requirement not found",
        )
    if requirement.buyer_business.verification_status != BusinessVerificationStatus.ACTIVE.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "BUSINESS_NOT_VERIFIED",
                "message": "The buyer business must be ACTIVE to calculate matches.",
            },
        )
    if requirement.status != RequirementStatus.ACTIVE.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only ACTIVE buyer requirements can be matched.",
        )


def calculate_and_store_matches(
    db: Session,
    requirement_id: UUID,
    user: User,
) -> tuple[UUID, BuyerRequirement, list[Match]]:
    requirement = db.scalar(
        select(BuyerRequirement)
        .where(BuyerRequirement.id == requirement_id)
        .options(
            selectinload(BuyerRequirement.category),
            selectinload(BuyerRequirement.buyer_business),
        )
    )
    if requirement is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Buyer requirement not found",
        )

    _require_requirement_membership(db, requirement, user)
    knowledge = load_curated_application_knowledge()
    database_profiles = _database_application_profiles(db)
    knowledge = combine_application_profiles(knowledge, database_profiles)

    candidates = db.scalars(
        select(MaterialPassport)
        .where(MaterialPassport.listing_status == ListingStatus.PUBLISHED.value)
        .options(
            selectinload(MaterialPassport.category),
            selectinload(MaterialPassport.supplier_business),
            selectinload(MaterialPassport.attributes),
            selectinload(MaterialPassport.evidence),
        )
        .order_by(MaterialPassport.id)
    ).all()

    run_id = uuid4()
    rows: list[Match] = []
    for candidate in candidates:
        evaluation = evaluate_match(
            _material_fact(candidate),
            _requirement_fact(requirement),
            knowledge,
        )
        breakdown = {key: float(value) for key, value in evaluation.breakdown.items()}
        rows.append(
            Match(
                matching_run_id=run_id,
                passport_id=candidate.id,
                requirement_id=requirement.id,
                score=evaluation.score,
                breakdown=breakdown,
                eligibility_status=evaluation.eligibility.value,
                missing_information=list(evaluation.missing_information),
                explanation=None,
            )
        )

    try:
        db.add_all(rows)
        db.commit()
        for row in rows:
            db.refresh(row)
    except Exception:
        db.rollback()
        raise

    rows.sort(
        key=lambda row: (
            0 if row.eligibility_status == MatchEligibilityStatus.ELIGIBLE.value else 1,
            -row.score,
            str(row.passport_id),
        )
    )
    return run_id, requirement, rows


def get_authorized_match(
    db: Session,
    match_id: UUID,
    user: User,
) -> Match:
    match = db.scalar(
        select(Match)
        .where(Match.id == match_id)
        .options(
            selectinload(Match.requirement).selectinload(BuyerRequirement.buyer_business),
            selectinload(Match.passport).selectinload(MaterialPassport.supplier_business),
        )
    )
    if match is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Match not found",
        )

    if user.platform_role == PlatformRole.ADMIN.value:
        return match

    buyer_member_id = db.scalar(
        select(BusinessMember.id).where(
            BusinessMember.business_id == match.requirement.buyer_business_id,
            BusinessMember.user_id == user.id,
            BusinessMember.role == MembershipRole.BUYER.value,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
        )
    )
    if buyer_member_id is not None:
        return match

    supplier_member_id = db.scalar(
        select(BusinessMember.id).where(
            BusinessMember.business_id == match.passport.supplier_business_id,
            BusinessMember.user_id == user.id,
            BusinessMember.role == MembershipRole.SUPPLIER.value,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
        )
    )
    if (
        supplier_member_id is not None
        and match.eligibility_status != MatchEligibilityStatus.INELIGIBLE.value
        and match.passport.listing_status == ListingStatus.PUBLISHED.value
    ):
        return match

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Match not found",
    )
