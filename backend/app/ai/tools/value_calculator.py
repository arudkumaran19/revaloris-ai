"""Circular value calculator tool delegating to deterministic backend service."""

from __future__ import annotations

from app.ai.schemas import ActorContext
from app.schemas.value import ValueCalculationRequest, ValueCalculationResponse
from app.services.value_service import calculate_circular_value as service_calculate_circular_value


def calculate_circular_value(
    cost_inputs: ValueCalculationRequest,
    actor_context: ActorContext,
) -> ValueCalculationResponse:
    """Delegate economic calculations to the canonical deterministic backend service."""
    _ = actor_context.user_id
    return service_calculate_circular_value(cost_inputs)
