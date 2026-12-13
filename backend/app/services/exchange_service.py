"""Transactional exchange agreement and completion workflows."""

from decimal import Decimal
from typing import NoReturn
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, selectinload

from app.database.enums import (
    AvailabilityFrequency,
    EnquiryStatus,
    ExchangeStatus,
    ImpactVerificationStatus,
    ListingStatus,
    MembershipRole,
    MembershipStatus,
)
from app.models.audit_log import AuditLog
from app.models.business_member import BusinessMember
from app.models.enquiry import Enquiry
from app.models.exchange import Exchange
from app.models.impact_record import ImpactRecord
from app.models.match import Match
from app.models.material_evidence import MaterialEvidence
from app.models.user import User
from app.schemas.exchange import ExchangeAgreementRequest, ExchangeCompletionRequest
from app.services.audit_service import write_audit_event


def _get_locked_enquiry(db: Session, enquiry_id: UUID) -> Enquiry:
    enquiry = db.scalar(
        select(Enquiry)
        .where(Enquiry.id == enquiry_id)
        .options(selectinload(Enquiry.match).selectinload(Match.passport))
        .with_for_update()
    )
    if enquiry is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Enquiry not found",
        )
    return enquiry


def _require_participating_membership(
    db: Session,
    current_user: User,
    enquiry: Enquiry,
) -> UUID | None:
    memberships = db.scalars(
        select(BusinessMember).where(
            BusinessMember.business_id.in_(
                (enquiry.buyer_business_id, enquiry.supplier_business_id)
            ),
            BusinessMember.user_id == current_user.id,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
            BusinessMember.role.in_((MembershipRole.BUYER.value, MembershipRole.SUPPLIER.value)),
        )
    ).all()
    participating_business_ids = {
        membership.business_id
        for membership in memberships
        if (
            membership.business_id == enquiry.buyer_business_id
            and membership.role == MembershipRole.BUYER.value
        )
        or (
            membership.business_id == enquiry.supplier_business_id
            and membership.role == MembershipRole.SUPPLIER.value
        )
    }
    if not participating_business_ids:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Enquiry not found",
        )
    return next(iter(participating_business_ids)) if len(participating_business_ids) == 1 else None


def _raise_invalid_transition(message: str) -> NoReturn:
    raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={"code": "INVALID_STATE_TRANSITION", "message": message},
    )


def _constraint_name(error: IntegrityError) -> str | None:
    diagnostic = getattr(error.orig, "diag", None)
    return getattr(diagnostic, "constraint_name", None)


def create_exchange_agreement(
    db: Session,
    current_user: User,
    enquiry_id: UUID,
    request: ExchangeAgreementRequest,
) -> Exchange:
    """Record an agreement and move the enquiry atomically."""

    enquiry = _get_locked_enquiry(db, enquiry_id)
    organisation_id = _require_participating_membership(db, current_user, enquiry)
    if enquiry.status not in (
        EnquiryStatus.ACCEPTED.value,
        EnquiryStatus.TECHNICAL_REVIEW.value,
    ):
        _raise_invalid_transition("An agreement requires an ACCEPTED or TECHNICAL_REVIEW enquiry.")
    if db.scalar(select(Exchange.id).where(Exchange.enquiry_id == enquiry.id)) is not None:
        _raise_invalid_transition("An exchange agreement already exists for this enquiry.")

    exchange = Exchange(
        enquiry_id=enquiry.id,
        confirmed_quantity=request.confirmed_quantity,
        quantity_unit=request.quantity_unit.value,
        agreed_price=request.agreed_price,
        currency=request.currency,
        status=ExchangeStatus.AGREED.value,
    )
    enquiry.status = EnquiryStatus.AGREEMENT_REACHED.value
    db.add(exchange)
    try:
        db.flush()
        write_audit_event(
            db,
            actor_id=current_user.id,
            organisation_id=organisation_id,
            action="EXCHANGE_AGREEMENT_RECORDED",
            resource_type="EXCHANGE",
            resource_id=exchange.id,
            metadata={
                "enquiry_id": str(enquiry.id),
                "confirmed_quantity": str(request.confirmed_quantity),
                "quantity_unit": request.quantity_unit.value,
                "currency": request.currency,
            },
        )
        db.commit()
        db.refresh(exchange)
    except IntegrityError as exc:
        db.rollback()
        if _constraint_name(exc) == "uq_exchanges_enquiry_id":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={
                    "code": "EXCHANGE_ALREADY_EXISTS",
                    "message": "An exchange agreement already exists for this enquiry.",
                },
            ) from exc
        raise
    except SQLAlchemyError:
        db.rollback()
        raise
    return exchange


def _validate_completion_evidence(
    db: Session,
    enquiry: Enquiry,
    evidence_path: str | None,
) -> None:
    if evidence_path is None:
        return
    if enquiry.match is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "INVALID_EVIDENCE", "message": "Enquiry material is unavailable."},
        )
    evidence_id = db.scalar(
        select(MaterialEvidence.id).where(
            MaterialEvidence.passport_id == enquiry.match.passport_id,
            MaterialEvidence.file_path == evidence_path,
        )
    )
    if evidence_id is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "code": "INVALID_EVIDENCE",
                "message": "Evidence must reference a registered file for the enquiry material.",
            },
        )


def _completion_matches_existing(
    exchange: Exchange,
    impact_record: ImpactRecord,
    request: ExchangeCompletionRequest,
) -> bool:
    return (
        exchange.status == ExchangeStatus.COMPLETED.value
        and exchange.completion_date == request.completion_date
        and exchange.completion_evidence_path == request.completion_evidence_path
        and exchange.confirmed_quantity == request.confirmed_quantity
        and exchange.quantity_unit == request.quantity_unit.value
        and impact_record.material_quantity == request.confirmed_quantity
        and impact_record.quantity_unit == request.quantity_unit.value
        and impact_record.baseline_disposal_route == request.baseline_disposal_route
        and impact_record.evidence_reference == request.completion_evidence_path
    )


