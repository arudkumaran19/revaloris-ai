"""Pydantic response models for deterministic matching."""

from decimal import Decimal
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, PlainSerializer

from app.database.enums import MatchEligibilityStatus


def _serialize_score(value: Decimal) -> float:
    """Serialize validated Decimal scores as JSON numbers for the shared contract."""
    return float(value)


Score = Annotated[
    Decimal,
    PlainSerializer(_serialize_score, return_type=float, when_used="json"),
]


class MatchBreakdownResponse(BaseModel):
    """The six deterministic, bounded score dimensions."""

    model_config = ConfigDict(extra="forbid")

    process_compatibility: Score = Field(ge=0, le=100)
    quality_compatibility: Score = Field(ge=0, le=100)
    quantity_compatibility: Score = Field(ge=0, le=100)
    logistics: Score = Field(ge=0, le=100)
    economics: Score = Field(ge=0, le=100)
    supply_consistency: Score = Field(ge=0, le=100)


class MatchResponse(BaseModel):
    """Public match payload aligned to contracts/match-response.schema.json."""

    model_config = ConfigDict(extra="forbid")

    match_id: UUID
    eligibility: MatchEligibilityStatus
    score: Score = Field(ge=0, le=100)
    breakdown: MatchBreakdownResponse
    missing_information: list[str]
    explanation: str | None = None


class MatchRunResponse(BaseModel):
    """Results returned for one buyer-initiated matching run."""

    requirement_id: UUID
    matches: list[MatchResponse]
