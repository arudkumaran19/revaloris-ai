"""PostgreSQL-backed integration tests for material evidence upload and signed URL download."""

from __future__ import annotations

from collections.abc import Iterator
from decimal import Decimal
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, select

from app.database.enums import (
    AvailabilityFrequency,
    BusinessType,
    BusinessVerificationStatus,
    EvidenceType,
    LabVerificationStatus,
    ListingStatus,
    MembershipRole,
    MembershipStatus,
    PlatformRole,
    QuantityUnit,
    UserStatus,
    VerificationRequestStatus,
    VerificationStatus,
)
from app.database.session import SessionLocal
from app.main import app
from app.models.audit_log import AuditLog
from app.models.business import Business
from app.models.business_member import BusinessMember
from app.models.lab_profile import LabProfile
from app.models.material_category import MaterialCategory
from app.models.material_evidence import MaterialEvidence
from app.models.material_passport import MaterialPassport
from app.models.user import User
from app.models.verification_request import VerificationRequest
from app.security.current_user import get_current_user
from app.services.storage_service import get_storage_client


class InMemoryStorageClient:
    """Fake private object store recording uploads and signed URL requests."""

    def __init__(self) -> None:
        self.objects: dict[str, tuple[bytes, str]] = {}
        self.signed_requests: list[tuple[str, int]] = []

    def upload_object(
        self,
        *,
        object_path: str,
        content: bytes,
        content_type: str,
    ) -> None:
        self.objects[object_path] = (content, content_type)

    def create_signed_url(
        self,
        *,
        object_path: str,
        expires_in_seconds: int,
    ) -> str:
        self.signed_requests.append((object_path, expires_in_seconds))
        return (
            f"https://example.supabase.co/storage/v1/object/sign/revaloris-evidence-private/"
            f"{object_path}?token=fake-signed-token&expires={expires_in_seconds}"
        )

    def delete_object(self, *, object_path: str) -> None:
        self.objects.pop(object_path, None)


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
def evidence_seed_data():
    db = SessionLocal()
    suffix = uuid4().hex

    supplier = User(
        auth_uid=f"ev-sup-{suffix}",
        email=f"ev-sup-{suffix}@example.com",
        full_name="Evidence Supplier",
        status=UserStatus.ACTIVE.value,
    )
    buyer = User(
        auth_uid=f"ev-buy-{suffix}",
        email=f"ev-buy-{suffix}@example.com",
        full_name="Evidence Buyer",
        status=UserStatus.ACTIVE.value,
    )
    lab_user = User(
        auth_uid=f"ev-lab-{suffix}",
        email=f"ev-lab-{suffix}@example.com",
        full_name="Assigned Lab Technician",
        status=UserStatus.ACTIVE.value,
    )
    admin = User(
        auth_uid=f"ev-adm-{suffix}",
        email=f"ev-adm-{suffix}@example.com",
        full_name="Evidence Admin",
        platform_role=PlatformRole.ADMIN.value,
        status=UserStatus.ACTIVE.value,
    )
    db.add_all([supplier, buyer, lab_user, admin])
    db.flush()

    supplier_business = Business(
        legal_name=f"Evidence Supplier {suffix[:8]}",
        business_type=BusinessType.SUPPLIER.value,
        business_roles=[MembershipRole.SUPPLIER.value],
        registration_number=f"EV-S-{suffix[:8]}",
        address="Anuradhapura Industrial Park",
        district="Anuradhapura",
        contact_email=f"ev-sb-{suffix}@example.com",
        contact_number="+94252220001",
        representative_name="Supplier Rep",
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    buyer_business = Business(
        legal_name=f"Evidence Buyer {suffix[:8]}",
        business_type=BusinessType.BUYER.value,
        business_roles=[MembershipRole.BUYER.value],
        registration_number=f"EV-B-{suffix[:8]}",
        address="Colombo Dockyard",
        district="Colombo",
        contact_email=f"ev-bb-{suffix}@example.com",
        contact_number="+94112220002",
        representative_name="Buyer Rep",
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    lab_business = Business(
        legal_name=f"Evidence Lab {suffix[:8]}",
        business_type=BusinessType.LABORATORY.value,
        business_roles=[MembershipRole.LABORATORY.value],
        registration_number=f"EV-L-{suffix[:8]}",
        address="Peradeniya Lab Quarter",
        district="Kandy",
        contact_email=f"ev-lb-{suffix}@example.com",
        contact_number="+94812220003",
        representative_name="Lab Director",
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    category = MaterialCategory(
        code=f"EV_{suffix[:8].upper()}",
        label=f"Evidence Test Biomass {suffix[:8]}",
        is_active=True,
    )
    db.add_all([supplier_business, buyer_business, lab_business, category])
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
                business_id=lab_business.id,
                user_id=lab_user.id,
                role=MembershipRole.LABORATORY.value,
                status=MembershipStatus.ACTIVE.value,
            ),
        ]
    )
    db.flush()

    lab_profile = LabProfile(
        business_id=lab_business.id,
        accreditation_reference=f"ISO-17025-{suffix[:6]}",
        approved_scope=[{"test": "moisture_content", "standard": "ASTM D4442"}],
        verification_status=LabVerificationStatus.APPROVED.value,
    )
    passport = MaterialPassport(
        supplier_business_id=supplier_business.id,
        category_id=category.id,
        material_name="Rice Husk",
        source_process="Milling",
        description="Draft rice husk batch ready for supporting evidence upload.",
        available_quantity=Decimal("800"),
        quantity_unit=QuantityUnit.KG.value,
        availability_frequency=AvailabilityFrequency.WEEKLY.value,
        location="Anuradhapura",
        district="Anuradhapura",
        listing_status=ListingStatus.DRAFT.value,
        verification_status=VerificationStatus.SUPPLIER_DECLARED.value,
    )
    db.add_all([lab_profile, passport])
    db.flush()

    verification_request = VerificationRequest(
        passport_id=passport.id,
        lab_id=lab_profile.id,
        requested_by=supplier.id,
        requested_tests=["moisture_content"],
        status=VerificationRequestStatus.ASSIGNED.value,
    )
    db.add(verification_request)
    db.commit()

    payload = {
        "db": db,
        "supplier": supplier,
        "buyer": buyer,
        "lab_user": lab_user,
        "admin": admin,
        "supplier_business": supplier_business,
        "buyer_business": buyer_business,
        "lab_business": lab_business,
        "lab_profile": lab_profile,
        "category": category,
        "passport": passport,
        "verification_request": verification_request,
    }
    try:
        yield payload
    finally:
        db.rollback()
        db.execute(
            delete(AuditLog).where(
                AuditLog.actor_id.in_([supplier.id, buyer.id, lab_user.id, admin.id])
            )
        )
        db.execute(
            delete(VerificationRequest).where(VerificationRequest.id == verification_request.id)
        )
        db.execute(delete(MaterialEvidence).where(MaterialEvidence.passport_id == passport.id))
        db.execute(delete(MaterialPassport).where(MaterialPassport.id == passport.id))
        db.execute(delete(LabProfile).where(LabProfile.id == lab_profile.id))
        db.execute(
            delete(BusinessMember).where(
                BusinessMember.business_id.in_(
                    [supplier_business.id, buyer_business.id, lab_business.id]
                )
            )
        )
        db.execute(
            delete(Business).where(
                Business.id.in_([supplier_business.id, buyer_business.id, lab_business.id])
            )
        )
        db.execute(delete(User).where(User.id.in_([supplier.id, buyer.id, lab_user.id, admin.id])))
        db.delete(category)
        db.commit()
        db.close()


