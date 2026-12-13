"""Curated application knowledge discovery and grounded explanation endpoints."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.ai.agents.application_agent import (
    discover_grounded_applications,
    explain_grounded_applications,
)
from app.ai.agents.runtime import AgentTextRunner, GoogleADKTextRunner
from app.ai.exceptions import (
    AIOutputValidationError,
    AIProviderConfigurationError,
    AIProviderTimeoutError,
)
from app.ai.schemas import (
    ApplicationDiscoveryResponse,
    ApplicationExplainRequest,
    GroundedApplicationExplanation,
)
from app.database.session import get_db
from app.schemas.common import ApiSuccessResponse
from app.security.authorization import require_platform_admin
from app.security.current_user import CurrentUser

router = APIRouter(prefix="/applications", tags=["applications"])

DatabaseSession = Annotated[Session, Depends(get_db)]


def get_ai_application_runner() -> AgentTextRunner:
    """Provide the default ADK runner for source-grounded application summaries."""
    return GoogleADKTextRunner()


@router.get(
    "",
    response_model=ApiSuccessResponse[ApplicationDiscoveryResponse],
)
def list_applications(
    current_user: CurrentUser,
    db: DatabaseSession,
    category_code: str | None = None,
    material: str | None = None,
    include_unverified: bool = False,
) -> ApiSuccessResponse[ApplicationDiscoveryResponse]:
    """Return curated application profiles restricted to source-grounded records by default."""
    if include_unverified:
        require_platform_admin(current_user)

    result = discover_grounded_applications(
        category_code=category_code,
        material=material,
        include_unverified=include_unverified,
        db=db,
    )
    return ApiSuccessResponse(data=result)


@router.post(
    "/explain",
    response_model=ApiSuccessResponse[GroundedApplicationExplanation],
)
async def explain_applications(
    request: ApplicationExplainRequest,
    current_user: CurrentUser,
    runner: Annotated[AgentTextRunner, Depends(get_ai_application_runner)],
) -> ApiSuccessResponse[GroundedApplicationExplanation]:
    """Summarize strictly source-grounded application profiles citing curated source IDs."""
    try:
        explanation = await explain_grounded_applications(
            category_code=request.category_code,
            material=request.material,
            material_attributes=request.material_attributes,
            actor_id=current_user.id,
            runner=runner,
        )
    except AIOutputValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={"code": "VALIDATION_ERROR", "message": str(exc)},
        ) from exc
    except (AIProviderConfigurationError, AIProviderTimeoutError) as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={
                "code": "UPSTREAM_ERROR",
                "message": "AI application explanation service is temporarily unavailable.",
            },
        ) from exc

    return ApiSuccessResponse(data=explanation)
