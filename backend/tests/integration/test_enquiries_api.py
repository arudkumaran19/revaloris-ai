"""PostgreSQL-backed enquiry API tests for ownership and access control."""

from collections.abc import Iterator
from contextlib import contextmanager
from decimal import Decimal
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, func, select
from sqlalchemy.exc import SQLAlchemyError

from app.database.enums import (
    AvailabilityFrequency,
    BusinessType,
    BusinessVerificationStatus,
    EnquiryStatus,
    EvidenceType,
    ExchangeStatus,
    ImpactVerificationStatus,
    ListingStatus,
    MatchEligibilityStatus,
    MembershipRole,
    MembershipStatus,
    QuantityUnit,
    RequirementStatus,
    SampleStatus,
    UserStatus,
    VerificationStatus,
)
from app.database.session import SessionLocal
from app.main import app
from app.models.audit_log import AuditLog
from app.models.business import Business
from app.models.business_member import BusinessMember
from app.models.buyer_requirement import BuyerRequirement
from app.models.enquiry import Enquiry
from app.models.exchange import Exchange
from app.models.impact_record import ImpactRecord
from app.models.match import Match
from app.models.material_category import MaterialCategory
from app.models.material_evidence import MaterialEvidence
from app.models.material_passport import MaterialPassport
from app.models.sample import Sample
from app.models.user import User
from app.schemas.exchange import ExchangeCompletionRequest
from app.security.current_user import get_current_user
from app.services import exchange_service


@pytest.fixture
def client() -> Iterator[TestClient]:
    previous_overrides = app.dependency_overrides.copy()
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)


