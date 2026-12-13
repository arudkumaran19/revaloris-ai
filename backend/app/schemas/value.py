"""Pydantic schemas for circular value calculations."""

from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.database.enums import QuantityUnit

ValueInputStatus = Literal["USER_PROVIDED_UNVERIFIED_ESTIMATE"]


class ValueCalculationRequest(BaseModel):
    """Cost inputs for a functional-unit value estimate."""

    model_config = ConfigDict(extra="forbid")

    conventional_cost_per_unit: Decimal = Field(ge=0)
    material_cost: Decimal = Field(ge=0)
    transport_cost: Decimal = Field(ge=0)
    processing_cost: Decimal = Field(ge=0)
    testing_cost: Decimal = Field(ge=0)
    handling_cost: Decimal = Field(ge=0)
    storage_cost: Decimal = Field(ge=0)
    usable_yield_ratio: Decimal = Field(gt=0, le=1)
    unit: QuantityUnit
    currency: str = Field(pattern=r"^[A-Z]{3}$")

    @field_validator(
        "conventional_cost_per_unit",
        "material_cost",
        "transport_cost",
        "processing_cost",
        "testing_cost",
        "handling_cost",
        "storage_cost",
        "usable_yield_ratio",
    )
    @classmethod
    def require_finite_decimal(cls, value: Decimal) -> Decimal:
        if not value.is_finite():
            raise ValueError("Value must be finite")
        return value


class ValueInputEstimate(BaseModel):
    """An input value whose evidence has not been independently verified."""

    value: Decimal
    status: ValueInputStatus = "USER_PROVIDED_UNVERIFIED_ESTIMATE"


class ValueCalculationBreakdown(BaseModel):
    """Input provenance and intermediate values used by the calculation."""

    conventional_cost_per_functional_unit: ValueInputEstimate
    material_cost_per_input_unit: ValueInputEstimate
    transport_cost_per_input_unit: ValueInputEstimate
    processing_cost_per_input_unit: ValueInputEstimate
    testing_cost_per_input_unit: ValueInputEstimate
    handling_cost_per_input_unit: ValueInputEstimate
    storage_cost_per_input_unit: ValueInputEstimate
    usable_yield_ratio: ValueInputEstimate
    total_alternative_cost_per_input_unit: Decimal
    other_alternative_cost_per_input_unit: Decimal
    break_even_note: str | None


class ValueCalculationResponse(BaseModel):
    """Functional-unit costs, estimated savings, and calculation details."""

    alternative_cost_per_functional_unit: Decimal
    conventional_cost_per_functional_unit: Decimal
    estimated_savings_per_functional_unit: Decimal
    break_even_material_price: Decimal
    calculation_breakdown: ValueCalculationBreakdown
    unit: QuantityUnit
    currency: str
    status: Literal["ESTIMATE"] = "ESTIMATE"
    missing_assumptions: list[str]


class ValueSensitivityScenario(BaseModel):
    """Deterministic sensitivity delta computed from user-provided cost assumptions."""

    scenario_name: str
    estimated_savings_per_functional_unit: Decimal
    delta_from_baseline: Decimal


class LLMValueExplanationRaw(BaseModel):
    """Raw structured explanation returned by Gemini for a value calculation."""

    model_config = ConfigDict(extra="forbid")

    explanation: str = Field(min_length=1, max_length=2000)


class ValueExplanationResponse(BaseModel):
    """Deterministic sensitivity calculation paired with a read-only AI summary."""

    calculation: ValueCalculationResponse
    primary_cost_driver: str
    sensitivities: list[ValueSensitivityScenario]
    explanation: str
