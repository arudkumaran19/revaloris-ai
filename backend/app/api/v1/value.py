"""Circular value calculator and sensitivity explanation endpoints."""

import json
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import ValidationError

from app.ai.agents.runtime import AgentTextRunner, GoogleADKTextRunner, build_llm_agent
from app.ai.exceptions import (
    AIOutputValidationError,
    AIProviderConfigurationError,
    AIProviderTimeoutError,
)
from app.ai.validators.extraction_validator import strip_json_fences
from app.schemas.common import ApiSuccessResponse
from app.schemas.value import (
    LLMValueExplanationRaw,
    ValueCalculationRequest,
    ValueCalculationResponse,
    ValueExplanationResponse,
    ValueSensitivityScenario,
)
from app.security.current_user import CurrentUser
from app.services.value_service import calculate_circular_value

router = APIRouter(tags=["value"])


def get_ai_value_runner() -> AgentTextRunner:
    """Provide the default ADK runner for circular value sensitivity explanations."""
    return GoogleADKTextRunner()


@router.post(
    "/value/calculate",
    response_model=ApiSuccessResponse[ValueCalculationResponse],
)
def calculate_value(
    request: ValueCalculationRequest,
    _current_user: CurrentUser,
) -> ApiSuccessResponse[ValueCalculationResponse]:
    """Return a deterministic value estimate for an authenticated caller."""

    return ApiSuccessResponse(data=calculate_circular_value(request))


def _compute_sensitivities(
    request: ValueCalculationRequest,
    baseline: ValueCalculationResponse,
) -> tuple[str, list[ValueSensitivityScenario]]:
    drivers = {
        "material_cost": request.material_cost,
        "transport_cost": request.transport_cost,
        "processing_cost": request.processing_cost,
        "testing_cost": request.testing_cost,
        "handling_cost": request.handling_cost,
        "storage_cost": request.storage_cost,
    }
    primary_driver = max(drivers.items(), key=lambda item: item[1])[0]

    yield_drop_ratio = max(Decimal("0.01"), request.usable_yield_ratio * Decimal("0.90"))
    yield_drop_calc = calculate_circular_value(
        request.model_copy(update={"usable_yield_ratio": yield_drop_ratio})
    )
    cost_spike_calc = calculate_circular_value(
        request.model_copy(
            update={
                "transport_cost": request.transport_cost * Decimal("1.20"),
                "processing_cost": request.processing_cost * Decimal("1.20"),
            }
        )
    )
    sensitivities = [
        ValueSensitivityScenario(
            scenario_name="usable_yield_ratio_minus_10pct",
            estimated_savings_per_functional_unit=(
                yield_drop_calc.estimated_savings_per_functional_unit
            ),
            delta_from_baseline=(
                yield_drop_calc.estimated_savings_per_functional_unit
                - baseline.estimated_savings_per_functional_unit
            ),
        ),
        ValueSensitivityScenario(
            scenario_name="transport_and_processing_plus_20pct",
            estimated_savings_per_functional_unit=(
                cost_spike_calc.estimated_savings_per_functional_unit
            ),
            delta_from_baseline=(
                cost_spike_calc.estimated_savings_per_functional_unit
                - baseline.estimated_savings_per_functional_unit
            ),
        ),
    ]
    return primary_driver, sensitivities


@router.post(
    "/value/explain",
    response_model=ApiSuccessResponse[ValueExplanationResponse],
)
async def explain_value(
    request: ValueCalculationRequest,
    current_user: CurrentUser,
    runner: Annotated[AgentTextRunner, Depends(get_ai_value_runner)],
) -> ApiSuccessResponse[ValueExplanationResponse]:
    """Summarize deterministic circular-value sensitivity without altering any numbers."""
    baseline = calculate_circular_value(request)
    primary_driver, sensitivities = _compute_sensitivities(request, baseline)

    agent = build_llm_agent(
        name="value_sensitivity_explainer_agent",
        description="Explains deterministic circular value estimates and sensitivity drivers.",
        instruction=(
            "Summarize the deterministic circular-value estimate, primary cost driver, "
            "and sensitivity scenarios in concise plain business language. Never invent "
            "or alter numeric values, and note that all inputs remain ESTIMATEs."
        ),
        output_schema=LLMValueExplanationRaw,
        output_key="value_explanation",
    )
    user_message = json.dumps(
        {
            "primary_cost_driver": primary_driver,
            "baseline": baseline.model_dump(mode="json"),
            "sensitivities": [s.model_dump(mode="json") for s in sensitivities],
        }
    )

    try:
        raw_text = await runner.run(
            agent=agent,
            user_message=user_message,
            actor_id=current_user.id,
            resource_id="value_calculator",
        )
        parsed = LLMValueExplanationRaw.model_validate(json.loads(strip_json_fences(raw_text)))
    except (json.JSONDecodeError, ValidationError, AIOutputValidationError) as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={"code": "VALIDATION_ERROR", "message": "AI value explanation failed."},
        ) from exc
    except (AIProviderConfigurationError, AIProviderTimeoutError) as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={
                "code": "UPSTREAM_ERROR",
                "message": "AI value explanation service is temporarily unavailable.",
            },
        ) from exc

    return ApiSuccessResponse(
        data=ValueExplanationResponse(
            calculation=baseline,
            primary_cost_driver=primary_driver,
            sensitivities=sensitivities,
            explanation=parsed.explanation.strip(),
        )
    )
