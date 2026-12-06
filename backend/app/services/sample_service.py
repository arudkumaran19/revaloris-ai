"""Sample lifecycle operations and participant authorization."""

from datetime import UTC, datetime
from typing import NoReturn
from uuid import UUID, uuid4

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.database.enums import EnquiryStatus, MembershipRole, MembershipStatus, SampleStatus
from app.models.business_member import BusinessMember
from app.models.enquiry import Enquiry
from app.models.sample import Sample
from app.models.user import User
from app.schemas.sample import SampleCreateRequest


def _raise_not_found() -> NoReturn:
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Resource not found",
    )


def _raise_invalid_transition(message: str) -> NoReturn:
    raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={
            "code": "INVALID_STATE_TRANSITION",
            "message": message,
        },
    )


def request_sample(
    db: Session,
    current_user: User,
    enquiry_id: UUID,
    request: SampleCreateRequest,
) -> Sample:
    """Create a sample and move an eligible enquiry to SAMPLE_REQUESTED."""

    enquiry = db.scalar(select(Enquiry).where(Enquiry.id == enquiry_id).with_for_update())
    if enquiry is None:
        _raise_not_found()

    buyer_membership_id = db.scalar(
        select(BusinessMember.id).where(
            BusinessMember.business_id == enquiry.buyer_business_id,
            BusinessMember.user_id == current_user.id,
            BusinessMember.role == MembershipRole.BUYER.value,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
        )
    )
    if buyer_membership_id is None:
        _raise_not_found()

    if enquiry.status not in {
        EnquiryStatus.RECEIVED.value,
        EnquiryStatus.UNDER_DISCUSSION.value,
    }:
        _raise_invalid_transition(
            "A sample can only be requested for a RECEIVED or UNDER_DISCUSSION enquiry."
        )

    sample_reference = request.sample_reference or f"SMP-{uuid4().hex.upper()}"
    if db.scalar(select(Sample.id).where(Sample.sample_reference == sample_reference)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Sample reference already exists",
        )

    sample = Sample(
        enquiry_id=enquiry.id,
        sample_reference=sample_reference,
        status=SampleStatus.REQUESTED.value,
    )
    enquiry.status = EnquiryStatus.SAMPLE_REQUESTED.value

    try:
        db.add(sample)
        db.commit()
        db.refresh(sample)
    except IntegrityError as exc:
        db.rollback()
        constraint_name = getattr(
            getattr(exc.orig, "diag", None),
            "constraint_name",
            None,
        )
        if constraint_name == "uq_samples_sample_reference":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Sample reference already exists",
            ) from exc
        raise
    except SQLAlchemyError:
        db.rollback()
        raise

    return sample


def update_sample_status(
    db: Session,
    current_user: User,
    sample_id: UUID,
    new_status: SampleStatus,
) -> Sample:
    """Apply a documented supplier dispatch or buyer receipt transition."""

    sample = db.scalar(select(Sample).where(Sample.id == sample_id).with_for_update())
    if sample is None:
        _raise_not_found()

    enquiry = db.scalar(select(Enquiry).where(Enquiry.id == sample.enquiry_id).with_for_update())
    if enquiry is None:
        _raise_not_found()

    participating_membership_id = db.scalar(
        select(BusinessMember.id).where(
            BusinessMember.business_id.in_(
                (enquiry.buyer_business_id, enquiry.supplier_business_id)
            ),
            BusinessMember.user_id == current_user.id,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
        )
    )
    if participating_membership_id is None:
        _raise_not_found()

    if new_status == SampleStatus.DISPATCHED:
        expected_business_id = enquiry.supplier_business_id
        expected_role = MembershipRole.SUPPLIER.value
        expected_status = SampleStatus.REQUESTED.value
    elif new_status == SampleStatus.RECEIVED:
        expected_business_id = enquiry.buyer_business_id
        expected_role = MembershipRole.BUYER.value
        expected_status = SampleStatus.DISPATCHED.value
    else:
        _raise_invalid_transition(
            "Only supplier dispatch and buyer receipt transitions are currently supported."
        )

    action_membership_id = db.scalar(
        select(BusinessMember.id).where(
            BusinessMember.business_id == expected_business_id,
            BusinessMember.user_id == current_user.id,
            BusinessMember.role == expected_role,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
        )
    )
    if action_membership_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="The active business membership is not authorized for this sample action.",
        )

    if sample.status != expected_status or enquiry.status != EnquiryStatus.SAMPLE_REQUESTED.value:
        _raise_invalid_transition("The sample is not in a state that allows this transition.")

    transition_time = datetime.now(UTC)
    sample.status = new_status.value
    if new_status == SampleStatus.DISPATCHED:
        sample.dispatched_at = transition_time
    else:
        sample.received_at = transition_time
        enquiry.status = EnquiryStatus.SAMPLE_RECEIVED.value

    try:
        db.commit()
        db.refresh(sample)
    except SQLAlchemyError:
        db.rollback()
        raise

    return sample
