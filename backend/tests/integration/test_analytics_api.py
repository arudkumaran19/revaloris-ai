"""PostgreSQL-backed integration tests for /analytics/dashboard and /analytics/impact."""

from __future__ import annotations

from collections.abc import Iterator
from decimal import Decimal
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete

from app.database.enums import (
    AvailabilityFrequency,
    BusinessType,
    BusinessVerificationStatus,
    EnquiryStatus,
    ExchangeStatus,
    ImpactVerificationStatus,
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
from app.models.enquiry import Enquiry
from app.models.exchange import Exchange
from app.models.impact_record import ImpactRecord
from app.models.match import Match
from app.models.material_category import MaterialCategory
from app.models.material_passport import MaterialPassport
from app.models.user import User
from app.security.current_user import get_current_user


@pytest.fixture
def client() -> Iterator[TestClient]:
    previous = app.dependency_overrides.copy()
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)


@pytest.fixture
def analytics_seed_data():
    db = SessionLocal()
    suffix = uuid4().hex

    supplier = User(
        auth_uid=f"ana-sup-{suffix}",
        email=f"ana-sup-{suffix}@example.com",
        full_name="Analytics Supplier",
        status=UserStatus.ACTIVE.value,
    )
    buyer = User(
        auth_uid=f"ana-buy-{suffix}",
        email=f"ana-buy-{suffix}@example.com",
        full_name="Analytics Buyer",
        status=UserStatus.ACTIVE.value,
    )
    other_supplier = User(
        auth_uid=f"ana-osup-{suffix}",
        email=f"ana-osup-{suffix}@example.com",
        full_name="Other Supplier",
        status=UserStatus.ACTIVE.value,
    )
    admin = User(
        auth_uid=f"ana-adm-{suffix}",
        email=f"ana-adm-{suffix}@example.com",
        full_name="Analytics Admin",
        platform_role=PlatformRole.ADMIN.value,
        status=UserStatus.ACTIVE.value,
    )
    db.add_all([supplier, buyer, other_supplier, admin])
    db.flush()

    supplier_business = Business(
        legal_name=f"Analytics Mill {suffix[:8]}",
        business_type=BusinessType.SUPPLIER.value,
        business_roles=[MembershipRole.SUPPLIER.value],
        registration_number=f"ANA-S-{suffix[:8]}",
        address="Kurunegala Industrial Estate",
        district="Kurunegala",
        contact_email=f"ana-sb-{suffix}@example.com",
        contact_number="+94372220001",
        representative_name="Analytics Supplier Rep",
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    buyer_business = Business(
        legal_name=f"Analytics BuyerCo {suffix[:8]}",
        business_type=BusinessType.BUYER.value,
        business_roles=[MembershipRole.BUYER.value],
        registration_number=f"ANA-B-{suffix[:8]}",
        address="Colombo Port City",
        district="Colombo",
        contact_email=f"ana-bb-{suffix}@example.com",
        contact_number="+94112220002",
        representative_name="Analytics Buyer Rep",
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    other_business = Business(
        legal_name=f"Isolated Mill {suffix[:8]}",
        business_type=BusinessType.SUPPLIER.value,
        business_roles=[MembershipRole.SUPPLIER.value],
        registration_number=f"ANA-O-{suffix[:8]}",
        address="Kandy Timber Road",
        district="Kandy",
        contact_email=f"ana-ob-{suffix}@example.com",
        contact_number="+94812220003",
        representative_name="Isolated Supplier Rep",
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    category = MaterialCategory(
        code=f"ANA_{suffix[:8].upper()}",
        label=f"Analytics Biomass {suffix[:8]}",
        is_active=True,
    )
    db.add_all([supplier_business, buyer_business, other_business, category])
    db.flush()

    db.add_all(
        [
            BusinessMember(
                business_id=supplier_business.id,
                user_id=supplier.id,
                role=MembershipRole.SUPPLIER.value,
                status=MembershipStatus.ACTIVE.value,
            ),
            BusinessMember(
                business_id=buyer_business.id,
                user_id=buyer.id,
                role=MembershipRole.BUYER.value,
                status=MembershipStatus.ACTIVE.value,
            ),
            BusinessMember(
                business_id=other_business.id,
                user_id=other_supplier.id,
                role=MembershipRole.SUPPLIER.value,
                status=MembershipStatus.ACTIVE.value,
            ),
        ]
    )
    db.flush()

    passport_pub = MaterialPassport(
        supplier_business_id=supplier_business.id,
        category_id=category.id,
        material_name="Rice Husk",
        source_process="Milling",
        description="Published rice husk batch.",
        available_quantity=Decimal("1000"),
        quantity_unit=QuantityUnit.KG.value,
        availability_frequency=AvailabilityFrequency.MONTHLY.value,
        location="Kurunegala",
        district="Kurunegala",
        unit_price=Decimal("12"),
        price_currency="LKR",
        listing_status=ListingStatus.PUBLISHED.value,
        verification_status=VerificationStatus.SUPPLIER_DECLARED.value,
    )
    other_passport = MaterialPassport(
        supplier_business_id=other_business.id,
        category_id=category.id,
        material_name="Sawdust",
        source_process="Timber mill",
        description="Isolated published batch.",
        available_quantity=Decimal("400"),
        quantity_unit=QuantityUnit.KG.value,
        availability_frequency=AvailabilityFrequency.MONTHLY.value,
        location="Kandy",
        district="Kandy",
        unit_price=Decimal("15"),
        price_currency="LKR",
        listing_status=ListingStatus.PUBLISHED.value,
        verification_status=VerificationStatus.SUPPLIER_DECLARED.value,
    )
    requirement = BuyerRequirement(
        buyer_business_id=buyer_business.id,
        category_id=category.id,
        intended_application="Industrial steam boiler fuel",
        required_quantity=Decimal("500"),
        quantity_unit=QuantityUnit.KG.value,
        availability_frequency=AvailabilityFrequency.MONTHLY.value,
        specifications={},
        conventional_unit_cost=Decimal("50"),
        budget_per_unit=Decimal("25"),
        currency="LKR",
        preferred_location="Colombo",
        preferred_district="Colombo",
        status=RequirementStatus.ACTIVE.value,
    )
    db.add_all([passport_pub, other_passport, requirement])
    db.flush()

    eligible_match = Match(
        matching_run_id=uuid4(),
        passport_id=passport_pub.id,
        requirement_id=requirement.id,
        score=Decimal("82.00"),
        breakdown={
            "process_compatibility": 25,
            "quality_compatibility": 20,
            "quantity_compatibility": 14,
            "logistics": 8,
            "economics": 11,
            "supply_consistency": 4,
        },
        eligibility_status=MatchEligibilityStatus.ELIGIBLE.value,
        missing_information=[],
        explanation="Eligible match for analytics test.",
    )
    ineligible_match = Match(
        matching_run_id=uuid4(),
        passport_id=passport_pub.id,
        requirement_id=requirement.id,
        score=Decimal("20.00"),
        breakdown={
            "process_compatibility": 0,
            "quality_compatibility": 0,
            "quantity_compatibility": 10,
            "logistics": 5,
            "economics": 5,
            "supply_consistency": 0,
        },
        eligibility_status=MatchEligibilityStatus.INELIGIBLE.value,
        missing_information=[],
        explanation="Ineligible match should be excluded from potential matches.",
    )
    db.add_all([eligible_match, ineligible_match])
    db.flush()

    enquiry_open = Enquiry(
        match_id=eligible_match.id,
        supplier_business_id=supplier_business.id,
        buyer_business_id=buyer_business.id,
        requested_quantity=Decimal("200"),
        quantity_unit=QuantityUnit.KG.value,
        proposed_price=Decimal("15"),
        currency="LKR",
        status=EnquiryStatus.SUBMITTED.value,
    )
    enquiry_done_recorded = Enquiry(
        match_id=eligible_match.id,
        supplier_business_id=supplier_business.id,
        buyer_business_id=buyer_business.id,
        requested_quantity=Decimal("250"),
        quantity_unit=QuantityUnit.KG.value,
        proposed_price=Decimal("15"),
        currency="LKR",
        status=EnquiryStatus.COMPLETED.value,
    )
    enquiry_done_baseline = Enquiry(
        match_id=eligible_match.id,
        supplier_business_id=supplier_business.id,
        buyer_business_id=buyer_business.id,
        requested_quantity=Decimal("100"),
        quantity_unit=QuantityUnit.KG.value,
        proposed_price=Decimal("15"),
        currency="LKR",
        status=EnquiryStatus.COMPLETED.value,
    )
    db.add_all([enquiry_open, enquiry_done_recorded, enquiry_done_baseline])
    db.flush()

    exchange_recorded = Exchange(
        enquiry_id=enquiry_done_recorded.id,
        confirmed_quantity=Decimal("250"),
        quantity_unit=QuantityUnit.KG.value,
        agreed_price=Decimal("15"),
        currency="LKR",
        status=ExchangeStatus.COMPLETED.value,
    )
    exchange_baseline = Exchange(
        enquiry_id=enquiry_done_baseline.id,
        confirmed_quantity=Decimal("100"),
        quantity_unit=QuantityUnit.KG.value,
        agreed_price=Decimal("15"),
        currency="LKR",
        status=ExchangeStatus.COMPLETED.value,
    )
    db.add_all([exchange_recorded, exchange_baseline])
    db.flush()

    impact_recorded = ImpactRecord(
        exchange_id=exchange_recorded.id,
        material_quantity=Decimal("250"),
        quantity_unit=QuantityUnit.KG.value,
        baseline_disposal_route="Open dumping",
        evidence_reference="doc-rec",
        verification_status=ImpactVerificationStatus.EXCHANGE_RECORDED.value,
    )
    impact_baseline = ImpactRecord(
        exchange_id=exchange_baseline.id,
        material_quantity=Decimal("100"),
        quantity_unit=QuantityUnit.KG.value,
        baseline_disposal_route="Verified landfill diversion certificate",
        evidence_reference="doc-base",
        verification_status=ImpactVerificationStatus.BASELINE_SUPPORTED.value,
    )
    db.add_all([impact_recorded, impact_baseline])
    db.commit()

    payload = {
        "db": db,
        "supplier": supplier,
        "buyer": buyer,
        "other_supplier": other_supplier,
        "admin": admin,
        "supplier_business": supplier_business,
        "buyer_business": buyer_business,
        "other_business": other_business,
        "category": category,
        "passports": [passport_pub, other_passport],
        "requirement": requirement,
        "matches": [eligible_match, ineligible_match],
        "enquiries": [enquiry_open, enquiry_done_recorded, enquiry_done_baseline],
        "exchanges": [exchange_recorded, exchange_baseline],
        "impacts": [impact_recorded, impact_baseline],
    }

    try:
        yield payload
    finally:
        db.rollback()
        impact_ids = [i.id for i in payload["impacts"]]
        db.execute(delete(ImpactRecord).where(ImpactRecord.id.in_(impact_ids)))
        db.execute(delete(Exchange).where(Exchange.id.in_([e.id for e in payload["exchanges"]])))
        db.execute(delete(Enquiry).where(Enquiry.id.in_([e.id for e in payload["enquiries"]])))
        db.execute(delete(Match).where(Match.id.in_([m.id for m in payload["matches"]])))
        db.execute(delete(BuyerRequirement).where(BuyerRequirement.id == requirement.id))
        db.execute(
            delete(MaterialPassport).where(
                MaterialPassport.id.in_([passport_pub.id, other_passport.id])
            )
        )
        db.execute(
            delete(BusinessMember).where(
                BusinessMember.business_id.in_(
                    [supplier_business.id, buyer_business.id, other_business.id]
                )
            )
        )
        db.execute(
            delete(Business).where(
                Business.id.in_([supplier_business.id, buyer_business.id, other_business.id])
            )
        )
        db.execute(
            delete(User).where(User.id.in_([supplier.id, buyer.id, other_supplier.id, admin.id]))
        )
        db.delete(category)
        db.commit()
        db.close()


def test_analytics_endpoints_require_authentication(client: TestClient) -> None:
    app.dependency_overrides.pop(get_current_user, None)
    assert client.get("/api/v1/analytics/dashboard").status_code == 401
    assert client.get("/api/v1/analytics/impact").status_code == 401


def test_dashboard_analytics_is_org_scoped_and_preserves_estimate_status(
    client: TestClient,
    analytics_seed_data,
) -> None:
    app.dependency_overrides[get_current_user] = lambda: analytics_seed_data["buyer"]
    buyer_res = client.get("/api/v1/analytics/dashboard")
    assert buyer_res.status_code == 200
    buyer_data = buyer_res.json()["data"]
    assert buyer_data["active_requirements"] == 1
    assert buyer_data["potential_matches"] == 1
    assert buyer_data["open_enquiries"] == 1
    assert buyer_data["completed_exchanges"] == 2
    assert buyer_data["savings_status"] == "ESTIMATE"
    assert Decimal(str(buyer_data["estimated_savings"])) > Decimal("0")

    app.dependency_overrides[get_current_user] = lambda: analytics_seed_data["other_supplier"]
    isolated_res = client.get("/api/v1/analytics/dashboard")
    assert isolated_res.status_code == 200
    isolated_data = isolated_res.json()["data"]
    assert isolated_data["listings_count"] == 1
    assert isolated_data["open_enquiries"] == 0
    assert isolated_data["completed_exchanges"] == 0
    assert Decimal(str(isolated_data["estimated_savings"])) == Decimal("0")


def test_impact_analytics_separates_completed_exchange_vs_supported_diversion(
    client: TestClient,
    analytics_seed_data,
) -> None:
    app.dependency_overrides[get_current_user] = lambda: analytics_seed_data["supplier"]
    sup_res = client.get("/api/v1/analytics/impact")
    assert sup_res.status_code == 200
    sup_data = sup_res.json()["data"]
    assert Decimal(str(sup_data["registered_quantity"])) == Decimal("1000")
    assert Decimal(str(sup_data["matched_quantity"])) == Decimal("500")
    assert Decimal(str(sup_data["completed_exchange_quantity"])) == Decimal("350")
    assert Decimal(str(sup_data["supported_diversion_quantity"])) == Decimal("100")

    app.dependency_overrides[get_current_user] = lambda: analytics_seed_data["admin"]
    admin_res = client.get("/api/v1/analytics/impact")
    assert admin_res.status_code == 200
    admin_data = admin_res.json()["data"]
    assert Decimal(str(admin_data["completed_exchange_quantity"])) >= Decimal("350")
    assert Decimal(str(admin_data["supported_diversion_quantity"])) >= Decimal("100")
