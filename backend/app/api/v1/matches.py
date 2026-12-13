"""Deterministic matching and AI explanation endpoints."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.ai.agents.marketplace_agent import explain_match_payload
from app.ai.agents.runtime import AgentTextRunner, GoogleADKTextRunner
from app.ai.exceptions import (
    AIOutputValidationError,
    AIProviderConfigurationError,
    AIProviderTimeoutError,
)
from app.ai.tools.matching import build_sanitized_match_payload
from app.database.enums import MatchEligibilityStatus
from app.database.session import get_db
from app.models.match import Match
from app.schemas.common import ApiSuccessResponse
from app.schemas.match import (
    MatchBreakdownResponse,
    MatchResponse,
    MatchRunResponse,
)
from app.security.current_user import CurrentUser
from app.services.matching_service import (
    calculate_and_store_matches,
    get_authorized_match,
)

router = APIRouter(tags=["matches"])

DatabaseSession = Annotated[Session, Depends(get_db)]


def get_ai_explanation_runner() -> AgentTextRunner:
    """Provide the default ADK runner for deterministic match explanation."""
    return GoogleADKTextRunner()


def _match_response(match: Match) -> MatchResponse:
    """Serialize a persisted match without changing its public contract."""
    breakdown = {key: value for key, value in match.breakdown.items()}
    return MatchResponse(
        match_id=match.id,
        eligibility=match.eligibility_status,
        score=match.score,
        breakdown=MatchBreakdownResponse(**breakdown),
        missing_information=match.missing_information,
        explanation=match.explanation,
    )


@router.post(
    "/requirements/{requirement_id}/matches",
    response_model=ApiSuccessResponse[MatchRunResponse],
)
def create_requirement_matches(
    requirement_id: UUID,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[MatchRunResponse]:
    """Calculate and persist one immutable run of candidate match snapshots."""
    _, requirement, matches = calculate_and_store_matches(
        db,
        requirement_id,
        current_user,
    )
    visible_matches = [
        _match_response(match)
        for match in matches
        if match.eligibility_status != MatchEligibilityStatus.INELIGIBLE.value
    ]
    return ApiSuccessResponse(
        data=MatchRunResponse(
            requirement_id=requirement.id,
            matches=visible_matches,
        )
    )


@router.get(
    "/matches/{match_id}",
    response_model=ApiSuccessResponse[MatchResponse],
)
def read_match(
    match_id: UUID,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[MatchResponse]:
    """Return a match only to its buyer, matched supplier, or a platform admin."""
    match = get_authorized_match(db, match_id, current_user)
    return ApiSuccessResponse(data=_match_response(match))


@router.post(
    "/matches/{match_id}/explain",
    response_model=ApiSuccessResponse[MatchResponse],
)
async def explain_match(
    match_id: UUID,
    current_user: CurrentUser,
    db: DatabaseSession,
    runner: Annotated[AgentTextRunner, Depends(get_ai_explanation_runner)],
    regenerate: Annotated[bool, Query()] = False,
) -> ApiSuccessResponse[MatchResponse]:
    """Generate and persist a plain-language AI explanation without altering scores."""
    match = get_authorized_match(db, match_id, current_user)
    if not regenerate and match.explanation:
        return ApiSuccessResponse(data=_match_response(match))

    payload = build_sanitized_match_payload(match)
    try:
        explanation_result = await explain_match_payload(
            match_payload=payload,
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
                "message": "AI match explanation service is temporarily unavailable.",
            },
        ) from exc

    match.explanation = explanation_result.explanation
    db.add(match)
    db.commit()

    response_data = _match_response(match).model_copy(
        update={"explanation": explanation_result.explanation}
    )
    return ApiSuccessResponse(data=response_data)
