"""Role-scoped analytics and evidence-separated circular impact queries."""

from __future__ import annotations

from collections.abc import Sequence
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.database.enums import (
    EnquiryStatus,
    ExchangeStatus,
    ImpactVerificationStatus,
    ListingStatus,
    MatchEligibilityStatus,
    MembershipStatus,
    PlatformRole,
    RequirementStatus,
)
from app.models.business_member import BusinessMember
from app.models.buyer_requirement import BuyerRequirement
from app.models.enquiry import Enquiry
from app.models.exchange import Exchange
from app.models.impact_record import ImpactRecord
from app.models.match import Match
from app.models.material_passport import MaterialPassport
from app.models.user import User
from app.schemas.analytics import DashboardAnalyticsResponse, ImpactAnalyticsResponse

OPEN_ENQUIRY_STATUSES = (
    EnquiryStatus.SUBMITTED.value,
    EnquiryStatus.RECEIVED.value,
    EnquiryStatus.UNDER_DISCUSSION.value,
    EnquiryStatus.SAMPLE_REQUESTED.value,
    EnquiryStatus.SAMPLE_RECEIVED.value,
    EnquiryStatus.TECHNICAL_REVIEW.value,
    EnquiryStatus.ACCEPTED.value,
    EnquiryStatus.AGREEMENT_REACHED.value,
)
EXCLUDED_LISTING_STATUSES = (ListingStatus.ARCHIVED.value, ListingStatus.SUSPENDED.value)


def _caller_active_business_ids(db: Session, user: User) -> set[UUID]:
    rows = db.scalars(
        select(BusinessMember.business_id).where(
            BusinessMember.user_id == user.id,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
        )
    ).all()
    return set(rows)


def _is_admin(user: User) -> bool:
    return user.platform_role == PlatformRole.ADMIN.value


