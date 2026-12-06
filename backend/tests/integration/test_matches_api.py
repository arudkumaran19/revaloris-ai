"""PostgreSQL-backed integration tests for matching API authorization and responses."""

import json
from collections.abc import Iterator
from contextlib import contextmanager
from decimal import Decimal
from pathlib import Path
from uuid import uuid4

import jsonschema
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, select

from app.database.enums import (
    AvailabilityFrequency,
    BusinessType,
    BusinessVerificationStatus,
    ListingStatus,
    MatchEligibilityStatus,
    MembershipRole,
    MembershipStatus,
    PlatformRole,
    QuantityUnit,
    RequirementStatus,
    UserStatus,
    VerificationStatus,
)
from app.database.session import SessionLocal
from app.main import app
from app.models.business import Business
from app.models.business_member import BusinessMember
from app.models.buyer_requirement import BuyerRequirement
from app.models.match import Match
from app.models.material_category import MaterialCategory
from app.models.material_passport import MaterialPassport
from app.models.user import User
from app.security.current_user import get_current_user

CONTRACT_PATH = Path(__file__).resolve().parents[3] / "contracts" / "match-response.schema.json"
MATCH_RESPONSE_SCHEMA = json.loads(CONTRACT_PATH.read_text(encoding="utf-8"))


