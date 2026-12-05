"""PostgreSQL integration coverage for moderation APIs and authorization."""

from collections.abc import Iterator
from contextlib import contextmanager
from decimal import Decimal
from typing import Any
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, select
from sqlalchemy.exc import SQLAlchemyError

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
    ReportResourceType,
    ReportStatus,
    RequirementStatus,
    UserStatus,
    VerificationStatus,
)
from app.database.session import SessionLocal
from app.main import app
from app.models.audit_log import AuditLog
from app.models.business import Business
from app.models.business_member import BusinessMember
from app.models.buyer_requirement import BuyerRequirement
from app.models.match import Match
from app.models.material_category import MaterialCategory
from app.models.material_evidence import MaterialEvidence
from app.models.material_passport import MaterialPassport
from app.models.report import Report
from app.models.user import User
from app.security.current_user import get_current_user


@pytest.fixture
def moderation_data() -> Iterator[dict[str, Any]]:
    db = SessionLocal()
    suffix = uuid4().hex
    buyer = User(
        auth_uid=f"moderation-buyer-{suffix}",
        email=f"moderation-buyer-{suffix}@example.com",
        full_name="Moderation Buyer",
        status=UserStatus.ACTIVE.value,
    )
    outsider = User(
        auth_uid=f"moderation-outsider-{suffix}",
        email=f"moderation-outsider-{suffix}@example.com",
        full_name="Moderation Outsider",
        status=UserStatus.ACTIVE.value,
    )
    admin = User(
        auth_uid=f"moderation-admin-{suffix}",
        email=f"moderation-admin-{suffix}@example.com",
        full_name="Moderation Administrator",
        platform_role=PlatformRole.ADMIN.value,
        status=UserStatus.ACTIVE.value,
    )
    buyer_business = Business(
        legal_name=f"Moderation Buyer {suffix}",
        business_type=BusinessType.BUYER.value,
        business_roles=[MembershipRole.BUYER.value],
        address="Colombo",
        district="Colombo",
        contact_email=f"moderation-buyer-business-{suffix}@example.com",
        contact_number="+94112345001",
        representative_name="Buyer Representative",
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    supplier_business = Business(
        legal_name=f"Moderation Supplier {suffix}",
        business_type=BusinessType.SUPPLIER.value,
        business_roles=[MembershipRole.SUPPLIER.value],
        address="Kandy",
        district="Kandy",
        contact_email=f"moderation-supplier-business-{suffix}@example.com",
        contact_number="+94812345002",
        representative_name="Supplier Representative",
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    category = MaterialCategory(
        code=f"MOD_TEST_{suffix.upper()}",
        label="Moderation Test Material",
        description="Temporary moderation API test category",
    )
    db.add_all([buyer, outsider, admin, buyer_business, supplier_business, category])
    db.flush()
    db.add(
        BusinessMember(
            business_id=buyer_business.id,
            user_id=buyer.id,
            role=MembershipRole.BUYER.value,
            status=MembershipStatus.ACTIVE.value,
        )
    )
    passport = MaterialPassport(
        supplier_business_id=supplier_business.id,
        category_id=category.id,
        material_name="Moderation Test Husk",
        source_process="Rice milling",
        description="A published listing used for moderation API tests.",
        available_quantity=Decimal("1000"),
        quantity_unit=QuantityUnit.KG.value,
        availability_frequency=AvailabilityFrequency.MONTHLY.value,
        location="Kandy",
        district="Kandy",
        listing_status=ListingStatus.PUBLISHED.value,
        verification_status=VerificationStatus.SUPPLIER_DECLARED.value,
    )
    requirement = BuyerRequirement(
        buyer_business_id=buyer_business.id,
        category_id=category.id,
        intended_application="Biomass energy",
        required_quantity=Decimal("100"),
        quantity_unit=QuantityUnit.KG.value,
        availability_frequency=AvailabilityFrequency.MONTHLY.value,
        specifications={},
        currency="LKR",
        status=RequirementStatus.ACTIVE.value,
    )
    db.add_all([passport, requirement])
    db.flush()
    evidence = MaterialEvidence(
        passport_id=passport.id,
        file_path=f"private/{suffix}/lab-report.pdf",
        evidence_type="LAB_CERTIFICATE",
        mime_type="application/pdf",
        file_size_bytes=128,
        issuer="Test laboratory",
        uploaded_by=buyer.id,
    )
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
        missing_information=["Laboratory verification remains incomplete."],
    )
    db.add_all([evidence, match])
    db.commit()

    data: dict[str, Any] = {
        "db": db,
        "buyer": buyer,
        "outsider": outsider,
        "admin": admin,
        "buyer_business": buyer_business,
        "supplier_business": supplier_business,
        "category": category,
        "passport": passport,
        "requirement": requirement,
        "evidence": evidence,
        "match": match,
    }
    try:
        yield data
    finally:
        db.rollback()
        db.execute(delete(AuditLog).where(AuditLog.actor_id.in_([buyer.id, outsider.id, admin.id])))
        db.execute(delete(Report).where(Report.reporter_id == buyer.id))
        db.execute(delete(Match).where(Match.id == match.id))
        db.execute(delete(BuyerRequirement).where(BuyerRequirement.id == requirement.id))
        db.execute(delete(MaterialEvidence).where(MaterialEvidence.id == evidence.id))
        db.execute(delete(MaterialPassport).where(MaterialPassport.id == passport.id))
        db.execute(
            delete(BusinessMember).where(
                BusinessMember.business_id.in_([buyer_business.id, supplier_business.id])
            )
        )
        db.execute(
            delete(Business).where(Business.id.in_([buyer_business.id, supplier_business.id]))
        )
        db.execute(delete(MaterialCategory).where(MaterialCategory.id == category.id))
        db.execute(delete(User).where(User.id.in_([buyer.id, outsider.id, admin.id])))
        db.commit()
        db.close()


@pytest.fixture
def client() -> Iterator[TestClient]:
    previous_overrides = app.dependency_overrides.copy()
    app.dependency_overrides.clear()
    try:
        with TestClient(app, raise_server_exceptions=False) as test_client:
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


def assert_error_envelope(response, status_code: int, code: str) -> None:
    assert response.status_code == status_code
    body = response.json()
    assert body["success"] is False
    assert set(body) == {"success", "error"}
    assert body["error"]["code"] == code
    assert isinstance(body["error"]["message"], str)


def test_report_lifecycle_is_admin_only_and_audited(
    client: TestClient,
    moderation_data: dict[str, Any],
) -> None:
    data = moderation_data
    buyer = data["buyer"]
    admin = data["admin"]
    passport = data["passport"]

    with authenticated_as(buyer):
        created = client.post(
            "/api/v1/reports",
            json={
                "resource_type": ReportResourceType.MATERIAL_PASSPORT.value,
                "resource_id": str(passport.id),
                "reason": "Misleading listing",
                "details": "The advertised material differs from the description.",
            },
        )
        missing_target = client.post(
            "/api/v1/reports",
            json={
                "resource_type": ReportResourceType.MATERIAL_PASSPORT.value,
                "resource_id": str(uuid4()),
                "reason": "Target no longer exists",
            },
        )
        denied_list = client.get("/api/v1/admin/reports")
        denied_audit = client.get("/api/v1/admin/audit-logs")

    assert created.status_code == 201
    assert created.json()["data"]["status"] == ReportStatus.OPEN.value
    assert set(created.json()["data"]) == {"report_id", "status"}
    assert_error_envelope(missing_target, 404, "NOT_FOUND")
    assert_error_envelope(denied_list, 403, "PERMISSION_DENIED")
    assert_error_envelope(denied_audit, 403, "PERMISSION_DENIED")
    report_id = created.json()["data"]["report_id"]

    with authenticated_as(admin):
        invalid_direct_resolution = client.patch(
            f"/api/v1/admin/reports/{report_id}",
            json={
                "status": ReportStatus.RESOLVED_ACTION_TAKEN.value,
                "resolution_note": "Reviewed and actioned.",
            },
        )
        started = client.patch(
            f"/api/v1/admin/reports/{report_id}",
            json={
                "status": ReportStatus.UNDER_REVIEW.value,
                "resolution_note": "Review started.",
            },
        )
        resolved = client.patch(
            f"/api/v1/admin/reports/{report_id}",
            json={
                "status": ReportStatus.RESOLVED_ACTION_TAKEN.value,
                "resolution_note": "The listing was suspended.",
            },
        )
        attempted_reopen = client.patch(
            f"/api/v1/admin/reports/{report_id}",
            json={
                "status": ReportStatus.UNDER_REVIEW.value,
                "resolution_note": "Attempt to reopen.",
            },
        )
        listed = client.get("/api/v1/admin/reports?status=RESOLVED_ACTION_TAKEN")

    assert_error_envelope(invalid_direct_resolution, 409, "CONFLICT")
    assert started.status_code == 200
    assert resolved.status_code == 200
    assert resolved.json()["data"]["resolution_note"] == "The listing was suspended."
    assert_error_envelope(attempted_reopen, 409, "CONFLICT")
    assert listed.status_code == 200
    assert listed.json()["data"]["total"] == 1
    assert listed.json()["data"]["items"][0]["report_id"] == report_id

    db = data["db"]
    report = db.get(Report, report_id)
    assert report is not None
    assert report.status == ReportStatus.RESOLVED_ACTION_TAKEN.value
    assert report.reviewed_by == admin.id
    assert (
        db.scalar(
            select(AuditLog.id).where(
                AuditLog.resource_type == "REPORT",
                AuditLog.resource_id == report.id,
                AuditLog.action == "MODERATION_REPORT_STATUS_CHANGED",
            )
        )
        is not None
    )


def test_business_verification_requires_admin_reason_and_records_audit(
    client: TestClient,
    moderation_data: dict[str, Any],
) -> None:
    data = moderation_data
    buyer = data["buyer"]
    admin = data["admin"]
    business = data["supplier_business"]
    url = f"/api/v1/admin/businesses/{business.id}/verify"

    with authenticated_as(buyer):
        denied = client.patch(
            url,
            json={"decision": BusinessVerificationStatus.ACTIVE.value, "reason": "Approved"},
        )
        missing_reason = client.patch(
            url,
            json={"decision": BusinessVerificationStatus.ACTIVE.value},
        )
        denied_audit = client.get("/api/v1/admin/audit-logs")
    with authenticated_as(admin):
        invalid_pending_decision = client.patch(
            url,
            json={
                "decision": BusinessVerificationStatus.PENDING_VERIFICATION.value,
                "reason": "Pending is not a decision.",
            },
        )
        updated = client.patch(
            url,
            json={
                "decision": BusinessVerificationStatus.SUSPENDED.value,
                "reason": "Required evidence is invalid.",
            },
        )
        no_change = client.patch(
            url,
            json={
                "decision": BusinessVerificationStatus.SUSPENDED.value,
                "reason": "Same decision.",
            },
        )
        audit_page = client.get(
            f"/api/v1/admin/audit-logs?resource_type=BUSINESS"
            f"&organisation_id={business.id}&page=1&page_size=5"
        )

    assert_error_envelope(denied, 403, "PERMISSION_DENIED")
    assert_error_envelope(missing_reason, 422, "VALIDATION_ERROR")
    assert_error_envelope(denied_audit, 403, "PERMISSION_DENIED")
    assert_error_envelope(invalid_pending_decision, 422, "VALIDATION_ERROR")
    assert updated.status_code == 200
    assert (
        updated.json()["data"]["verification_status"] == BusinessVerificationStatus.SUSPENDED.value
    )
    assert_error_envelope(no_change, 409, "CONFLICT")
    assert audit_page.status_code == 200
    entries = audit_page.json()["data"]["items"]
    assert any(entry["action"] == "BUSINESS_VERIFICATION_CHANGED" for entry in entries)
    assert any(
        entry["metadata"]["reason"] == "Required evidence is invalid."
        for entry in entries
        if entry["action"] == "BUSINESS_VERIFICATION_CHANGED"
    )


def test_category_administration_is_restricted_and_audited(
    client: TestClient,
    moderation_data: dict[str, Any],
) -> None:
    data = moderation_data
    buyer = data["buyer"]
    admin = data["admin"]
    category_code = f"ADMIN_TEST_{uuid4().hex[:12].upper()}"

    with authenticated_as(buyer):
        denied = client.post(
            "/api/v1/admin/categories",
            json={"code": category_code, "label": "Admin Test Category"},
        )
    with authenticated_as(admin):
        invalid_parent = client.post(
            "/api/v1/admin/categories",
            json={
                "code": category_code,
                "label": "Admin Test Category",
                "parent_id": str(uuid4()),
            },
        )
        created = client.post(
            "/api/v1/admin/categories",
            json={
                "code": category_code,
                "label": "Admin Test Category",
                "description": "Managed category",
            },
        )
        duplicate = client.post(
            "/api/v1/admin/categories",
            json={"code": category_code, "label": "Duplicate Category"},
        )
        updated = client.patch(
            f"/api/v1/admin/categories/{category_code}",
            json={"label": "Updated Test Category", "is_active": False},
        )
        empty_update = client.patch(
            f"/api/v1/admin/categories/{category_code}",
            json={},
        )

    assert_error_envelope(denied, 403, "PERMISSION_DENIED")
    assert_error_envelope(invalid_parent, 422, "VALIDATION_ERROR")
    assert created.status_code == 201
    assert_error_envelope(duplicate, 409, "CONFLICT")
    assert updated.status_code == 200
    assert updated.json()["data"]["is_active"] is False
    assert_error_envelope(empty_update, 422, "VALIDATION_ERROR")
    category_id = created.json()["data"]["id"]
    db = data["db"]
    assert (
        db.scalar(
            select(AuditLog.id).where(
                AuditLog.resource_type == "MATERIAL_CATEGORY",
                AuditLog.resource_id == category_id,
                AuditLog.action == "MATERIAL_CATEGORY_UPDATED",
            )
        )
        is not None
    )
    db.execute(delete(MaterialCategory).where(MaterialCategory.id == category_id))
    db.commit()


def test_material_suspension_hides_listing_and_blocks_new_enquiries(
    client: TestClient,
    moderation_data: dict[str, Any],
) -> None:
    data = moderation_data
    buyer = data["buyer"]
    outsider = data["outsider"]
    admin = data["admin"]
    passport = data["passport"]
    match = data["match"]
    url = f"/api/v1/admin/materials/{passport.id}/suspend"

    with authenticated_as(buyer):
        denied = client.post(url, json={"reason": "Misleading material"})
    with authenticated_as(admin):
        suspended = client.post(url, json={"reason": "Listing evidence was misleading."})
        duplicate = client.post(url, json={"reason": "Duplicate suspension"})
        detail = client.get(f"/api/v1/materials/{passport.id}")
    with authenticated_as(outsider):
        listing = client.get("/api/v1/materials")
    with authenticated_as(buyer):
        enquiry = client.post(
            "/api/v1/enquiries",
            json={
                "match_id": str(match.id),
                "requested_quantity": "10",
                "quantity_unit": QuantityUnit.KG.value,
                "currency": "LKR",
            },
        )

    assert_error_envelope(denied, 403, "PERMISSION_DENIED")
    assert suspended.status_code == 200
    assert suspended.json()["data"]["listing_status"] == ListingStatus.SUSPENDED.value
    assert_error_envelope(duplicate, 409, "CONFLICT")
    assert detail.status_code == 200
    assert "private/" not in detail.text
    assert all(item["passport_id"] != str(passport.id) for item in listing.json()["data"]["items"])
    assert_error_envelope(enquiry, 409, "MATCH_NOT_ELIGIBLE")

    db = data["db"]
    assert (
        db.scalar(
            select(AuditLog.id).where(
                AuditLog.resource_type == "MATERIAL_PASSPORT",
                AuditLog.resource_id == passport.id,
                AuditLog.action == "MATERIAL_LISTING_SUSPENDED",
            )
        )
        is not None
    )


def test_admin_audit_write_failure_rolls_back_business_decision(
    client: TestClient,
    moderation_data: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.services import moderation_service

    admin = moderation_data["admin"]
    business = moderation_data["supplier_business"]

    def fail_audit(*_: object, **__: object) -> None:
        raise SQLAlchemyError("injected audit failure")

    monkeypatch.setattr(moderation_service, "write_audit_event", fail_audit)
    with authenticated_as(admin):
        response = client.patch(
            f"/api/v1/admin/businesses/{business.id}/verify",
            json={
                "decision": BusinessVerificationStatus.SUSPENDED.value,
                "reason": "Test rollback.",
            },
        )

    assert_error_envelope(response, 500, "INTERNAL_SERVER_ERROR")
    db = moderation_data["db"]
    db.refresh(business)
    assert business.verification_status == BusinessVerificationStatus.ACTIVE.value