def get_dashboard_analytics(db: Session, current_user: User) -> DashboardAnalyticsResponse:
    """Return role- and organisation-scoped operational metrics (never exposing other orgs)."""
    is_admin = _is_admin(current_user)
    biz_ids = set() if is_admin else _caller_active_business_ids(db, current_user)
    if not is_admin and not biz_ids:
        return DashboardAnalyticsResponse(
            listings_count=0,
            active_requirements=0,
            potential_matches=0,
            open_enquiries=0,
            completed_exchanges=0,
            estimated_savings=Decimal("0"),
        )

    listing_stmt = select(func.count(MaterialPassport.id)).where(
        MaterialPassport.listing_status.not_in(EXCLUDED_LISTING_STATUSES)
    )
    if not is_admin:
        listing_stmt = listing_stmt.where(MaterialPassport.supplier_business_id.in_(biz_ids))
    listings_count = int(db.scalar(listing_stmt) or 0)

    req_stmt = select(func.count(BuyerRequirement.id)).where(
        BuyerRequirement.status == RequirementStatus.ACTIVE.value
    )
    if not is_admin:
        req_stmt = req_stmt.where(BuyerRequirement.buyer_business_id.in_(biz_ids))
    active_requirements = int(db.scalar(req_stmt) or 0)

    match_stmt = (
        select(func.count(Match.id))
        .join(MaterialPassport, MaterialPassport.id == Match.passport_id)
        .join(BuyerRequirement, BuyerRequirement.id == Match.requirement_id)
        .where(Match.eligibility_status != MatchEligibilityStatus.INELIGIBLE.value)
    )
    if not is_admin:
        match_stmt = match_stmt.where(
            or_(
                MaterialPassport.supplier_business_id.in_(biz_ids),
                BuyerRequirement.buyer_business_id.in_(biz_ids),
            )
        )
    potential_matches = int(db.scalar(match_stmt) or 0)

    enq_stmt = select(func.count(Enquiry.id)).where(Enquiry.status.in_(OPEN_ENQUIRY_STATUSES))
    if not is_admin:
        enq_stmt = enq_stmt.where(
            or_(
                Enquiry.supplier_business_id.in_(biz_ids),
                Enquiry.buyer_business_id.in_(biz_ids),
            )
        )
    open_enquiries = int(db.scalar(enq_stmt) or 0)

    completed_stmt = (
        select(
            Exchange.confirmed_quantity,
            Exchange.quantity_unit,
            Exchange.agreed_price,
            Exchange.currency,
            BuyerRequirement.conventional_unit_cost,
            BuyerRequirement.quantity_unit,
            BuyerRequirement.currency,
        )
        .join(Enquiry, Enquiry.id == Exchange.enquiry_id)
        .join(Match, Match.id == Enquiry.match_id)
        .join(BuyerRequirement, BuyerRequirement.id == Match.requirement_id)
        .where(Exchange.status == ExchangeStatus.COMPLETED.value)
    )
    if not is_admin:
        completed_stmt = completed_stmt.where(
            or_(
                Enquiry.supplier_business_id.in_(biz_ids),
                Enquiry.buyer_business_id.in_(biz_ids),
            )
        )
    completed_rows = db.execute(completed_stmt).all()
    completed_exchanges = len(completed_rows)

    unit_factors: dict[tuple[str, str], Decimal] = {
        ("KG", "TONNE"): Decimal("0.001"),
        ("TONNE", "KG"): Decimal("1000"),
        ("LITER", "CUBIC_METER"): Decimal("0.001"),
        ("CUBIC_METER", "LITER"): Decimal("1000"),
    }

    estimated_savings = Decimal("0")
    for (
        confirmed_qty,
        exchange_unit,
        agreed_price,
        exchange_currency,
        conventional_cost,
        req_unit,
        req_currency,
    ) in completed_rows:
        if agreed_price is None or conventional_cost is None:
            continue
        if (exchange_currency or "").upper() != (req_currency or "").upper():
            continue
        if exchange_unit == req_unit:
            normalized_conventional = Decimal(conventional_cost)
        elif (req_unit, exchange_unit) in unit_factors:
            # Convert conventional cost per req_unit into cost per exchange_unit
            # e.g. req_unit=TONNE -> exchange_unit=KG: 1 KG = 0.001 TONNE => divide by 1000
            normalized_conventional = (
                Decimal(conventional_cost) / unit_factors[(req_unit, exchange_unit)]
            )
        else:
            continue

        unit_diff = normalized_conventional - Decimal(agreed_price)
        if unit_diff > 0:
            estimated_savings += unit_diff * Decimal(confirmed_qty)

    return DashboardAnalyticsResponse(
        listings_count=listings_count,
        active_requirements=active_requirements,
        potential_matches=potential_matches,
        open_enquiries=open_enquiries,
        completed_exchanges=completed_exchanges,
        estimated_savings=estimated_savings,
    )


def _sum_normalized_mass_kg(rows: Sequence[tuple[Decimal, str]]) -> Decimal:
    """Sum mass quantities normalized to KG without mixing incompatible unit families."""
    mass_to_kg: dict[str, Decimal] = {
        "KG": Decimal("1"),
        "TONNE": Decimal("1000"),
    }
    mass_total = Decimal("0")
    has_mass = False
    non_mass_units: set[str] = set()
    non_mass_total = Decimal("0")

    for qty, unit in rows:
        if qty is None:
            continue
        unit_key = (unit or "").upper()
        if unit_key in mass_to_kg:
            has_mass = True
            mass_total += Decimal(qty) * mass_to_kg[unit_key]
        else:
            non_mass_units.add(unit_key)
            non_mass_total += Decimal(qty)

    if has_mass:
        return mass_total
    if len(non_mass_units) == 1:
        return non_mass_total
    return Decimal("0")


