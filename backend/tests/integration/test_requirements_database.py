
"""PostgreSQL integration tests for Buyer Requirement operations."""

from decimal import Decimal
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import delete

from app.database.enums import (
    AvailabilityFrequency,
    BusinessType,
    BusinessVerificationStatus,
    MembershipRole,
    MembershipStatus,
    QuantityUnit,
    RequirementStatus,
)
from app.database.session import SessionLocal
from app.models.business import Business
from app.models.business_member import BusinessMember
from app.models.buyer_requirement import BuyerRequirement
from app.models.material_category import MaterialCategory
from app.models.user import User
from app.schemas.requirement import RequirementCreateRequest
from app.services.requirement_service import (
    create_requirement,
    list_requirements,
)


@pytest.fixture
def requirement_test_data():
    """Create isolated PostgreSQL records and clean them up after each test."""

    db = SessionLocal()
    unique_id = uuid4()

    owner = User(
        auth_uid=f"requirement-owner-{unique_id}",
        email=f"requirement-owner-{unique_id}@example.com",
        full_name="Requirement Owner",
    )

    outsider = User(
        auth_uid=f"requirement-outsider-{unique_id}",
        email=f"requirement-outsider-{unique_id}@example.com",
        full_name="Requirement Outsider",
    )

    business = Business(
        legal_name=f"Buyer Test Business {unique_id}",
        registration_number=f"REQ-{unique_id}",
        industry_category="Agriculture",
        business_type=BusinessType.HYBRID.value,
        business_roles=[MembershipRole.BUYER.value],
        address="Colombo, Sri Lanka",
        district="Colombo",
        contact_email=f"buyer-{unique_id}@example.com",
        contact_number="+94112345678",
        representative_name="Test Buyer",
        verification_status=(
            BusinessVerificationStatus.PENDING_VERIFICATION.value
        ),
    )

    category = MaterialCategory(
        code=f"REQ_TEST_{unique_id.hex}",
        label="Requirement Test Category",
        description="Category used for requirement integration tests",
        is_active=True,
    )

    db.add_all([owner, outsider, business, category])
    db.flush()

    membership = BusinessMember(
        business_id=business.id,
        user_id=owner.id,
        role=MembershipRole.BUYER.value,
        status=MembershipStatus.ACTIVE.value,
    )

    db.add(membership)
    db.commit()

    data = {
        "db": db,
        "owner": owner,
        "outsider": outsider,
        "business": business,
        "category": category,
    }

    try:
        yield data
    finally:
        db.rollback()

        db.execute(
            delete(BuyerRequirement).where(
                BuyerRequirement.buyer_business_id == business.id
            )
        )

        db.execute(
            delete(BusinessMember).where(
                BusinessMember.business_id == business.id
            )
        )

        db.delete(business)
        db.delete(category)
        db.delete(owner)
        db.delete(outsider)
        db.commit()
        db.close()


def make_requirement_request(data, requirement_status=RequirementStatus.DRAFT):
    """Build a valid buyer requirement request."""

    return RequirementCreateRequest(
        category_code=data["category"].code,
        intended_application="Organic fertilizer production",
        required_quantity=Decimal("500"),
        quantity_unit=QuantityUnit.KG,
        availability_frequency=AvailabilityFrequency.ONE_OFF,
        specifications={"moisture": "low"},
        conventional_unit_cost=Decimal("50.00"),
        budget_per_unit=Decimal("40.00"),
        currency="LKR",
        preferred_location="Colombo",
        preferred_district="Colombo",
        status=requirement_status,
    )


def test_pending_buyer_can_create_draft_requirement(requirement_test_data):
    """A pending-verification buyer can save a draft requirement."""

    data = requirement_test_data
    db = data["db"]

    requirement = create_requirement(
        db,
        data["owner"],
        make_requirement_request(data),
    )

    assert requirement.status == RequirementStatus.DRAFT.value
    assert requirement.buyer_business_id == data["business"].id
    assert requirement.category_id == data["category"].id


def test_active_buyer_can_create_active_requirement(requirement_test_data):
    """An active buyer business can publish a requirement immediately."""

    data = requirement_test_data
    db = data["db"]

    data["business"].verification_status = (
        BusinessVerificationStatus.ACTIVE.value
    )
    db.commit()

    requirement = create_requirement(
        db,
        data["owner"],
        make_requirement_request(data, RequirementStatus.ACTIVE),
    )

    assert requirement.status == RequirementStatus.ACTIVE.value
    assert requirement.buyer_business_id == data["business"].id


