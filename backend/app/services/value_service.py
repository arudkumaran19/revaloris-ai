"""Deterministic Decimal-based circular value calculations."""

from decimal import Decimal

from app.schemas.value import (
    ValueCalculationBreakdown,
    ValueCalculationRequest,
    ValueCalculationResponse,
    ValueInputEstimate,
)

UNVERIFIED_INPUT_NOTE = (
    "No supporting evidence was supplied; all cost and yield inputs are "
    "user-provided, unverified estimates."
)
UNREACHABLE_BREAK_EVEN_NOTE = (
    "No non-negative material price would reach break-even under these inputs."
)


def calculate_circular_value(
    request: ValueCalculationRequest,
) -> ValueCalculationResponse:
    """Calculate equivalent functional-unit costs without assuming missing values."""

    other_costs = (
        request.transport_cost
        + request.processing_cost
        + request.testing_cost
        + request.handling_cost
        + request.storage_cost
    )
    total_alternative_cost = request.material_cost + other_costs
    alternative_cost_per_functional_unit = total_alternative_cost / request.usable_yield_ratio
    conventional_cost_per_functional_unit = request.conventional_cost_per_unit
    estimated_savings = conventional_cost_per_functional_unit - alternative_cost_per_functional_unit
    break_even_material_price = (
        request.usable_yield_ratio * conventional_cost_per_functional_unit - other_costs
    )
    break_even_note = (
        UNREACHABLE_BREAK_EVEN_NOTE if break_even_material_price < Decimal("0") else None
    )

    return ValueCalculationResponse(
        alternative_cost_per_functional_unit=alternative_cost_per_functional_unit,
        conventional_cost_per_functional_unit=conventional_cost_per_functional_unit,
        estimated_savings_per_functional_unit=estimated_savings,
        break_even_material_price=break_even_material_price,
        calculation_breakdown=ValueCalculationBreakdown(
            conventional_cost_per_functional_unit=ValueInputEstimate(
                value=conventional_cost_per_functional_unit
            ),
            material_cost_per_input_unit=ValueInputEstimate(value=request.material_cost),
            transport_cost_per_input_unit=ValueInputEstimate(value=request.transport_cost),
            processing_cost_per_input_unit=ValueInputEstimate(value=request.processing_cost),
            testing_cost_per_input_unit=ValueInputEstimate(value=request.testing_cost),
            handling_cost_per_input_unit=ValueInputEstimate(value=request.handling_cost),
            storage_cost_per_input_unit=ValueInputEstimate(value=request.storage_cost),
            usable_yield_ratio=ValueInputEstimate(value=request.usable_yield_ratio),
            total_alternative_cost_per_input_unit=total_alternative_cost,
            other_alternative_cost_per_input_unit=other_costs,
            break_even_note=break_even_note,
        ),
        unit=request.unit,
        currency=request.currency,
        missing_assumptions=[UNVERIFIED_INPUT_NOTE],
    )
