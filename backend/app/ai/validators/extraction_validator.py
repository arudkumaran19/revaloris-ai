"""Strict validation and normalization for AI-extracted material drafts."""

from __future__ import annotations

import json
from collections.abc import Iterable
from decimal import Decimal, InvalidOperation
from typing import Any

from pydantic import ValidationError

from app.ai.exceptions import AIOutputValidationError
from app.ai.schemas import (
    LLMExtractionRawOutput,
    MaterialExtractionAttribute,
    MaterialExtractionDraft,
)
from app.database.enums import AttributeUnit, AvailabilityFrequency, QuantityUnit

_UNIT_ALIASES: dict[str, QuantityUnit] = {
    "KG": QuantityUnit.KG,
    "KGS": QuantityUnit.KG,
    "KILOGRAM": QuantityUnit.KG,
    "KILOGRAMS": QuantityUnit.KG,
    "TON": QuantityUnit.TONNE,
    "TONS": QuantityUnit.TONNE,
    "TONNE": QuantityUnit.TONNE,
    "TONNES": QuantityUnit.TONNE,
    "MT": QuantityUnit.TONNE,
    "L": QuantityUnit.LITER,
    "LITER": QuantityUnit.LITER,
    "LITERS": QuantityUnit.LITER,
    "LITRE": QuantityUnit.LITER,
    "LITRES": QuantityUnit.LITER,
    "M3": QuantityUnit.CUBIC_METER,
    "CUBIC_METER": QuantityUnit.CUBIC_METER,
    "CUBIC_METERS": QuantityUnit.CUBIC_METER,
    "UNIT": QuantityUnit.UNIT,
    "UNITS": QuantityUnit.UNIT,
    "PCS": QuantityUnit.UNIT,
    "PIECES": QuantityUnit.UNIT,
}

_ATTR_UNIT_ALIASES: dict[str, AttributeUnit] = {
    **{k: AttributeUnit(v.value) for k, v in _UNIT_ALIASES.items()},
    "%": AttributeUnit.PERCENT,
    "PCT": AttributeUnit.PERCENT,
    "PERCENT": AttributeUnit.PERCENT,
    "PERCENTAGE": AttributeUnit.PERCENT,
    "MJ/KG": AttributeUnit.MJ_PER_KG,
    "MJ_PER_KG": AttributeUnit.MJ_PER_KG,
    "MM": AttributeUnit.MM,
    "PH": AttributeUnit.PH,
    "PPM": AttributeUnit.PPM,
    "DAY": AttributeUnit.DAYS,
    "DAYS": AttributeUnit.DAYS,
    "TEXT": AttributeUnit.TEXT,
}

_FREQ_ALIASES: dict[str, AvailabilityFrequency] = {
    "ONE_OFF": AvailabilityFrequency.ONE_OFF,
    "ONEOFF": AvailabilityFrequency.ONE_OFF,
    "ONE-OFF": AvailabilityFrequency.ONE_OFF,
    "ONCE": AvailabilityFrequency.ONE_OFF,
    "DAILY": AvailabilityFrequency.DAILY,
    "PER_DAY": AvailabilityFrequency.DAILY,
    "WEEKLY": AvailabilityFrequency.WEEKLY,
    "PER_WEEK": AvailabilityFrequency.WEEKLY,
    "MONTHLY": AvailabilityFrequency.MONTHLY,
    "PER_MONTH": AvailabilityFrequency.MONTHLY,
    "SEASONAL": AvailabilityFrequency.SEASONAL,
    "CONTINUOUS": AvailabilityFrequency.CONTINUOUS,
}


def strip_json_fences(raw_text: str) -> str:
    """Remove optional markdown ```json fences around structured model responses."""
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()
    return cleaned


def _parse_raw_output(
    raw_output: str | dict[str, Any] | LLMExtractionRawOutput,
) -> LLMExtractionRawOutput:
    if isinstance(raw_output, LLMExtractionRawOutput):
        return raw_output
    if isinstance(raw_output, str):
        try:
            parsed: Any = json.loads(strip_json_fences(raw_output))
        except json.JSONDecodeError as exc:
            raise AIOutputValidationError("AI extraction output was not valid JSON") from exc
    elif isinstance(raw_output, dict):
        parsed = raw_output
    else:
        raise AIOutputValidationError("Unsupported AI extraction output type")

    try:
        return LLMExtractionRawOutput.model_validate(parsed)
    except ValidationError as exc:
        raise AIOutputValidationError("AI extraction output failed schema validation") from exc


