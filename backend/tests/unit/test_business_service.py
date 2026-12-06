"""Tests for business registration service."""

from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.database.enums import (
    BusinessType,
    BusinessVerificationStatus,
    MembershipRole,
    MembershipStatus,
)
from app.models.business import Business
from app.models.business_member import BusinessMember
from app.schemas.business import BusinessCreateRequest
from app.services.business_service import register_business


def make_business_request() -> BusinessCreateRequest:
    return BusinessCreateRequest(
        legal_name="Green Circular Solutions",
        registration_number="REG-2026-001",
        industry_category="Agriculture",
        business_type=BusinessType.HYBRID,
        business_roles=[
            MembershipRole.SUPPLIER,
            MembershipRole.BUYER,
        ],
        membership_role=MembershipRole.SUPPLIER,
        address="Colombo, Sri Lanka",
        district="Colombo",
        contact_email="contact@example.com",
        contact_number="+94112345678",
        representative_name="Test Representative",
    )


def test_register_business_creates_business_and_membership() -> None:
    db = MagicMock()
    user = SimpleNamespace(id=uuid4())
    business_id = uuid4()

    def assign_business_id() -> None:
        business = db.add.call_args_list[0].args[0]
        business.id = business_id

    db.flush.side_effect = assign_business_id

    result = register_business(db, user, make_business_request())

    added_objects = [call.args[0] for call in db.add.call_args_list]

    business = next(obj for obj in added_objects if isinstance(obj, Business))
    membership = next(obj for obj in added_objects if isinstance(obj, BusinessMember))

    assert result is business
    assert business.id == business_id
    assert business.legal_name == "Green Circular Solutions"
    assert business.verification_status == (BusinessVerificationStatus.PENDING_VERIFICATION.value)

    assert membership.business_id == business_id
    assert membership.user_id == user.id
    assert membership.role == MembershipRole.SUPPLIER.value
    assert membership.status == MembershipStatus.ACTIVE.value

    db.flush.assert_called_once()
    db.commit.assert_called_once()
    db.refresh.assert_called_once_with(business)
    db.rollback.assert_not_called()


def test_register_business_rolls_back_when_commit_fails() -> None:
    db = MagicMock()
    user = SimpleNamespace(id=uuid4())

    def assign_business_id() -> None:
        business = db.add.call_args_list[0].args[0]
        business.id = uuid4()

    db.flush.side_effect = assign_business_id
    db.commit.side_effect = RuntimeError("Database commit failed")

    with pytest.raises(RuntimeError, match="Database commit failed"):
        register_business(db, user, make_business_request())

    db.rollback.assert_called_once()


def test_business_request_rejects_unselected_membership_role() -> None:
    with pytest.raises(ValidationError):
        BusinessCreateRequest(
            legal_name="Green Circular Solutions",
            business_type=BusinessType.HYBRID,
            business_roles=[MembershipRole.SUPPLIER],
            membership_role=MembershipRole.LABORATORY,
            address="Colombo, Sri Lanka",
            district="Colombo",
            contact_email="contact@example.com",
            contact_number="+94112345678",
            representative_name="Test Representative",
        )
