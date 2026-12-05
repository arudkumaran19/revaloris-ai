"""Deterministic matching endpoints."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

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


def _match_response(match: Match) -> MatchResponse:
    """Serialize a persisted match without changing its public contract."""
    breakdown = {
        key: value
        for key, value in match.breakdown.items()
    }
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