def test_supplier_uploads_pdf_evidence_and_authorised_roles_get_signed_urls(
    client: TestClient,
    evidence_seed_data,
) -> None:
    storage = InMemoryStorageClient()
    app.dependency_overrides[get_storage_client] = lambda: storage
    app.dependency_overrides[get_current_user] = lambda: evidence_seed_data["supplier"]

    passport_id = evidence_seed_data["passport"].id
    pdf_bytes = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF"
    upload_res = client.post(
        f"/api/v1/materials/{passport_id}/evidence",
        data={
            "evidence_type": EvidenceType.LAB_CERTIFICATE.value,
            "issuer": "Industrial Technology Institute",
        },
        files={"file": ("../../../secret-certificate.pdf", pdf_bytes, "application/pdf")},
    )
    assert upload_res.status_code == 200
    body = upload_res.json()
    assert body["success"] is True
    ev_data = body["data"]
    assert "file_path" not in ev_data
    assert ev_data["evidence_type"] == EvidenceType.LAB_CERTIFICATE.value
    assert ev_data["mime_type"] == "application/pdf"
    assert ev_data["file_size_bytes"] == len(pdf_bytes)
    assert ev_data["issuer"] == "Industrial Technology Institute"
    assert len(storage.objects) == 1
    stored_key = next(iter(storage.objects))
    assert "secret-certificate" not in stored_key
    assert ".." not in stored_key
    assert stored_key.endswith(".pdf")

    db = evidence_seed_data["db"]
    db.expire_all()
    refreshed_passport = db.scalar(
        select(MaterialPassport).where(MaterialPassport.id == passport_id)
    )
    assert refreshed_passport is not None
    assert refreshed_passport.verification_status == VerificationStatus.EVIDENCE_ATTACHED.value

    evidence_id = ev_data["evidence_id"]

    # Owning supplier can download while passport is still DRAFT
    sup_dl = client.get(f"/api/v1/evidence/{evidence_id}/download-url")
    assert sup_dl.status_code == 200
    assert sup_dl.json()["data"]["download_url"].startswith("https://")
    assert sup_dl.json()["data"]["expires_in_seconds"] == 300

    # Assigned lab reviewer can inspect private evidence
    app.dependency_overrides[get_current_user] = lambda: evidence_seed_data["lab_user"]
    lab_dl = client.get(f"/api/v1/evidence/{evidence_id}/download-url")
    assert lab_dl.status_code == 200

    # Buyer is forbidden while listing is DRAFT, allowed once PUBLISHED
    app.dependency_overrides[get_current_user] = lambda: evidence_seed_data["buyer"]
    draft_buyer_dl = client.get(f"/api/v1/evidence/{evidence_id}/download-url")
    assert draft_buyer_dl.status_code == 403

    refreshed_passport.listing_status = ListingStatus.PUBLISHED.value
    db.commit()
    pub_buyer_dl = client.get(f"/api/v1/evidence/{evidence_id}/download-url")
    assert pub_buyer_dl.status_code == 200

    # Admin can always obtain signed URL
    app.dependency_overrides[get_current_user] = lambda: evidence_seed_data["admin"]
    admin_dl = client.get(f"/api/v1/evidence/{evidence_id}/download-url")
    assert admin_dl.status_code == 200