@pytest.fixture
def match_api_data():
    db = SessionLocal()
    unique_id = uuid4()
    suffix = unique_id.hex

    buyer = User(
        auth_uid=f"match-buyer-{suffix}",
        email=f"match-buyer-{suffix}@example.com",
        full_name="Matching API Buyer",
        status=UserStatus.ACTIVE.value,
    )
    other_buyer = User(
        auth_uid=f"match-other-buyer-{suffix}",
        email=f"match-other-buyer-{suffix}@example.com",
        full_name="Other Matching API Buyer",
        status=UserStatus.ACTIVE.value,
    )
    inactive_buyer = User(
        auth_uid=f"match-inactive-buyer-{suffix}",
        email=f"match-inactive-buyer-{suffix}@example.com",
        full_name="Inactive Matching API Buyer",
        status=UserStatus.ACTIVE.value,
    )
    supplier = User(
        auth_uid=f"match-supplier-{suffix}",
        email=f"match-supplier-{suffix}@example.com",
        full_name="Matching API Supplier",
        status=UserStatus.ACTIVE.value,
    )
    other_supplier = User(
        auth_uid=f"match-other-supplier-{suffix}",
        email=f"match-other-supplier-{suffix}@example.com",
        full_name="Other Matching API Supplier",
        status=UserStatus.ACTIVE.value,
    )
    inactive_supplier = User(
        auth_uid=f"match-inactive-supplier-{suffix}",
        email=f"match-inactive-supplier-{suffix}@example.com",
        full_name="Inactive Matching API Supplier",
        status=UserStatus.ACTIVE.value,
    )
    admin = User(
        auth_uid=f"match-admin-{suffix}",
        email=f"match-admin-{suffix}@example.com",
        full_name="Matching API Administrator",
        platform_role=PlatformRole.ADMIN.value,
        status=UserStatus.ACTIVE.value,
    )

    buyer_business = Business(
        legal_name=f"Matching Buyer {suffix}",
        registration_number=f"MATCH-BUYER-{suffix}",
        industry_category="Agriculture",
        business_type=BusinessType.BUYER.value,
        business_roles=[MembershipRole.BUYER.value],
        address="Colombo, Sri Lanka",
        district="Colombo",
        contact_email=f"match-buyer-business-{suffix}@example.com",
        contact_number="+94112345001",
        representative_name="Buyer Representative",
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    other_buyer_business = Business(
        legal_name=f"Other Matching Buyer {suffix}",
        registration_number=f"MATCH-OTHER-BUYER-{suffix}",
        industry_category="Agriculture",
        business_type=BusinessType.BUYER.value,
        business_roles=[MembershipRole.BUYER.value],
        address="Kandy, Sri Lanka",
        district="Kandy",
        contact_email=f"match-other-buyer-business-{suffix}@example.com",
        contact_number="+94812345002",
        representative_name="Other Buyer Representative",
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    supplier_business = Business(
        legal_name=f"Matching Supplier {suffix}",
        registration_number=f"MATCH-SUPPLIER-{suffix}",
        industry_category="Agriculture",
        business_type=BusinessType.SUPPLIER.value,
        business_roles=[MembershipRole.SUPPLIER.value],
        address="Colombo, Sri Lanka",
        district="Colombo",
        contact_email=f"match-supplier-business-{suffix}@example.com",
        contact_number="+94112345003",
        representative_name="Supplier Representative",
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    other_supplier_business = Business(
        legal_name=f"Other Matching Supplier {suffix}",
        registration_number=f"MATCH-OTHER-SUPPLIER-{suffix}",
        industry_category="Agriculture",
        business_type=BusinessType.SUPPLIER.value,
        business_roles=[MembershipRole.SUPPLIER.value],
        address="Galle, Sri Lanka",
        district="Galle",
        contact_email=f"match-other-supplier-business-{suffix}@example.com",
        contact_number="+94912345004",
        representative_name="Other Supplier Representative",
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    category = MaterialCategory(
        code=f"MATCH_TEST_{suffix}",
        label="Matching API Test Category",
        description="Ephemeral integration-test category",
        is_active=True,
    )
    db.add_all(
        [
            buyer,
            other_buyer,
            inactive_buyer,
            supplier,
            other_supplier,
            inactive_supplier,
            admin,
            buyer_business,
            other_buyer_business,
            supplier_business,
            other_supplier_business,
            category,
        ]
    )
    db.flush()

    db.add_all(
        [
            BusinessMember(
                business_id=buyer_business.id,
                user_id=buyer.id,
                role=MembershipRole.BUYER.value,
                status=MembershipStatus.ACTIVE.value,
            ),
            BusinessMember(
                business_id=other_buyer_business.id,
                user_id=other_buyer.id,
                role=MembershipRole.BUYER.value,
                status=MembershipStatus.ACTIVE.value,
            ),
            BusinessMember(
                business_id=buyer_business.id,
                user_id=inactive_buyer.id,
                role=MembershipRole.BUYER.value,
                status=MembershipStatus.SUSPENDED.value,
            ),
            BusinessMember(
                business_id=supplier_business.id,
                user_id=supplier.id,
                role=MembershipRole.SUPPLIER.value,
                status=MembershipStatus.ACTIVE.value,
            ),
            BusinessMember(
                business_id=other_supplier_business.id,
                user_id=other_supplier.id,
                role=MembershipRole.SUPPLIER.value,
                status=MembershipStatus.ACTIVE.value,
            ),
            BusinessMember(
                business_id=supplier_business.id,
                user_id=inactive_supplier.id,
                role=MembershipRole.SUPPLIER.value,
                status=MembershipStatus.INVITED.value,
            ),
        ]
    )
    db.flush()

    requirement = BuyerRequirement(
        buyer_business_id=buyer_business.id,
        category_id=category.id,
        intended_application="Biomass energy",
        required_quantity=Decimal("500"),
        quantity_unit=QuantityUnit.KG.value,
        availability_frequency=AvailabilityFrequency.MONTHLY.value,
        specifications={},
        conventional_unit_cost=Decimal("50"),
        budget_per_unit=Decimal("20"),
        currency="LKR",
        preferred_location="Colombo",
        preferred_district="Colombo",
        status=RequirementStatus.ACTIVE.value,
    )
    passport = MaterialPassport(
        supplier_business_id=supplier_business.id,
        category_id=category.id,
        material_name="Rice Husk",
        source_process="Rice milling",
        description="Clean dry rice husk for matching API integration tests.",
        available_quantity=Decimal("1000"),
        quantity_unit=QuantityUnit.KG.value,
        availability_frequency=AvailabilityFrequency.MONTHLY.value,
        location="Colombo Industrial Zone",
        district="Colombo",
        unit_price=Decimal("10"),
        price_currency="LKR",
        listing_status=ListingStatus.PUBLISHED.value,
        verification_status=VerificationStatus.SUPPLIER_DECLARED.value,
    )
    db.add_all([requirement, passport])
    db.commit()

    data = {
        "db": db,
        "buyer": buyer,
        "other_buyer": other_buyer,
        "inactive_buyer": inactive_buyer,
        "supplier": supplier,
        "other_supplier": other_supplier,
        "inactive_supplier": inactive_supplier,
        "admin": admin,
        "buyer_business": buyer_business,
        "other_buyer_business": other_buyer_business,
        "supplier_business": supplier_business,
        "other_supplier_business": other_supplier_business,
        "category": category,
        "requirement": requirement,
        "passport": passport,
    }

    try:
        yield data
    finally:
        db.rollback()
        db.execute(delete(Match).where(Match.requirement_id == requirement.id))
        db.execute(delete(BuyerRequirement).where(BuyerRequirement.id == requirement.id))
        db.execute(delete(MaterialPassport).where(MaterialPassport.id == passport.id))
        db.execute(
            delete(BusinessMember).where(
                BusinessMember.business_id.in_(
                    [
                        buyer_business.id,
                        other_buyer_business.id,
                        supplier_business.id,
                        other_supplier_business.id,
                    ]
                )
            )
        )
        db.execute(
            delete(Business).where(
                Business.id.in_(
                    [
                        buyer_business.id,
                        other_buyer_business.id,
                        supplier_business.id,
                        other_supplier_business.id,
                    ]
                )
            )
        )
        db.execute(
            delete(User).where(
                User.id.in_(
                    [
                        buyer.id,
                        other_buyer.id,
                        inactive_buyer.id,
                        supplier.id,
                        other_supplier.id,
                        inactive_supplier.id,
                        admin.id,
                    ]
                )
            )
        )
        db.delete(category)
        db.commit()
        db.close()


@pytest.fixture
def client() -> Iterator[TestClient]:
    previous_overrides = app.dependency_overrides.copy()
    app.dependency_overrides.clear()
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)


@contextmanager
def authenticated_as(user: User) -> Iterator[None]:
    previous = app.dependency_overrides.get(get_current_user)
    app.dependency_overrides[get_current_user] = lambda: user
    try:
        yield
    finally:
        if previous is None:
            app.dependency_overrides.pop(get_current_user, None)
        else:
            app.dependency_overrides[get_current_user] = previous


def create_match_snapshot(data) -> Match:
    db = data["db"]
    match = Match(
        matching_run_id=uuid4(),
        passport_id=data["passport"].id,
        requirement_id=data["requirement"].id,
        score=Decimal("50.00"),
        breakdown={
            "process_compatibility": 50,
            "quality_compatibility": 50,
            "quantity_compatibility": 50,
            "logistics": 50,
            "economics": 50,
            "supply_consistency": 50,
        },
        eligibility_status=MatchEligibilityStatus.PROVISIONAL.value,
        missing_information=["Verification remains incomplete."],
    )
    db.add(match)
    db.commit()
    db.refresh(match)
    return match


def assert_error_envelope(response, status_code: int, code: str) -> None:
    assert response.status_code == status_code
    body = response.json()
    assert body["success"] is False
    assert set(body) == {"success", "error"}
    assert body["error"]["code"] == code
    assert isinstance(body["error"]["message"], str)


def assert_match_contract(payload: dict) -> None:
    jsonschema.validate(payload, MATCH_RESPONSE_SCHEMA)


def test_authorized_buyer_can_create_contract_valid_matches(
    client: TestClient,
    match_api_data,
) -> None:
    data = match_api_data

    with authenticated_as(data["buyer"]):
        response = client.post(f"/api/v1/requirements/{data['requirement'].id}/matches")

    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True
    assert body["data"]["requirement_id"] == str(data["requirement"].id)
    assert len(body["data"]["matches"]) == 1
    assert_match_contract(body["data"]["matches"][0])


def test_missing_authentication_is_rejected_with_standard_envelopes(
    client: TestClient,
    match_api_data,
) -> None:
    data = match_api_data
    match = create_match_snapshot(data)

    post_response = client.post(f"/api/v1/requirements/{data['requirement'].id}/matches")
    get_response = client.get(f"/api/v1/matches/{match.id}")

    assert_error_envelope(post_response, 401, "AUTH_REQUIRED")
    assert_error_envelope(get_response, 401, "AUTH_REQUIRED")


def test_other_organisation_and_inactive_buyer_memberships_are_denied(
    client: TestClient,
    match_api_data,
) -> None:
    data = match_api_data

    with authenticated_as(data["other_buyer"]):
        other_org_response = client.post(f"/api/v1/requirements/{data['requirement'].id}/matches")
    with authenticated_as(data["inactive_buyer"]):
        inactive_membership_response = client.post(
            f"/api/v1/requirements/{data['requirement'].id}/matches"
        )

    assert_error_envelope(other_org_response, 404, "NOT_FOUND")
    assert_error_envelope(inactive_membership_response, 404, "NOT_FOUND")


@pytest.mark.parametrize(
    "inactive_status",
    [RequirementStatus.DRAFT, RequirementStatus.PAUSED],
)
def test_inactive_requirements_cannot_be_matched(
    client: TestClient,
    match_api_data,
    inactive_status: RequirementStatus,
) -> None:
    data = match_api_data
    data["requirement"].status = inactive_status.value
    data["db"].commit()

    with authenticated_as(data["buyer"]):
        response = client.post(f"/api/v1/requirements/{data['requirement'].id}/matches")

    assert_error_envelope(response, 409, "CONFLICT")


def test_match_reads_follow_buyer_supplier_and_admin_access_policy(
    client: TestClient,
    match_api_data,
) -> None:
    data = match_api_data
    match = create_match_snapshot(data)
    path = f"/api/v1/matches/{match.id}"

    with authenticated_as(data["buyer"]):
        buyer_response = client.get(path)
    with authenticated_as(data["supplier"]):
        supplier_response = client.get(path)
    with authenticated_as(data["other_supplier"]):
        other_supplier_response = client.get(path)
    with authenticated_as(data["inactive_supplier"]):
        inactive_supplier_response = client.get(path)
    with authenticated_as(data["admin"]):
        admin_response = client.get(path)
        admin_post_response = client.post(f"/api/v1/requirements/{data['requirement'].id}/matches")

    for response in (buyer_response, supplier_response, admin_response):
        assert response.status_code == 200
        assert response.json()["success"] is True
        assert_match_contract(response.json()["data"])

    assert_error_envelope(other_supplier_response, 404, "NOT_FOUND")
    assert_error_envelope(inactive_supplier_response, 404, "NOT_FOUND")
    assert_error_envelope(admin_post_response, 404, "NOT_FOUND")

    data["passport"].listing_status = ListingStatus.PAUSED.value
    data["db"].commit()
    with authenticated_as(data["supplier"]):
        unpublished_response = client.get(path)
    assert_error_envelope(unpublished_response, 404, "NOT_FOUND")


def test_repeated_match_requests_create_new_immutable_snapshots(
    client: TestClient,
    match_api_data,
) -> None:
    data = match_api_data
    path = f"/api/v1/requirements/{data['requirement'].id}/matches"

    with authenticated_as(data["buyer"]):
        first_response = client.post(path)
    assert first_response.status_code == 200
    first_match = first_response.json()["data"]["matches"][0]
    assert_match_contract(first_match)

    data["passport"].unit_price = Decimal("200")
    data["db"].commit()

    with authenticated_as(data["buyer"]):
        second_response = client.post(path)
    assert second_response.status_code == 200
    second_match = second_response.json()["data"]["matches"][0]
    assert_match_contract(second_match)

    assert first_match["match_id"] != second_match["match_id"]
    assert first_match["score"] != second_match["score"]
    assert first_match["breakdown"] != second_match["breakdown"]

    with authenticated_as(data["buyer"]):
        historical_response = client.get(f"/api/v1/matches/{first_match['match_id']}")
    assert historical_response.status_code == 200
    assert historical_response.json()["data"] == first_match

    stored_matches = (
        data["db"]
        .scalars(select(Match).where(Match.requirement_id == data["requirement"].id))
        .all()
    )
    assert len(stored_matches) == 2