@pytest.fixture
def enquiry_api_data():
    db = SessionLocal()
    suffix = uuid4().hex

    buyer = User(
        auth_uid=f"enquiry-buyer-{suffix}",
        email=f"enquiry-buyer-{suffix}@example.com",
        full_name="Enquiry API Buyer",
        status=UserStatus.ACTIVE.value,
    )
    other_buyer = User(
        auth_uid=f"enquiry-other-buyer-{suffix}",
        email=f"enquiry-other-buyer-{suffix}@example.com",
        full_name="Other Enquiry API Buyer",
        status=UserStatus.ACTIVE.value,
    )
    inactive_buyer = User(
        auth_uid=f"enquiry-inactive-buyer-{suffix}",
        email=f"enquiry-inactive-buyer-{suffix}@example.com",
        full_name="Inactive Enquiry API Buyer",
        status=UserStatus.ACTIVE.value,
    )
    supplier = User(
        auth_uid=f"enquiry-supplier-{suffix}",
        email=f"enquiry-supplier-{suffix}@example.com",
        full_name="Enquiry API Supplier",
        status=UserStatus.ACTIVE.value,
    )
    other_supplier = User(
        auth_uid=f"enquiry-other-supplier-{suffix}",
        email=f"enquiry-other-supplier-{suffix}@example.com",
        full_name="Other Enquiry API Supplier",
        status=UserStatus.ACTIVE.value,
    )
    invited_supplier = User(
        auth_uid=f"enquiry-invited-supplier-{suffix}",
        email=f"enquiry-invited-supplier-{suffix}@example.com",
        full_name="Invited Enquiry API Supplier",
        status=UserStatus.ACTIVE.value,
    )
    admin = User(
        auth_uid=f"enquiry-admin-{suffix}",
        email=f"enquiry-admin-{suffix}@example.com",
        full_name="Enquiry API Administrator",
        status=UserStatus.ACTIVE.value,
    )

    buyer_business = Business(
        legal_name=f"Enquiry Buyer {suffix}",
        registration_number=f"ENQUIRY-BUYER-{suffix}",
        industry_category="Agriculture",
        business_type=BusinessType.BUYER.value,
        business_roles=[MembershipRole.BUYER.value],
        address="Colombo, Sri Lanka",
        district="Colombo",
        contact_email=f"enquiry-buyer-business-{suffix}@example.com",
        contact_number="+94112345011",
        representative_name="Buyer Representative",
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    other_buyer_business = Business(
        legal_name=f"Other Enquiry Buyer {suffix}",
        registration_number=f"ENQUIRY-OTHER-BUYER-{suffix}",
        industry_category="Agriculture",
        business_type=BusinessType.BUYER.value,
        business_roles=[MembershipRole.BUYER.value],
        address="Kandy, Sri Lanka",
        district="Kandy",
        contact_email=f"enquiry-other-buyer-business-{suffix}@example.com",
        contact_number="+94812345012",
        representative_name="Other Buyer Representative",
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    supplier_business = Business(
        legal_name=f"Enquiry Supplier {suffix}",
        registration_number=f"ENQUIRY-SUPPLIER-{suffix}",
        industry_category="Agriculture",
        business_type=BusinessType.SUPPLIER.value,
        business_roles=[MembershipRole.SUPPLIER.value],
        address="Colombo, Sri Lanka",
        district="Colombo",
        contact_email=f"enquiry-supplier-business-{suffix}@example.com",
        contact_number="+94112345013",
        representative_name="Supplier Representative",
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    other_supplier_business = Business(
        legal_name=f"Other Enquiry Supplier {suffix}",
        registration_number=f"ENQUIRY-OTHER-SUPPLIER-{suffix}",
        industry_category="Agriculture",
        business_type=BusinessType.SUPPLIER.value,
        business_roles=[MembershipRole.SUPPLIER.value],
        address="Galle, Sri Lanka",
        district="Galle",
        contact_email=f"enquiry-other-supplier-business-{suffix}@example.com",
        contact_number="+94912345014",
        representative_name="Other Supplier Representative",
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    category = MaterialCategory(
        code=f"ENQUIRY_TEST_{suffix}",
        label="Enquiry API Test Category",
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
            invited_supplier,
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
                user_id=invited_supplier.id,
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
        description="Clean dry rice husk for enquiry API integration tests.",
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
    db.flush()

    match = Match(
        matching_run_id=uuid4(),
        passport_id=passport.id,
        requirement_id=requirement.id,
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

    data = {
        "db": db,
        "buyer": buyer,
        "other_buyer": other_buyer,
        "inactive_buyer": inactive_buyer,
        "supplier": supplier,
        "other_supplier": other_supplier,
        "invited_supplier": invited_supplier,
        "admin": admin,
        "buyer_business": buyer_business,
        "other_buyer_business": other_buyer_business,
        "supplier_business": supplier_business,
        "other_supplier_business": other_supplier_business,
        "requirement": requirement,
        "passport": passport,
        "match": match,
    }

    try:
        yield data
    finally:
        db.rollback()
        exchange_ids = select(Exchange.id).where(
            Exchange.enquiry_id.in_(select(Enquiry.id).where(Enquiry.match_id == match.id))
        )
        db.execute(delete(AuditLog).where(AuditLog.resource_id.in_(exchange_ids)))
        db.execute(delete(ImpactRecord).where(ImpactRecord.exchange_id.in_(exchange_ids)))
        db.execute(delete(Exchange).where(Exchange.id.in_(exchange_ids)))
        db.execute(
            delete(Sample).where(
                Sample.enquiry_id.in_(select(Enquiry.id).where(Enquiry.match_id == match.id))
            )
        )
        db.execute(delete(Enquiry).where(Enquiry.match_id == match.id))
        db.execute(delete(Match).where(Match.id == match.id))
        db.execute(delete(BuyerRequirement).where(BuyerRequirement.id == requirement.id))
        db.execute(delete(MaterialPassport).where(MaterialPassport.id == passport.id))
        business_ids = [
            buyer_business.id,
            other_buyer_business.id,
            supplier_business.id,
            other_supplier_business.id,
        ]
        db.execute(delete(BusinessMember).where(BusinessMember.business_id.in_(business_ids)))
        db.execute(delete(Business).where(Business.id.in_(business_ids)))
        user_ids = [
            buyer.id,
            other_buyer.id,
            inactive_buyer.id,
            supplier.id,
            other_supplier.id,
            invited_supplier.id,
            admin.id,
        ]
        db.execute(delete(User).where(User.id.in_(user_ids)))
        db.delete(category)
        db.commit()
        db.close()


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


def _payload(match_id, **overrides: str) -> dict[str, str]:
    payload = {
        "match_id": str(match_id),
        "requested_quantity": "10",
        "quantity_unit": "KG",
        "proposed_price": "12.50",
        "currency": "LKR",
    }
    payload.update(overrides)
    return payload


def _transition_payload(target_status: EnquiryStatus, **overrides: str) -> dict[str, str]:
    payload = {"status": target_status.value}
    payload.update(overrides)
    return payload


def _create_sample_ready_enquiry(data) -> Enquiry:
    enquiry = Enquiry(
        match_id=data["match"].id,
        supplier_business_id=data["supplier_business"].id,
        buyer_business_id=data["buyer_business"].id,
        requested_quantity=Decimal("10"),
        quantity_unit=QuantityUnit.KG.value,
        currency="LKR",
        status=EnquiryStatus.RECEIVED.value,
    )
    data["db"].add(enquiry)
    data["db"].commit()
    data["db"].refresh(enquiry)
    return enquiry


def _assert_error(response, status_code: int, code: str) -> None:
    assert response.status_code == status_code
    body = response.json()
    assert body["success"] is False
    assert set(body) == {"success", "error"}
    assert body["error"]["code"] == code
    assert isinstance(body["error"]["message"], str)


def test_authorized_buyer_can_create_and_buyer_supplier_can_retrieve_enquiry(
    client: TestClient,
    enquiry_api_data,
) -> None:
    data = enquiry_api_data

    with authenticated_as(data["buyer"]):
        create_response = client.post(
            "/api/v1/enquiries",
            json=_payload(data["match"].id),
        )

    assert create_response.status_code == 201
    created = create_response.json()
    assert created["success"] is True
    assert created["data"]["status"] == EnquiryStatus.SUBMITTED.value
    enquiry_id = created["data"]["enquiry_id"]

    with authenticated_as(data["buyer"]):
        buyer_response = client.get("/api/v1/enquiries")
    with authenticated_as(data["supplier"]):
        supplier_response = client.get("/api/v1/enquiries")
    with authenticated_as(data["other_buyer"]):
        other_buyer_response = client.get("/api/v1/enquiries")
    with authenticated_as(data["other_supplier"]):
        other_supplier_response = client.get("/api/v1/enquiries")

    for response in (buyer_response, supplier_response):
        assert response.status_code == 200
        assert response.json()["success"] is True
        item = response.json()["data"]["items"][0]
        assert item["enquiry_id"] == enquiry_id
        assert item["match_id"] == str(data["match"].id)
        assert item["buyer_business_id"] == str(data["buyer_business"].id)
        assert item["supplier_business_id"] == str(data["supplier_business"].id)
        assert item["status"] == EnquiryStatus.SUBMITTED.value
        assert item["requested_quantity"] == "10"
        assert item["proposed_price"] == "12.50"

    assert other_buyer_response.status_code == 200
    assert other_buyer_response.json()["data"]["items"] == []
    assert other_supplier_response.status_code == 200
    assert other_supplier_response.json()["data"]["items"] == []


def test_creation_derives_ownership_and_stores_declared_quantity_and_currency(
    client: TestClient,
    enquiry_api_data,
) -> None:
    data = enquiry_api_data
    data["requirement"].status = RequirementStatus.PAUSED.value
    data["db"].commit()

    with authenticated_as(data["buyer"]):
        response = client.post(
            "/api/v1/enquiries",
            json=_payload(
                data["match"].id,
                requested_quantity="5000",
                quantity_unit="TONNE",
                proposed_price="4.25",
                currency="USD",
            ),
        )

    assert response.status_code == 201
    enquiry = data["db"].scalar(
        select(Enquiry).where(Enquiry.id == UUID(response.json()["data"]["enquiry_id"]))
    )
    assert enquiry is not None
    assert enquiry.buyer_business_id == data["buyer_business"].id
    assert enquiry.supplier_business_id == data["supplier_business"].id
    assert enquiry.requested_quantity == Decimal("5000")
    assert enquiry.quantity_unit == QuantityUnit.TONNE.value
    assert enquiry.currency == "USD"


def test_cross_organisation_and_inactive_memberships_cannot_create_enquiries(
    client: TestClient,
    enquiry_api_data,
) -> None:
    data = enquiry_api_data

    with authenticated_as(data["other_buyer"]):
        other_buyer_response = client.post(
            "/api/v1/enquiries",
            json=_payload(data["match"].id),
        )
    with authenticated_as(data["inactive_buyer"]):
        inactive_buyer_response = client.post(
            "/api/v1/enquiries",
            json=_payload(data["match"].id),
        )
    with authenticated_as(data["supplier"]):
        supplier_response = client.post(
            "/api/v1/enquiries",
            json=_payload(data["match"].id),
        )

    _assert_error(other_buyer_response, 404, "NOT_FOUND")
    _assert_error(inactive_buyer_response, 404, "NOT_FOUND")
    _assert_error(supplier_response, 404, "NOT_FOUND")


def test_get_requires_active_buyer_or_supplier_membership(
    client: TestClient,
    enquiry_api_data,
) -> None:
    data = enquiry_api_data

    for user in (data["inactive_buyer"], data["invited_supplier"], data["admin"]):
        with authenticated_as(user):
            response = client.get("/api/v1/enquiries")
        _assert_error(response, 403, "PERMISSION_DENIED")


@pytest.mark.parametrize("business_key", ["buyer_business", "supplier_business"])
def test_creation_rejects_non_active_participating_businesses(
    client: TestClient,
    enquiry_api_data,
    business_key: str,
) -> None:
    data = enquiry_api_data
    data[business_key].verification_status = BusinessVerificationStatus.PENDING_VERIFICATION.value
    data["db"].commit()

    with authenticated_as(data["buyer"]):
        response = client.post(
            "/api/v1/enquiries",
            json=_payload(data["match"].id),
        )

    _assert_error(response, 403, "BUSINESS_NOT_VERIFIED")


def test_creation_rejects_ineligible_match_and_unpublished_passport(
    client: TestClient,
    enquiry_api_data,
) -> None:
    data = enquiry_api_data
    data["match"].eligibility_status = MatchEligibilityStatus.INELIGIBLE.value
    data["match"].score = Decimal("0.00")
    data["db"].commit()

    with authenticated_as(data["buyer"]):
        ineligible_response = client.post(
            "/api/v1/enquiries",
            json=_payload(data["match"].id),
        )

    _assert_error(ineligible_response, 409, "MATCH_NOT_ELIGIBLE")

    data["match"].eligibility_status = MatchEligibilityStatus.PROVISIONAL.value
    data["match"].score = Decimal("50.00")
    data["passport"].listing_status = ListingStatus.PAUSED.value
    data["db"].commit()

    with authenticated_as(data["buyer"]):
        unpublished_response = client.post(
            "/api/v1/enquiries",
            json=_payload(data["match"].id),
        )

    _assert_error(unpublished_response, 409, "MATCH_NOT_ELIGIBLE")


def test_missing_match_and_invalid_request_are_rejected_with_standard_envelopes(
    client: TestClient,
    enquiry_api_data,
) -> None:
    data = enquiry_api_data
    with authenticated_as(data["buyer"]):
        missing_response = client.post(
            "/api/v1/enquiries",
            json=_payload(uuid4()),
        )
        invalid_response = client.post(
            "/api/v1/enquiries",
            json=_payload(data["match"].id, requested_quantity="0"),
        )

    _assert_error(missing_response, 404, "NOT_FOUND")
    _assert_error(invalid_response, 422, "VALIDATION_ERROR")


def test_enquiry_routes_require_authentication(
    client: TestClient,
    enquiry_api_data,
) -> None:
    post_response = client.post(
        "/api/v1/enquiries",
        json=_payload(enquiry_api_data["match"].id),
    )
    get_response = client.get("/api/v1/enquiries")
    sample_post_response = client.post(
        f"/api/v1/enquiries/{uuid4()}/samples",
        json={},
    )
    sample_patch_response = client.patch(
        f"/api/v1/samples/{uuid4()}",
        json={"status": SampleStatus.DISPATCHED.value},
    )
    enquiry_patch_response = client.patch(
        f"/api/v1/enquiries/{uuid4()}",
        json=_transition_payload(EnquiryStatus.RECEIVED),
    )

    _assert_error(post_response, 401, "AUTH_REQUIRED")
    _assert_error(get_response, 401, "AUTH_REQUIRED")
    _assert_error(sample_post_response, 401, "AUTH_REQUIRED")
    _assert_error(sample_patch_response, 401, "AUTH_REQUIRED")
    _assert_error(enquiry_patch_response, 401, "AUTH_REQUIRED")


@pytest.mark.parametrize(
    "target_status",
    [
        EnquiryStatus.RECEIVED,
        EnquiryStatus.UNDER_DISCUSSION,
        EnquiryStatus.REJECTED,
    ],
)
def test_supplier_can_apply_documented_submitted_transitions(
    client: TestClient,
    enquiry_api_data,
    target_status: EnquiryStatus,
) -> None:
    data = enquiry_api_data
    with authenticated_as(data["buyer"]):
        create_response = client.post(
            "/api/v1/enquiries",
            json=_payload(data["match"].id),
        )
    enquiry_id = create_response.json()["data"]["enquiry_id"]

    with authenticated_as(data["supplier"]):
        response = client.patch(
            f"/api/v1/enquiries/{enquiry_id}",
            json=_transition_payload(target_status),
        )

    assert response.status_code == 200
    assert response.json()["success"] is True
    assert response.json()["data"]["status"] == target_status.value


def test_buyer_can_cancel_submitted_enquiry(
    client: TestClient,
    enquiry_api_data,
) -> None:
    data = enquiry_api_data
    with authenticated_as(data["buyer"]):
        create_response = client.post(
            "/api/v1/enquiries",
            json=_payload(data["match"].id),
        )
        response = client.patch(
            f"/api/v1/enquiries/{create_response.json()['data']['enquiry_id']}",
            json=_transition_payload(EnquiryStatus.CANCELLED),
        )

    assert response.status_code == 200
    assert response.json()["data"]["status"] == EnquiryStatus.CANCELLED.value


def test_transition_requires_active_participating_role_and_rejects_workflow_bypasses(
    client: TestClient,
    enquiry_api_data,
) -> None:
    data = enquiry_api_data
    with authenticated_as(data["buyer"]):
        create_response = client.post(
            "/api/v1/enquiries",
            json=_payload(data["match"].id),
        )
    enquiry_id = create_response.json()["data"]["enquiry_id"]

    with authenticated_as(data["buyer"]):
        buyer_wrong_role = client.patch(
            f"/api/v1/enquiries/{enquiry_id}",
            json=_transition_payload(EnquiryStatus.RECEIVED),
        )
        buyer_bypass = client.patch(
            f"/api/v1/enquiries/{enquiry_id}",
            json=_transition_payload(EnquiryStatus.SAMPLE_REQUESTED),
        )
    with authenticated_as(data["supplier"]):
        supplier_wrong_role = client.patch(
            f"/api/v1/enquiries/{enquiry_id}",
            json=_transition_payload(EnquiryStatus.CANCELLED),
        )
        supplier_bypass = client.patch(
            f"/api/v1/enquiries/{enquiry_id}",
            json=_transition_payload(EnquiryStatus.SAMPLE_RECEIVED),
        )
    unauthorized_responses = []
    for user in (data["other_buyer"], data["inactive_buyer"], data["admin"]):
        with authenticated_as(user):
            unauthorized_responses.append(
                client.patch(
                    f"/api/v1/enquiries/{enquiry_id}",
                    json=_transition_payload(EnquiryStatus.RECEIVED),
                )
            )

    _assert_error(buyer_wrong_role, 403, "PERMISSION_DENIED")
    _assert_error(supplier_wrong_role, 403, "PERMISSION_DENIED")
    _assert_error(buyer_bypass, 409, "INVALID_STATE_TRANSITION")
    _assert_error(supplier_bypass, 409, "INVALID_STATE_TRANSITION")
    for response in unauthorized_responses:
        _assert_error(response, 404, "NOT_FOUND")


@pytest.mark.parametrize(
    ("condition", "expected_status", "expected_code"),
    [
        ("buyer_business", 403, "BUSINESS_NOT_VERIFIED"),
        ("supplier_business", 403, "BUSINESS_NOT_VERIFIED"),
        ("passport", 409, "INVALID_STATE_TRANSITION"),
    ],
)
def test_submitted_transition_requires_active_businesses_and_published_listing(
    client: TestClient,
    enquiry_api_data,
    condition: str,
    expected_status: int,
    expected_code: str,
) -> None:
    data = enquiry_api_data
    with authenticated_as(data["buyer"]):
        create_response = client.post(
            "/api/v1/enquiries",
            json=_payload(data["match"].id),
        )
    if condition == "passport":
        data[condition].listing_status = ListingStatus.PAUSED.value
    else:
        data[condition].verification_status = BusinessVerificationStatus.PENDING_VERIFICATION.value
    data["db"].commit()

    with authenticated_as(data["supplier"]):
        response = client.patch(
            f"/api/v1/enquiries/{create_response.json()['data']['enquiry_id']}",
            json=_transition_payload(EnquiryStatus.RECEIVED),
        )

    _assert_error(response, expected_status, expected_code)


def test_supplier_response_sample_receipt_and_buyer_review_are_transactional(
    client: TestClient,
    enquiry_api_data,
) -> None:
    data = enquiry_api_data
    with authenticated_as(data["buyer"]):
        create_response = client.post(
            "/api/v1/enquiries",
            json=_payload(data["match"].id),
        )
    enquiry_id = create_response.json()["data"]["enquiry_id"]

    with authenticated_as(data["supplier"]):
        supplier_response = client.patch(
            f"/api/v1/enquiries/{enquiry_id}",
            json=_transition_payload(
                EnquiryStatus.RECEIVED,
                requested_quantity="25",
                proposed_price="13.25",
            ),
        )
    assert supplier_response.status_code == 200
    assert supplier_response.json()["data"]["requested_quantity"] == "25"
    assert supplier_response.json()["data"]["proposed_price"] == "13.25"

    with authenticated_as(data["buyer"]):
        sample_response = client.post(
            f"/api/v1/enquiries/{enquiry_id}/samples",
            json={},
        )
        early_review = client.patch(
            f"/api/v1/enquiries/{enquiry_id}",
            json=_transition_payload(EnquiryStatus.ACCEPTED),
        )
    assert sample_response.status_code == 201
    _assert_error(early_review, 409, "INVALID_STATE_TRANSITION")
    sample_id = sample_response.json()["data"]["sample_id"]

    with authenticated_as(data["supplier"]):
        dispatch_response = client.patch(
            f"/api/v1/samples/{sample_id}",
            json={"status": SampleStatus.DISPATCHED.value},
        )
    assert dispatch_response.status_code == 200

    with authenticated_as(data["buyer"]):
        receive_response = client.patch(
            f"/api/v1/samples/{sample_id}",
            json={"status": SampleStatus.RECEIVED.value},
        )
        review_response = client.patch(
            f"/api/v1/enquiries/{enquiry_id}",
            json=_transition_payload(EnquiryStatus.TECHNICAL_REVIEW),
        )
        workflow_bypass = client.patch(
            f"/api/v1/enquiries/{enquiry_id}",
            json=_transition_payload(EnquiryStatus.AGREEMENT_REACHED),
        )

    assert receive_response.status_code == 200
    assert review_response.status_code == 200
    assert review_response.json()["data"]["status"] == EnquiryStatus.TECHNICAL_REVIEW.value
    _assert_error(workflow_bypass, 409, "INVALID_STATE_TRANSITION")

    enquiry = data["db"].get(Enquiry, UUID(enquiry_id))
    sample = data["db"].get(Sample, UUID(sample_id))
    assert enquiry is not None
    assert sample is not None
    assert sample.status == SampleStatus.RECEIVED.value
    assert enquiry.status == EnquiryStatus.TECHNICAL_REVIEW.value


@pytest.mark.parametrize(
    "target_status",
    [EnquiryStatus.ACCEPTED, EnquiryStatus.REJECTED],
)
def test_buyer_can_accept_or_reject_after_sample_receipt(
    client: TestClient,
    enquiry_api_data,
    target_status: EnquiryStatus,
) -> None:
    data = enquiry_api_data
    enquiry = _create_sample_ready_enquiry(data)
    with authenticated_as(data["buyer"]):
        sample_response = client.post(
            f"/api/v1/enquiries/{enquiry.id}/samples",
            json={},
        )
    sample_id = sample_response.json()["data"]["sample_id"]

    with authenticated_as(data["supplier"]):
        dispatch_response = client.patch(
            f"/api/v1/samples/{sample_id}",
            json={"status": SampleStatus.DISPATCHED.value},
        )
    assert dispatch_response.status_code == 200

    with authenticated_as(data["buyer"]):
        receive_response = client.patch(
            f"/api/v1/samples/{sample_id}",
            json={"status": SampleStatus.RECEIVED.value},
        )
        transition_response = client.patch(
            f"/api/v1/enquiries/{enquiry.id}",
            json=_transition_payload(target_status),
        )

    assert receive_response.status_code == 200
    assert transition_response.status_code == 200
    assert transition_response.json()["data"]["status"] == target_status.value


@pytest.mark.parametrize(
    "payload",
    [
        {"status": EnquiryStatus.RECEIVED.value, "requested_quantity": "0"},
        {"status": EnquiryStatus.RECEIVED.value, "requested_quantity": None},
        {"status": EnquiryStatus.RECEIVED.value, "proposed_price": "-1"},
        {"status": EnquiryStatus.RECEIVED.value, "unexpected": True},
    ],
)
def test_transition_rejects_invalid_commercial_updates(
    client: TestClient,
    enquiry_api_data,
    payload: dict[str, object],
) -> None:
    data = enquiry_api_data
    with authenticated_as(data["buyer"]):
        create_response = client.post(
            "/api/v1/enquiries",
            json=_payload(data["match"].id),
        )
    with authenticated_as(data["supplier"]):
        response = client.patch(
            f"/api/v1/enquiries/{create_response.json()['data']['enquiry_id']}",
            json=payload,
        )

    _assert_error(response, 422, "VALIDATION_ERROR")


def test_sample_request_obeys_the_documented_enquiry_state_prerequisite(
    client: TestClient,
    enquiry_api_data,
) -> None:
    data = enquiry_api_data
    with authenticated_as(data["buyer"]):
        create_response = client.post(
            "/api/v1/enquiries",
            json=_payload(data["match"].id),
        )
        sample_response = client.post(
            f"/api/v1/enquiries/{create_response.json()['data']['enquiry_id']}/samples",
            json={},
        )
        blank_reference_response = client.post(
            f"/api/v1/enquiries/{create_response.json()['data']['enquiry_id']}/samples",
            json={"sample_reference": "  "},
        )

    assert create_response.status_code == 201
    assert create_response.json()["data"]["status"] == EnquiryStatus.SUBMITTED.value
    _assert_error(sample_response, 409, "INVALID_STATE_TRANSITION")
    _assert_error(blank_reference_response, 422, "VALIDATION_ERROR")


def test_buyer_requests_sample_supplier_dispatches_and_buyer_receives(
    client: TestClient,
    enquiry_api_data,
) -> None:
    data = enquiry_api_data
    enquiry = _create_sample_ready_enquiry(data)

    with authenticated_as(data["buyer"]):
        create_response = client.post(
            f"/api/v1/enquiries/{enquiry.id}/samples",
            json={"sample_reference": "  TRACE-001  "},
        )

    assert create_response.status_code == 201
    created = create_response.json()["data"]
    assert created["status"] == SampleStatus.REQUESTED.value
    assert created["sample_reference"] == "TRACE-001"

    with authenticated_as(data["supplier"]):
        dispatch_response = client.patch(
            f"/api/v1/samples/{created['sample_id']}",
            json={"status": SampleStatus.DISPATCHED.value},
        )

    assert dispatch_response.status_code == 200
    dispatched = dispatch_response.json()["data"]
    assert dispatched["status"] == SampleStatus.DISPATCHED.value
    assert dispatched["dispatched_at"] is not None

    with authenticated_as(data["buyer"]):
        receive_response = client.patch(
            f"/api/v1/samples/{created['sample_id']}",
            json={"status": SampleStatus.RECEIVED.value},
        )

    assert receive_response.status_code == 200
    received = receive_response.json()["data"]
    assert received["status"] == SampleStatus.RECEIVED.value
    assert received["received_at"] is not None

    data["db"].refresh(enquiry)
    assert enquiry.status == EnquiryStatus.SAMPLE_RECEIVED.value


def test_sample_actions_require_active_participating_memberships(
    client: TestClient,
    enquiry_api_data,
) -> None:
    data = enquiry_api_data
    enquiry = _create_sample_ready_enquiry(data)

    for user in (data["other_buyer"], data["inactive_buyer"], data["supplier"]):
        with authenticated_as(user):
            response = client.post(
                f"/api/v1/enquiries/{enquiry.id}/samples",
                json={},
            )
        _assert_error(response, 404, "NOT_FOUND")

    with authenticated_as(data["buyer"]):
        create_response = client.post(
            f"/api/v1/enquiries/{enquiry.id}/samples",
            json={},
        )
    assert create_response.status_code == 201
    assert create_response.json()["data"]["sample_reference"]
    sample_id = create_response.json()["data"]["sample_id"]

    for user in (data["other_supplier"], data["invited_supplier"]):
        with authenticated_as(user):
            response = client.patch(
                f"/api/v1/samples/{sample_id}",
                json={"status": SampleStatus.DISPATCHED.value},
            )
        _assert_error(response, 404, "NOT_FOUND")


def test_sample_actions_reject_wrong_roles_and_unsupported_transitions(
    client: TestClient,
    enquiry_api_data,
) -> None:
    data = enquiry_api_data
    enquiry = _create_sample_ready_enquiry(data)
    with authenticated_as(data["buyer"]):
        create_response = client.post(
            f"/api/v1/enquiries/{enquiry.id}/samples",
            json={},
        )
    sample_id = create_response.json()["data"]["sample_id"]

    with authenticated_as(data["buyer"]):
        wrong_role_response = client.patch(
            f"/api/v1/samples/{sample_id}",
            json={"status": SampleStatus.DISPATCHED.value},
        )
        premature_receipt_response = client.patch(
            f"/api/v1/samples/{sample_id}",
            json={"status": SampleStatus.RECEIVED.value},
        )
        cancelled_response = client.patch(
            f"/api/v1/samples/{sample_id}",
            json={"status": SampleStatus.CANCELLED.value},
        )
        tested_response = client.patch(
            f"/api/v1/samples/{sample_id}",
            json={"status": SampleStatus.TESTED.value},
        )

    _assert_error(wrong_role_response, 403, "PERMISSION_DENIED")
    _assert_error(premature_receipt_response, 409, "INVALID_STATE_TRANSITION")
    _assert_error(cancelled_response, 409, "INVALID_STATE_TRANSITION")
    _assert_error(tested_response, 409, "INVALID_STATE_TRANSITION")


def test_duplicate_sample_reference_returns_conflict(
    client: TestClient,
    enquiry_api_data,
) -> None:
    data = enquiry_api_data
    first_enquiry = _create_sample_ready_enquiry(data)
    second_enquiry = _create_sample_ready_enquiry(data)

    with authenticated_as(data["buyer"]):
        first_response = client.post(
            f"/api/v1/enquiries/{first_enquiry.id}/samples",
            json={"sample_reference": "DUPLICATE-REF"},
        )
        duplicate_response = client.post(
            f"/api/v1/enquiries/{second_enquiry.id}/samples",
            json={"sample_reference": "DUPLICATE-REF"},
        )

    assert first_response.status_code == 201
    _assert_error(duplicate_response, 409, "CONFLICT")


def _create_exchange_ready_enquiry(
    data,
    status_value: EnquiryStatus = EnquiryStatus.ACCEPTED,
) -> Enquiry:
    enquiry = Enquiry(
        match_id=data["match"].id,
        supplier_business_id=data["supplier_business"].id,
        buyer_business_id=data["buyer_business"].id,
        requested_quantity=Decimal("10"),
        quantity_unit=QuantityUnit.KG.value,
        proposed_price=Decimal("12.50"),
        currency="LKR",
        status=status_value.value,
    )
    data["db"].add(enquiry)
    data["db"].commit()
    data["db"].refresh(enquiry)
    return enquiry


def _agreement_payload(**overrides: str) -> dict[str, str]:
    payload = {
        "confirmed_quantity": "10",
        "quantity_unit": "KG",
        "agreed_price": "12.50",
        "currency": "LKR",
    }
    payload.update(overrides)
    return payload


def _completion_payload(**overrides: str) -> dict[str, str]:
    payload = {
        "confirmed_quantity": "10",
        "quantity_unit": "KG",
        "completion_date": "2026-12-03",
        "baseline_disposal_route": "landfill",
    }
    payload.update(overrides)
    return payload


def test_exchange_agreement_completion_and_identical_retry_are_transactional(
    client: TestClient,
    enquiry_api_data,
) -> None:
    data = enquiry_api_data
    enquiry = _create_exchange_ready_enquiry(data)

    with authenticated_as(data["buyer"]):
        agreement_response = client.post(
            f"/api/v1/enquiries/{enquiry.id}/agreement",
            json=_agreement_payload(),
        )

    assert agreement_response.status_code == 201
    assert agreement_response.json()["success"] is True
    agreement = agreement_response.json()["data"]
    assert agreement["status"] == ExchangeStatus.AGREED.value
    assert agreement["confirmed_quantity"] == "10"

    with authenticated_as(data["buyer"]):
        mismatched_completion = client.post(
            f"/api/v1/enquiries/{enquiry.id}/complete",
            json=_completion_payload(confirmed_quantity="9"),
        )
        mismatched_unit_completion = client.post(
            f"/api/v1/enquiries/{enquiry.id}/complete",
            json=_completion_payload(quantity_unit="TONNE"),
        )
    _assert_error(mismatched_completion, 409, "INVALID_STATE_TRANSITION")
    _assert_error(mismatched_unit_completion, 409, "INVALID_STATE_TRANSITION")

    with authenticated_as(data["supplier"]):
        completion_response = client.post(
            f"/api/v1/enquiries/{enquiry.id}/complete",
            json=_completion_payload(),
        )

    assert completion_response.status_code == 200
    completion = completion_response.json()["data"]
    assert completion["exchange"]["status"] == ExchangeStatus.COMPLETED.value
    assert completion["exchange"]["evidence_attached"] is False
    assert completion["impact_record"]["material_quantity"] == "10"
    assert (
        completion["impact_record"]["verification_status"]
        == ImpactVerificationStatus.EXCHANGE_RECORDED.value
    )
    assert completion["impact_record"]["evidence_attached"] is False

    with authenticated_as(data["buyer"]):
        retry_response = client.post(
            f"/api/v1/enquiries/{enquiry.id}/complete",
            json=_completion_payload(),
        )
        conflicting_retry = client.post(
            f"/api/v1/enquiries/{enquiry.id}/complete",
            json=_completion_payload(completion_date="2026-12-04"),
        )

    assert retry_response.status_code == 200
    assert (
        retry_response.json()["data"]["impact_record"]["impact_record_id"]
        == completion["impact_record"]["impact_record_id"]
    )
    _assert_error(conflicting_retry, 409, "INVALID_STATE_TRANSITION")

    exchange_id = UUID(agreement["exchange_id"])
    assert (
        data["db"].scalar(
            select(func.count(ImpactRecord.id)).where(ImpactRecord.exchange_id == exchange_id)
        )
        == 1
    )
    assert (
        data["db"].scalar(
            select(func.count(AuditLog.id)).where(AuditLog.resource_id == exchange_id)
        )
        == 2
    )
    data["db"].expire_all()
    persisted_enquiry = data["db"].get(Enquiry, enquiry.id)
    assert persisted_enquiry is not None
    assert persisted_enquiry.status == EnquiryStatus.COMPLETED.value


def test_exchange_routes_require_active_participant_and_documented_state(
    client: TestClient,
    enquiry_api_data,
) -> None:
    data = enquiry_api_data
    submitted_enquiry = _create_exchange_ready_enquiry(data, EnquiryStatus.SUBMITTED)

    with authenticated_as(data["other_buyer"]):
        unrelated_response = client.post(
            f"/api/v1/enquiries/{submitted_enquiry.id}/agreement",
            json=_agreement_payload(),
        )
    with authenticated_as(data["inactive_buyer"]):
        inactive_response = client.post(
            f"/api/v1/enquiries/{submitted_enquiry.id}/agreement",
            json=_agreement_payload(),
        )
    with authenticated_as(data["admin"]):
        admin_response = client.post(
            f"/api/v1/enquiries/{submitted_enquiry.id}/agreement",
            json=_agreement_payload(),
        )
    _assert_error(unrelated_response, 404, "NOT_FOUND")
    _assert_error(inactive_response, 404, "NOT_FOUND")
    _assert_error(admin_response, 404, "NOT_FOUND")

    with authenticated_as(data["buyer"]):
        invalid_state_response = client.post(
            f"/api/v1/enquiries/{submitted_enquiry.id}/agreement",
            json=_agreement_payload(),
        )
    _assert_error(invalid_state_response, 409, "INVALID_STATE_TRANSITION")

    accepted_enquiry = _create_exchange_ready_enquiry(data)
    with authenticated_as(data["buyer"]):
        agreement_response = client.post(
            f"/api/v1/enquiries/{accepted_enquiry.id}/agreement",
            json=_agreement_payload(),
        )
    assert agreement_response.status_code == 201

    with authenticated_as(data["inactive_buyer"]):
        inactive_completion = client.post(
            f"/api/v1/enquiries/{accepted_enquiry.id}/complete",
            json=_completion_payload(),
        )
    _assert_error(inactive_completion, 404, "NOT_FOUND")


def test_completion_requires_registered_passport_evidence_when_path_is_supplied(
    client: TestClient,
    enquiry_api_data,
) -> None:
    data = enquiry_api_data
    enquiry = _create_exchange_ready_enquiry(data)
    with authenticated_as(data["buyer"]):
        agreement_response = client.post(
            f"/api/v1/enquiries/{enquiry.id}/agreement",
            json=_agreement_payload(),
        )
    with authenticated_as(data["supplier"]):
        invalid_evidence = client.post(
            f"/api/v1/enquiries/{enquiry.id}/complete",
            json=_completion_payload(completion_evidence_path="unknown/receipt.pdf"),
        )

    assert agreement_response.status_code == 201
    _assert_error(invalid_evidence, 422, "INVALID_EVIDENCE")

    evidence_path = f"test-only/{uuid4().hex}/receipt.pdf"
    data["db"].add(
        MaterialEvidence(
            passport_id=data["passport"].id,
            file_path=evidence_path,
            evidence_type=EvidenceType.OTHER.value,
            mime_type="application/pdf",
            file_size_bytes=128,
            uploaded_by=data["supplier"].id,
        )
    )
    data["db"].commit()

    with authenticated_as(data["supplier"]):
        completion_response = client.post(
            f"/api/v1/enquiries/{enquiry.id}/complete",
            json=_completion_payload(completion_evidence_path=evidence_path),
        )

    assert completion_response.status_code == 200
    assert completion_response.json()["data"]["exchange"]["evidence_attached"] is True
    assert completion_response.json()["data"]["impact_record"]["evidence_attached"] is True
    assert evidence_path not in completion_response.text


def test_completion_rolls_back_exchange_enquiry_and_impact_on_audit_failure(
    client: TestClient,
    enquiry_api_data,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    data = enquiry_api_data
    enquiry = _create_exchange_ready_enquiry(data)
    with authenticated_as(data["buyer"]):
        agreement_response = client.post(
            f"/api/v1/enquiries/{enquiry.id}/agreement",
            json=_agreement_payload(),
        )
    assert agreement_response.status_code == 201
    data["db"].expire_all()

    def fail_audit_write(*_: object, **__: object) -> None:
        raise SQLAlchemyError("injected audit failure")

    monkeypatch.setattr(exchange_service, "write_audit_event", fail_audit_write)
    with pytest.raises(SQLAlchemyError):
        exchange_service.complete_exchange(
            data["db"],
            data["supplier"],
            enquiry.id,
            ExchangeCompletionRequest.model_validate(_completion_payload()),
        )

    data["db"].expire_all()
    persisted_exchange = data["db"].scalar(
        select(Exchange).where(Exchange.enquiry_id == enquiry.id)
    )
    persisted_enquiry = data["db"].get(Enquiry, enquiry.id)
    assert persisted_exchange is not None
    assert persisted_exchange.status == ExchangeStatus.AGREED.value
    assert persisted_enquiry is not None
    assert persisted_enquiry.status == EnquiryStatus.AGREEMENT_REACHED.value
    assert (
        data["db"].scalar(
            select(ImpactRecord.id).where(ImpactRecord.exchange_id == persisted_exchange.id)
        )
        is None
    )
