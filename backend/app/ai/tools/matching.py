"""Authorised read and deterministic matching tool wrappers."""

from __future__ import annotations

from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.ai.exceptions import AIAuthorizationError
from app.ai.schemas import ActorContext, PassportSummaryForAI, RequirementSummaryForAI
from app.database.enums import PlatformRole
from app.models.buyer_requirement import BuyerRequirement
from app.models.user import User
from app.schemas.match import MatchBreakdownResponse, MatchResponse, MatchRunResponse
from app.services.matching_service import calculate_and_store_matches, get_authorized_match
from app.services.material_service import get_material


def get_authorised_material_passport(
    passport_id: UUID,
    actor_context: ActorContext,
    db: Session,
) -> PassportSummaryForAI:
    """Return minimized material passport data strictly for an authorised actor."""
    is_admin = actor_context.platform_role == PlatformRole.ADMIN
    if not is_admin and not actor_context.supplier_business_ids:
        raise AIAuthorizationError("Actor is not authorised to access material passport")

    passport = get_material(db, actor_context.user_id, passport_id)
    if not is_admin and passport.supplier_business_id not in actor_context.supplier_business_ids:
        raise AIAuthorizationError("Actor does not own the requested material passport")

    return PassportSummaryForAI(
        passport_id=passport.id,
        category_code=passport.category.code,
        material_name=passport.material_name,
        source_process=passport.source_process,
        available_quantity=passport.available_quantity,
        quantity_unit=passport.quantity_unit,
        availability_frequency=passport.availability_frequency,
        district=passport.district,
        listing_status=passport.listing_status,
        verification_status=passport.verification_status,
        attributes=[
            {
                "name": attr.attribute_name,
                "numeric_value": float(attr.numeric_value)
                if attr.numeric_value is not None
                else None,
                "text_value": attr.text_value,
                "unit": attr.unit,
                "source_type": attr.source_type,
                "verification_status": attr.verification_status,
            }
            for attr in passport.attributes
        ],
    )


def get_authorised_requirement(
    requirement_id: UUID,
    actor_context: ActorContext,
    db: Session,
) -> RequirementSummaryForAI:
    """Return minimized buyer requirement data strictly scoped to actor_context."""
    requirement = db.scalar(
        select(BuyerRequirement)
        .where(BuyerRequirement.id == requirement_id)
        .options(selectinload(BuyerRequirement.category))
    )
    if requirement is None:
        raise AIAuthorizationError("Buyer requirement not found or access denied")

    is_admin = actor_context.platform_role == PlatformRole.ADMIN
    if not is_admin and requirement.buyer_business_id not in actor_context.buyer_business_ids:
        raise AIAuthorizationError("Actor is not authorised to access buyer requirement")

    return RequirementSummaryForAI(
        requirement_id=requirement.id,
        category_code=requirement.category.code,
        intended_application=requirement.intended_application,
        required_quantity=requirement.required_quantity,
        quantity_unit=requirement.quantity_unit,
        availability_frequency=requirement.availability_frequency,
        preferred_district=requirement.preferred_district,
        status=requirement.status,
    )


def calculate_material_matches(
    requirement_id: UUID,
    actor_context: ActorContext,
    db: Session,
    user: User,
) -> MatchRunResponse:
    """Delegate match scoring exclusively to the deterministic backend matching engine."""
    if actor_context.user_id != user.id or not actor_context.buyer_business_ids:
        raise AIAuthorizationError("Actor is not authorised to calculate buyer matches")

    _, requirement, matches = calculate_and_store_matches(db, requirement_id, user)
    return MatchRunResponse(
        requirement_id=requirement.id,
        matches=[
            MatchResponse(
                match_id=match.id,
                eligibility=match.eligibility_status,  # type: ignore[arg-type]
                score=match.score,
                breakdown=MatchBreakdownResponse(**match.breakdown),
                missing_information=match.missing_information,
                explanation=match.explanation,
            )
            for match in matches
        ],
    )


def build_sanitized_match_payload(match: Any) -> dict[str, Any]:
    """Serialize a pre-authorised Match into a minimized, PII-free AI payload."""
    sanitized_breakdown = {
        str(key): float(value) if isinstance(value, (int, float, Decimal)) else value
        for key, value in match.breakdown.items()
    }
    return {
        "match_id": str(match.id),
        "eligibility": match.eligibility_status,
        "score": float(match.score),
        "breakdown": sanitized_breakdown,
        "missing_information": list(match.missing_information),
        "material_name": match.passport.material_name,
        "intended_application": match.requirement.intended_application,
    }


def get_authorised_match_payload(
    match_id: UUID,
    actor_context: ActorContext,
    db: Session,
    user: User,
) -> dict[str, Any]:
    """Read an existing deterministic match for an authorised actor without PII."""
    if actor_context.user_id != user.id:
        raise AIAuthorizationError("Actor context mismatch")

    match = get_authorized_match(db, match_id, user)
    return build_sanitized_match_payload(match)