def _normalize_quantity(raw_quantity: float | None) -> Decimal | None:
    if raw_quantity is None:
        return None
    try:
        dec = Decimal(str(raw_quantity))
    except (InvalidOperation, ValueError):
        return None
    if not dec.is_finite() or dec <= Decimal("0"):
        return None
    return dec


def _normalize_unit(raw_unit: str | None) -> QuantityUnit | None:
    if not raw_unit:
        return None
    key = raw_unit.strip().upper().replace(" ", "_")
    return _UNIT_ALIASES.get(key)


def _normalize_attr_unit(raw_unit: str | None) -> AttributeUnit | None:
    if not raw_unit:
        return None
    key = raw_unit.strip().upper().replace(" ", "_")
    return _ATTR_UNIT_ALIASES.get(key)


def _normalize_frequency(raw_freq: str | None) -> AvailabilityFrequency | None:
    if not raw_freq:
        return None
    key = raw_freq.strip().upper().replace(" ", "_")
    return _FREQ_ALIASES.get(key)


def _deduplicate_non_empty(items: Iterable[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for item in items:
        normalized = item.strip()
        if normalized and normalized not in seen:
            seen.add(normalized)
            result.append(normalized)
    return result


def validate_extraction_output(
    raw_output: str | dict[str, Any] | LLMExtractionRawOutput,
    *,
    allowed_category_codes: set[str],
) -> MaterialExtractionDraft:
    """Validate and normalize model extraction output into MaterialExtractionDraft.

    Enforces:
    - Unknown or disallowed category_code values become None (never hallucinated).
    - Non-positive or non-finite quantities become None and are flagged in missing_fields.
    - Provenance is always stamped as AI_EXTRACTED and requires_user_confirmation=True.
    - Every attribute is stamped with source_type=AI_EXTRACTED.
    """
    parsed = _parse_raw_output(raw_output)

    material_name = parsed.material_name.strip()
    if not material_name:
        raise AIOutputValidationError("AI extraction output must include a non-empty material_name")

    category_code: str | None = None
    if parsed.category_code:
        candidate = parsed.category_code.strip().upper()
        if candidate in allowed_category_codes:
            category_code = candidate

    source_process = parsed.source_process.strip() if parsed.source_process else None
    if source_process == "":
        source_process = None

    quantity = _normalize_quantity(parsed.quantity)
    unit = _normalize_unit(parsed.unit)
    availability_frequency = _normalize_frequency(parsed.availability_frequency)

    validated_attributes: list[MaterialExtractionAttribute] = []
    for raw_attr in parsed.attributes:
        attr_name = raw_attr.name.strip()
        if not attr_name:
            continue
        num_val: Decimal | None = None
        if raw_attr.numeric_value is not None:
            try:
                candidate_num = Decimal(str(raw_attr.numeric_value))
                if candidate_num.is_finite():
                    num_val = candidate_num
            except (InvalidOperation, ValueError):
                num_val = None

        text_val = raw_attr.text_value.strip() if raw_attr.text_value else None
        if text_val == "":
            text_val = None
        if num_val is not None and text_val is not None:
            text_val = None
        if num_val is None and text_val is None:
            continue

        validated_attributes.append(
            MaterialExtractionAttribute(
                name=attr_name,
                numeric_value=num_val,
                text_value=text_val,
                unit=_normalize_attr_unit(raw_attr.unit),
                source_type="AI_EXTRACTED",
            )
        )

    missing = list(parsed.missing_fields)
    if category_code is None:
        missing.append("category_code")
    if source_process is None:
        missing.append("source_process")
    if quantity is None:
        missing.append("quantity")
    if unit is None:
        missing.append("unit")
    if availability_frequency is None:
        missing.append("availability_frequency")

    try:
        return MaterialExtractionDraft(
            material_name=material_name,
            category_code=category_code,  # type: ignore[arg-type]
            source_process=source_process,
            quantity=quantity,
            unit=unit,
            availability_frequency=availability_frequency,
            attributes=validated_attributes,
            missing_fields=_deduplicate_non_empty(missing),
            provenance="AI_EXTRACTED",
            requires_user_confirmation=True,
        )
    except ValidationError as exc:
        raise AIOutputValidationError(
            "Normalized AI extraction output failed contract validation"
        ) from exc
