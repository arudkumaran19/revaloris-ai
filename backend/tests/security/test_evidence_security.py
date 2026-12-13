"""Security tests for private evidence upload validation and cross-tenant isolation."""

from __future__ import annotations

from collections.abc import Iterator
from decimal import Decimal
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete

from app.core.config import settings
from app.database.enums import (
    AvailabilityFrequency,
    BusinessType,
    BusinessVerificationStatus,
    EvidenceType,
    ListingStatus,
    MembershipRole,
    MembershipStatus,
    QuantityUnit,
    UserStatus,
    VerificationStatus,
)
from app.database.session import SessionLocal
from app.main import app
from app.models.audit_log import AuditLog
from app.models.business import Business
from app.models.business_member import BusinessMember
from app.models.material_category import MaterialCategory
from app.models.material_evidence import MaterialEvidence
from app.models.material_passport import MaterialPassport
from app.models.user import User
from app.security.current_user import get_current_user
from app.services.storage_service import get_storage_client


class _RecorderStorageClient:
    def __init__(self) -> None:
        self.uploads: list[str] = []

    def upload_object(
        self,
        *,
        object_path: str,
        content: bytes,
        content_type: str,
    ) -> None:
        _ = (content, content_type)
        self.uploads.append(object_path)

    def create_signed_url(
        self,
        *,
        object_path: str,
        expires_in_seconds: int,
    ) -> str:
        return f"https://example.supabase.co/signed/{object_path}?exp={expires_in_seconds}"

    def delete_object(self, *, object_path: str) -> None:
        if object_path in self.uploads:
            self.uploads.remove(object_path)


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
def evidence_security_data():
    db = SessionLocal()
    suffix = uuid4().hex

    owner = User(
        auth_uid=f"evsec-own-{suffix}",
        email=f"evsec-own-{suffix}@example.com",
        full_name="Owner Supplier",
        status=UserStatus.ACTIVE.value,
    )
    intruder = User(
        auth_uid=f"evsec-int-{suffix}",
        email=f"evsec-int-{suffix}@example.com",
        full_name="Other Supplier Intruder",
        status=UserStatus.ACTIVE.value,
    )
    db.add_all([owner, intruder])
    db.flush()

    owner_biz = Business(
        legal_name=f"SecOwner Mill {suffix[:8]}",
        business_type=BusinessType.SUPPLIER.value,
        business_roles=[MembershipRole.SUPPLIER.value],
        registration_number=f"EVSEC-O-{suffix[:8]}",
        address="Kurunegala",
        district="Kurunegala",
        contact_email=f"evsec-ob-{suffix}@example.com",
        contact_number="+94372220010",
        representative_name="Owner Rep",
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    other_biz = Business(
        legal_name=f"SecOther Mill {suffix[:8]}",
        business_type=BusinessType.SUPPLIER.value,
        business_roles=[MembershipRole.SUPPLIER.value],
        registration_number=f"EVSEC-I-{suffix[:8]}",
        address="Kandy",
        district="Kandy",
        contact_email=f"evsec-ib-{suffix}@example.com",
        contact_number="+94812220011",
        representative_name="Intruder Rep",
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    category = MaterialCategory(
        code=f"EVSEC_{suffix[:8].upper()}",
        label=f"Sec Category {suffix[:8]}",
        is_active=True,
    )
    db.add_all([owner_biz, other_biz, category])
    db.flush()

    db.add_all(
        [
            BusinessMember(
                business_id=owner_biz.id,
                user_id=owner.id,
                role=MembershipRole.SUPPLIER.value,
                status=MembershipStatus.ACTIVE.value,
            ),
            BusinessMember(
                business_id=other_biz.id,
                user_id=intruder.id,
                role=MembershipRole.SUPPLIER.value,
                status=MembershipStatus.ACTIVE.value,
            ),
        ]
    )
    db.flush()

    passport = MaterialPassport(
        supplier_business_id=owner_biz.id,
        category_id=category.id,
        material_name="Coconut Coir Residue",
        source_process="Decortication",
        description="Private draft batch.",
        available_quantity=Decimal("500"),
        quantity_unit=QuantityUnit.KG.value,
        availability_frequency=AvailabilityFrequency.WEEKLY.value,
        location="Kurunegala",
        district="Kurunegala",
        listing_status=ListingStatus.DRAFT.value,
        verification_status=VerificationStatus.SUPPLIER_DECLARED.value,
    )
    db.add(passport)
    db.flush()

    existing_evidence = MaterialEvidence(
        passport_id=passport.id,
        file_path=f"{owner_biz.id}/{passport.id}/seed-doc.pdf",
        evidence_type=EvidenceType.SAFETY_DATA_INFO.value,
        mime_type="application/pdf",
        file_size_bytes=512,
        issuer="Owner Mill",
        uploaded_by=owner.id,
    )
    db.add(existing_evidence)
    db.commit()

    payload = {
        "owner": owner,
        "intruder": intruder,
        "owner_biz": owner_biz,
        "other_biz": other_biz,
        "category": category,
        "passport": passport,
        "existing_evidence": existing_evidence,
    }
    try:
        yield payload
    finally:
        db.rollback()
        db.execute(delete(AuditLog).where(AuditLog.actor_id.in_([owner.id, intruder.id])))
        db.execute(delete(MaterialEvidence).where(MaterialEvidence.passport_id == passport.id))
        db.execute(delete(MaterialPassport).where(MaterialPassport.id == passport.id))
        db.execute(
            delete(BusinessMember).where(
                BusinessMember.business_id.in_([owner_biz.id, other_biz.id])
            )
        )
        db.execute(delete(Business).where(Business.id.in_([owner_biz.id, other_biz.id])))
        db.execute(delete(User).where(User.id.in_([owner.id, intruder.id])))
        db.delete(category)
        db.commit()
        db.close()


def test_evidence_routes_require_authentication(client: TestClient) -> None:
    app.dependency_overrides.pop(get_current_user, None)
    unauth_dl = client.get(f"/api/v1/evidence/{uuid4()}/download-url")
    assert unauth_dl.status_code == 401
    unauth_up = client.post(
        f"/api/v1/materials/{uuid4()}/evidence",
        data={"evidence_type": EvidenceType.LAB_CERTIFICATE.value},
        files={"file": ("doc.pdf", b"%PDF-1.4\n", "application/pdf")},
    )
    assert unauth_up.status_code == 401


def test_evidence_upload_rejects_disallowed_mime_spoofing_and_oversized_payloads(
    client: TestClient,
    evidence_security_data,
) -> None:
    storage = _RecorderStorageClient()
    app.dependency_overrides[get_storage_client] = lambda: storage
    app.dependency_overrides[get_current_user] = lambda: evidence_security_data["owner"]

    passport_id = evidence_security_data["passport"].id

    # Disallowed MIME type (executable / SVG / HTML)
    bad_mime = client.post(
        f"/api/v1/materials/{passport_id}/evidence",
        data={"evidence_type": EvidenceType.LAB_CERTIFICATE.value},
        files={"file": ("payload.svg", b"<svg onload=alert(1)/>", "image/svg+xml")},
    )
    assert bad_mime.status_code == 415
    assert bad_mime.json()["error"]["code"] == "UNSUPPORTED_MEDIA_TYPE"

    # Magic-byte spoofing: claims application/pdf, contains PE/HTML bytes
    spoofed_pdf = client.post(
        f"/api/v1/materials/{passport_id}/evidence",
        data={"evidence_type": EvidenceType.LAB_CERTIFICATE.value},
        files={"file": ("evil.pdf", b"<html><script>alert(1)</script></html>", "application/pdf")},
    )
    assert spoofed_pdf.status_code == 415
    assert spoofed_pdf.json()["error"]["code"] == "UNSUPPORTED_MEDIA_TYPE"

    # Oversized upload (> 10 MB)
    oversized = b"%PDF-" + (b"0" * settings.max_upload_size_bytes)
    too_large = client.post(
        f"/api/v1/materials/{passport_id}/evidence",
        data={"evidence_type": EvidenceType.LAB_CERTIFICATE.value},
        files={"file": ("huge.pdf", oversized, "application/pdf")},
    )
    assert too_large.status_code == 413
    assert too_large.json()["error"]["code"] == "FILE_TOO_LARGE"
    assert storage.uploads == []


def test_cross_tenant_supplier_cannot_upload_or_sign_evidence(
    client: TestClient,
    evidence_security_data,
) -> None:
    storage = _RecorderStorageClient()
    app.dependency_overrides[get_storage_client] = lambda: storage
    app.dependency_overrides[get_current_user] = lambda: evidence_security_data["intruder"]

    passport_id = evidence_security_data["passport"].id
    evidence_id = evidence_security_data["existing_evidence"].id

    upload_res = client.post(
        f"/api/v1/materials/{passport_id}/evidence",
        data={"evidence_type": EvidenceType.PROCESS_PHOTO.value},
        files={"file": ("photo.png", b"\x89PNG\r\n\x1a\nfake-png-body", "image/png")},
    )
    assert upload_res.status_code == 403
    assert upload_res.json()["error"]["code"] == "PERMISSION_DENIED"

    download_res = client.get(f"/api/v1/evidence/{evidence_id}/download-url")
    assert download_res.status_code == 403
    assert download_res.json()["error"]["code"] == "PERMISSION_DENIED"
    assert storage.uploads == []
