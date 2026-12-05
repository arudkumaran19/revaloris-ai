
"""PostgreSQL integration tests for Material Passport operations."""

from decimal import Decimal
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import delete

from app.database.enums import (
    AvailabilityFrequency,
    BusinessType,
    BusinessVerificationStatus,
    ListingStatus,
    MembershipRole,
    MembershipStatus,
    PlatformRole,
    QuantityUnit,
)
from app.database.session import SessionLocal
from app.models.business import Business
from app.models.business_member import BusinessMember
from app.models.material_category import MaterialCategory
from app.models.material_passport import MaterialPassport
from app.models.user import User
from app.schemas.material import MaterialCreateRequest, MaterialUpdateRequest
from app.services.material_service import (
    create_material,
    get_material,
    publish_material,
    update_material,
)


@pytest.fixture
def material_test_data():
    """Create isolated PostgreSQL records and clean them up after each test."""

    db = SessionLocal()
    unique_id = uuid4()

    owner = User(
        auth_uid=f"material-owner-{unique_id}",
        email=f"material-owner-{unique_id}@example.com",
        full_name="Material Owner",
    )

    outsider = User(
        auth_uid=f"material-outsider-{unique_id}",
        email=f"material-outsider-{unique_id}@example.com",
        full_name="Unauthorised User",
    )

    admin = User(
        auth_uid=f"material-admin-{unique_id}",
        email=f"material-admin-{unique_id}@example.com",
        full_name="Platform Administrator",
        platform_role=PlatformRole.ADMIN.value,
    )

    business = Business(
        legal_name=f"Material Test Business {unique_id}",
        registration_number=f"MAT-{unique_id}",
        industry_category="Agriculture",
        business_type=BusinessType.SUPPLIER.value,
        business_roles=[MembershipRole.SUPPLIER.value],
        address="Colombo, Sri Lanka",
        district="Colombo",
        contact_email=f"business-{unique_id}@example.com",
        contact_number="+94112345678",
        representative_name="Test Representative",
        verification_status=(
            BusinessVerificationStatus.PENDING_VERIFICATION.value
        ),
    )

    category = MaterialCategory(
        code=f"TEST_{unique_id.hex}",
        label="Integration Test Material",
        description="Category used for automated integration tests",
        is_active=True,
    )

    db.add_all([owner, outsider, admin, business, category])
    db.flush()

    membership = BusinessMember(
        business_id=business.id,
        user_id=owner.id,
        role=MembershipRole.SUPPLIER.value,
        status=MembershipStatus.ACTIVE.value,
    )

    db.add(membership)
    db.commit()

    data = {
        "db": db,
        "owner": owner,
        "outsider": outsider,
        "admin": admin,
        "business": business,
        "category": category,
    }

    try:
        yield data
    finally:
        db.rollback()

        db.execute(
            delete(MaterialPassport).where(
                MaterialPassport.supplier_business_id == business.id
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
        db.delete(admin)
        db.commit()
        db.close()



def make_material_request(data) -> MaterialCreateRequest:
    """Build a valid material creation request."""

    return MaterialCreateRequest(
        material_name="Rice Husk",
        category_code=data["category"].code,
        source_process="Rice milling",
        description="Clean dry rice husk generated from rice milling.",
        quantity=Decimal("500"),
        unit=QuantityUnit.KG,
        availability_frequency=AvailabilityFrequency.WEEKLY,
        location="Colombo Industrial Zone",
        district="Colombo",
        storage_conditions="Covered dry storage",
        contamination_notes="No chemical additives",
    )


@pytest.mark.parametrize(
    ("business_status", "should_be_allowed"),
    [
        (BusinessVerificationStatus.PENDING_VERIFICATION, True),
        (BusinessVerificationStatus.ACTIVE, True),
        (BusinessVerificationStatus.INFO_REQUESTED, False),
        (BusinessVerificationStatus.SUSPENDED, False),
        (BusinessVerificationStatus.REJECTED, False),
    ],
)
def test_material_creation_respects_business_verification(
    material_test_data,
    business_status,
    should_be_allowed,
):
    """Only pending-verification and active businesses can create drafts."""

    db = material_test_data["db"]
    business = material_test_data["business"]
    owner = material_test_data["owner"]

    business.verification_status = business_status.value
    db.commit()

    request = make_material_request(material_test_data)

    if should_be_allowed:
        result = create_material(db, owner, request)

        assert result.listing_status == ListingStatus.DRAFT.value
        assert result.supplier_business_id == business.id
    else:
        with pytest.raises(HTTPException) as exc_info:
            create_material(db, owner, request)

        assert exc_info.value.status_code == 403



def test_material_creation_requires_selection_when_user_has_multiple_supplier_businesses(
    material_test_data,
):
    """Reject creation when the user has multiple eligible supplier businesses."""

    data = material_test_data
    db = data["db"]
    owner = data["owner"]

    unique_id = uuid4()

    second_business = Business(
        legal_name=f"Second Test Business {unique_id}",
        registration_number=f"MAT-SECOND-{unique_id}",
        industry_category="Agriculture",
        business_type=BusinessType.SUPPLIER.value,
        business_roles=[MembershipRole.SUPPLIER.value],
        address="Colombo, Sri Lanka",
        district="Colombo",
        contact_email=f"second-business-{unique_id}@example.com",
        contact_number="+94112345678",
        representative_name="Second Test Representative",
        verification_status=(
            BusinessVerificationStatus.PENDING_VERIFICATION.value
        ),
    )

    db.add(second_business)
    db.flush()

    second_membership = BusinessMember(
        business_id=second_business.id,
        user_id=owner.id,
        role=MembershipRole.SUPPLIER.value,
        status=MembershipStatus.ACTIVE.value,
    )

    db.add(second_membership)
    db.commit()

    try:
        with pytest.raises(HTTPException) as exc_info:
            create_material(
                db,
                owner,
                make_material_request(data),
            )

        assert exc_info.value.status_code == 409

    finally:
        db.execute(
            delete(BusinessMember).where(
                BusinessMember.business_id == second_business.id
            )
        )
        db.delete(second_business)
        db.commit()



def test_material_detail_is_restricted_to_owner_or_admin(
    material_test_data,
):
    """Only the owning supplier and platform administrator can view details."""

    data = material_test_data
    db = data["db"]

    passport = create_material(
        db,
        data["owner"],
        make_material_request(data),
    )

    owner_result = get_material(db, data["owner"].id, passport.id)
    assert owner_result.id == passport.id

    admin_result = get_material(db, data["admin"].id, passport.id)
    assert admin_result.id == passport.id

    with pytest.raises(HTTPException) as exc_info:
        get_material(db, data["outsider"].id, passport.id)

    assert exc_info.value.status_code == 404


def test_material_update_requires_ownership(material_test_data):
    """An owner can update a draft, but an unrelated user cannot."""

    data = material_test_data
    db = data["db"]

    passport = create_material(
        db,
        data["owner"],
        make_material_request(data),
    )

    update_request = MaterialUpdateRequest(
        material_name="Updated Rice Husk",
        storage_conditions=None,
    )

    with pytest.raises(HTTPException) as exc_info:
        update_material(
            db,
            data["outsider"].id,
            passport.id,
            update_request,
        )

    assert exc_info.value.status_code == 404

    updated = update_material(
        db,
        data["owner"].id,
        passport.id,
        update_request,
    )

    assert updated.material_name == "Updated Rice Husk"
    assert updated.storage_conditions is None


def test_material_publishing_requires_active_business(
    material_test_data,
):
    """A pending business can create drafts but cannot publish them."""

    data = material_test_data
    db = data["db"]

    passport = create_material(
        db,
        data["owner"],
        make_material_request(data),
    )

    with pytest.raises(HTTPException) as exc_info:
        publish_material(
            db,
            data["owner"].id,
            passport.id,
        )

    assert exc_info.value.status_code == 403
    assert exc_info.value.detail["code"] == "BUSINESS_NOT_VERIFIED"


def test_active_business_can_publish_material(material_test_data):
    """An active supplier can publish a valid draft."""

    data = material_test_data
    db = data["db"]

    data["business"].verification_status = (
        BusinessVerificationStatus.ACTIVE.value
    )
    db.commit()

    passport = create_material(
        db,
        data["owner"],
        make_material_request(data),
    )

    published = publish_material(
        db,
        data["owner"].id,
        passport.id,
    )

    assert published.listing_status == ListingStatus.PUBLISHED.value