def get_impact_analytics(db: Session, current_user: User) -> ImpactAnalyticsResponse:
    """Return quantities strictly separated across registered, matched, completed, and supported."""
    is_admin = _is_admin(current_user)
    biz_ids = set() if is_admin else _caller_active_business_ids(db, current_user)
    if not is_admin and not biz_ids:
        return ImpactAnalyticsResponse(
            registered_quantity=Decimal("0"),
            matched_quantity=Decimal("0"),
            completed_exchange_quantity=Decimal("0"),
            supported_diversion_quantity=Decimal("0"),
        )

    reg_stmt = select(MaterialPassport.available_quantity, MaterialPassport.quantity_unit).where(
        MaterialPassport.listing_status.not_in(EXCLUDED_LISTING_STATUSES)
    )
    if not is_admin:
        reg_stmt = reg_stmt.where(MaterialPassport.supplier_business_id.in_(biz_ids))
    reg_rows = [(row[0], row[1]) for row in db.execute(reg_stmt).all()]
    registered_quantity = _sum_normalized_mass_kg(reg_rows)

    matched_passport_ids_stmt = (
        select(Match.passport_id)
        .join(MaterialPassport, MaterialPassport.id == Match.passport_id)
        .join(BuyerRequirement, BuyerRequirement.id == Match.requirement_id)
        .where(
            MaterialPassport.listing_status == ListingStatus.PUBLISHED.value,
            Match.eligibility_status != MatchEligibilityStatus.INELIGIBLE.value,
        )
        .distinct()
    )
    if not is_admin:
        matched_passport_ids_stmt = matched_passport_ids_stmt.where(
            or_(
                MaterialPassport.supplier_business_id.in_(biz_ids),
                BuyerRequirement.buyer_business_id.in_(biz_ids),
            )
        )
    matched_ids = list(db.scalars(matched_passport_ids_stmt).all())
    matched_quantity = Decimal("0")
    if matched_ids:
        matched_rows = [
            (row[0], row[1])
            for row in db.execute(
                select(MaterialPassport.available_quantity, MaterialPassport.quantity_unit).where(
                    MaterialPassport.id.in_(matched_ids)
                )
            ).all()
        ]
        matched_quantity = _sum_normalized_mass_kg(matched_rows)

    completed_stmt = (
        select(Exchange.confirmed_quantity, Exchange.quantity_unit)
        .join(Enquiry, Enquiry.id == Exchange.enquiry_id)
        .where(Exchange.status == ExchangeStatus.COMPLETED.value)
    )
    if not is_admin:
        completed_stmt = completed_stmt.where(
            or_(
                Enquiry.supplier_business_id.in_(biz_ids),
                Enquiry.buyer_business_id.in_(biz_ids),
            )
        )
    completed_rows = [(row[0], row[1]) for row in db.execute(completed_stmt).all()]
    completed_exchange_quantity = _sum_normalized_mass_kg(completed_rows)

    supported_stmt = (
        select(ImpactRecord.material_quantity, ImpactRecord.quantity_unit)
        .join(Exchange, Exchange.id == ImpactRecord.exchange_id)
        .join(Enquiry, Enquiry.id == Exchange.enquiry_id)
        .where(
            Exchange.status == ExchangeStatus.COMPLETED.value,
            ImpactRecord.verification_status == ImpactVerificationStatus.BASELINE_SUPPORTED.value,
        )
    )
    if not is_admin:
        supported_stmt = supported_stmt.where(
            or_(
                Enquiry.supplier_business_id.in_(biz_ids),
                Enquiry.buyer_business_id.in_(biz_ids),
            )
        )
    supported_rows = [(row[0], row[1]) for row in db.execute(supported_stmt).all()]
    supported_diversion_quantity = _sum_normalized_mass_kg(supported_rows)

    return ImpactAnalyticsResponse(
        registered_quantity=registered_quantity,
        matched_quantity=matched_quantity,
        completed_exchange_quantity=completed_exchange_quantity,
        supported_diversion_quantity=supported_diversion_quantity,
    )