def complete_exchange(
    db: Session,
    current_user: User,
    enquiry_id: UUID,
    request: ExchangeCompletionRequest,
) -> tuple[Exchange, ImpactRecord]:
    """Complete an agreed exchange once and persist its unverified quantity record."""

    enquiry = _get_locked_enquiry(db, enquiry_id)
    organisation_id = _require_participating_membership(db, current_user, enquiry)
    exchange = db.scalar(
        select(Exchange).where(Exchange.enquiry_id == enquiry.id).with_for_update()
    )
    if exchange is None:
        _raise_invalid_transition("An exchange agreement is required before completion.")

    impact_record = db.scalar(
        select(ImpactRecord).where(ImpactRecord.exchange_id == exchange.id).with_for_update()
    )
    if exchange.status == ExchangeStatus.COMPLETED.value:
        if impact_record is None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={
                    "code": "EXCHANGE_IMPACT_INCONSISTENT",
                    "message": "Completed exchange is missing its impact record.",
                },
            )
        if _completion_matches_existing(exchange, impact_record, request):
            return exchange, impact_record
        _raise_invalid_transition("A conflicting completion has already been recorded.")

    if (
        exchange.status != ExchangeStatus.AGREED.value
        or enquiry.status != EnquiryStatus.AGREEMENT_REACHED.value
    ):
        _raise_invalid_transition("Only an agreed exchange can be completed.")
    if (
        exchange.confirmed_quantity != request.confirmed_quantity
        or exchange.quantity_unit != request.quantity_unit.value
    ):
        _raise_invalid_transition("Completion quantity and unit must match the agreed exchange.")
    _validate_completion_evidence(db, enquiry, request.completion_evidence_path)

    agreed_org_id = db.scalar(
        select(AuditLog.organisation_id)
        .where(
            AuditLog.resource_type == "EXCHANGE",
            AuditLog.resource_id == exchange.id,
            AuditLog.action == "EXCHANGE_AGREEMENT_RECORDED",
        )
        .limit(1)
    )
    if (
        agreed_org_id is not None
        and organisation_id is not None
        and agreed_org_id == organisation_id
        and enquiry.buyer_business_id != enquiry.supplier_business_id
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "COUNTERPARTY_CONFIRMATION_REQUIRED",
                "message": (
                    "Exchange completion must be confirmed by the counterparty organisation."
                ),
            },
        )

    impact_record = ImpactRecord(
        exchange_id=exchange.id,
        material_quantity=exchange.confirmed_quantity,
        quantity_unit=exchange.quantity_unit,
        baseline_disposal_route=request.baseline_disposal_route,
        evidence_reference=request.completion_evidence_path,
        verification_status=ImpactVerificationStatus.EXCHANGE_RECORDED.value,
    )
    exchange.status = ExchangeStatus.COMPLETED.value
    exchange.completion_date = request.completion_date
    exchange.completion_evidence_path = request.completion_evidence_path
    enquiry.status = EnquiryStatus.COMPLETED.value

    passport = enquiry.match.passport if enquiry.match is not None else None
    if (
        passport is not None
        and getattr(passport, "availability_frequency", None) == AvailabilityFrequency.ONE_OFF.value
    ):
        unit_factors: dict[tuple[str, str], Decimal] = {
            ("KG", "KG"): Decimal("1"),
            ("TONNE", "TONNE"): Decimal("1"),
            ("KG", "TONNE"): Decimal("0.001"),
            ("TONNE", "KG"): Decimal("1000"),
            ("LITER", "LITER"): Decimal("1"),
            ("CUBIC_METER", "CUBIC_METER"): Decimal("1"),
            ("LITER", "CUBIC_METER"): Decimal("0.001"),
            ("CUBIC_METER", "LITER"): Decimal("1000"),
            ("UNIT", "UNIT"): Decimal("1"),
        }
        factor = unit_factors.get((exchange.quantity_unit, passport.quantity_unit))
        if factor is not None:
            deducted = Decimal(exchange.confirmed_quantity) * factor
            remaining = max(Decimal("0"), Decimal(passport.available_quantity) - deducted)
            passport.available_quantity = remaining
            if remaining == Decimal("0"):
                passport.listing_status = ListingStatus.PAUSED.value
    db.add(impact_record)
    try:
        db.flush()
        write_audit_event(
            db,
            actor_id=current_user.id,
            organisation_id=organisation_id,
            action="EXCHANGE_COMPLETED",
            resource_type="EXCHANGE",
            resource_id=exchange.id,
            metadata={
                "enquiry_id": str(enquiry.id),
                "impact_record_id": str(impact_record.id),
                "confirmed_quantity": str(exchange.confirmed_quantity),
                "quantity_unit": exchange.quantity_unit,
                "verification_status": impact_record.verification_status,
                "evidence_attached": request.completion_evidence_path is not None,
                "baseline_recorded": request.baseline_disposal_route is not None,
            },
        )
        db.commit()
        db.refresh(exchange)
        db.refresh(impact_record)
    except IntegrityError as exc:
        db.rollback()
        if _constraint_name(exc) == "uq_impact_records_exchange_id":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={
                    "code": "EXCHANGE_ALREADY_COMPLETED",
                    "message": "The exchange completion has already been recorded.",
                },
            ) from exc
        raise
    except SQLAlchemyError:
        db.rollback()
        raise
    return exchange, impact_record