def test_pending_buyer_cannot_create_active_requirement(requirement_test_data):
    """A pending-verification buyer cannot publish an active requirement."""

    data = requirement_test_data
    db = data["db"]

    with pytest.raises(HTTPException) as exc_info:
        create_requirement(
            db,
            data["owner"],
            make_requirement_request(data, RequirementStatus.ACTIVE),
        )

    assert exc_info.value.status_code == 403
    assert exc_info.value.detail["code"] == "BUSINESS_NOT_VERIFIED"


def test_user_without_buyer_membership_cannot_create_requirement(
    requirement_test_data,
):
    """A user without an eligible buyer membership is rejected."""

    data = requirement_test_data

    with pytest.raises(HTTPException) as exc_info:
        create_requirement(
            data["db"],
            data["outsider"],
            make_requirement_request(data),
        )

    assert exc_info.value.status_code == 403


def test_multiple_buyer_businesses_require_selection(requirement_test_data):
    """A user with multiple eligible buyer businesses receives HTTP 409."""

    data = requirement_test_data
    db = data["db"]
    unique_id = uuid4()

    second_business = Business(
        legal_name=f"Second Buyer Business {unique_id}",
        registration_number=f"REQ-SECOND-{unique_id}",
        industry_category="Agriculture",
        business_type=BusinessType.HYBRID.value,
        business_roles=[MembershipRole.BUYER.value],
        address="Kandy, Sri Lanka",
        district="Kandy",
        contact_email=f"second-buyer-{unique_id}@example.com",
        contact_number="+94812234567",
        representative_name="Second Test Buyer",
        verification_status=(
            BusinessVerificationStatus.PENDING_VERIFICATION.value
        ),
    )

    db.add(second_business)
    db.flush()

    second_membership = BusinessMember(
        business_id=second_business.id,
        user_id=data["owner"].id,
        role=MembershipRole.BUYER.value,
        status=MembershipStatus.ACTIVE.value,
    )

    db.add(second_membership)
    db.commit()

    try:
        with pytest.raises(HTTPException) as exc_info:
            create_requirement(
                db,
                data["owner"],
                make_requirement_request(data),
            )

        assert exc_info.value.status_code == 409

    finally:
        db.execute(
            delete(BuyerRequirement).where(
                BuyerRequirement.buyer_business_id == second_business.id
            )
        )
        db.execute(
            delete(BusinessMember).where(
                BusinessMember.business_id == second_business.id
            )
        )
        db.delete(second_business)
        db.commit()


def test_list_requirements_returns_only_own_business_requirements(
    requirement_test_data,
):
    """Requirements are strictly filtered to the authenticated buyer business."""

    data = requirement_test_data
    db = data["db"]

    own_requirement = create_requirement(
        db,
        data["owner"],
        make_requirement_request(data),
    )

    unique_id = uuid4()

    other_owner = User(
        auth_uid=f"other-requirement-owner-{unique_id}",
        email=f"other-requirement-owner-{unique_id}@example.com",
        full_name="Other Buyer",
    )

    other_business = Business(
        legal_name=f"Other Buyer Business {unique_id}",
        registration_number=f"REQ-OTHER-{unique_id}",
        industry_category="Agriculture",
        business_type=BusinessType.HYBRID.value,
        business_roles=[MembershipRole.BUYER.value],
        address="Galle, Sri Lanka",
        district="Galle",
        contact_email=f"other-buyer-{unique_id}@example.com",
        contact_number="+94912234567",
        representative_name="Other Test Buyer",
        verification_status=(
            BusinessVerificationStatus.PENDING_VERIFICATION.value
        ),
    )

    db.add_all([other_owner, other_business])
    db.flush()

    other_membership = BusinessMember(
        business_id=other_business.id,
        user_id=other_owner.id,
        role=MembershipRole.BUYER.value,
        status=MembershipStatus.ACTIVE.value,
    )

    db.add(other_membership)
    db.commit()

    try:
        other_requirement = create_requirement(
            db,
            other_owner,
            make_requirement_request(data),
        )

        results = list_requirements(db, data["owner"].id)
        returned_ids = {item.id for item in results}

        assert own_requirement.id in returned_ids
        assert other_requirement.id not in returned_ids
        assert all(
            item.buyer_business_id == data["business"].id
            for item in results
        )

    finally:
        db.execute(
            delete(BuyerRequirement).where(
                BuyerRequirement.buyer_business_id == other_business.id
            )
        )
        db.execute(
            delete(BusinessMember).where(
                BusinessMember.business_id == other_business.id
            )
        )
        db.delete(other_business)
        db.delete(other_owner)
        db.commit()
