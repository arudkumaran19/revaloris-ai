"""Unit tests for Fix 3: evidence storage cleanup on DB rollback and material access."""

from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import uuid4

import pytest
from fastapi import HTTPException

from app.database.enums import EvidenceType, ListingStatus
from app.services import evidence_service, material_service


class _TrackingStorage:
    def __init__(self) -> None:
        self.uploaded: list[str] = []
        self.deleted: list[str] = []

    def upload_object(
        self,
        *,
        object_path: str,
        content: bytes,
        content_type: str,
    ) -> None:
        _ = (content, content_type)
        self.uploaded.append(object_path)

    def create_signed_url(
        self,
        *,
        object_path: str,
        expires_in_seconds: int,
    ) -> str:
        return f"https://example.supabase.co/{object_path}?exp={expires_in_seconds}"

    def delete_object(self, *, object_path: str) -> None:
        self.deleted.append(object_path)


def test_upload_evidence_deletes_orphaned_object_when_db_commit_fails(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    passport_id = uuid4()
    supplier_biz_id = uuid4()
    user = SimpleNamespace(id=uuid4())
    passport = SimpleNamespace(
        id=passport_id,
        supplier_business_id=supplier_biz_id,
        listing_status=ListingStatus.DRAFT.value,
        verification_status="SUPPLIER_DECLARED",
    )

    mock_db = MagicMock()
    mock_db.scalar.return_value = passport
    mock_db.commit.side_effect = RuntimeError("simulated DB failure")

    monkeypatch.setattr(evidence_service, "_is_active_supplier_owner", lambda db, uid, bid: True)
    monkeypatch.setattr(evidence_service, "write_audit_event", lambda *a, **kw: None)

    storage = _TrackingStorage()
    pdf_bytes = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF"

    with pytest.raises(RuntimeError, match="simulated DB failure"):
        evidence_service.upload_material_evidence(
            db=mock_db,
            current_user=user,  # type: ignore[arg-type]
            passport_id=passport_id,
            evidence_type=EvidenceType.LAB_CERTIFICATE,
            issuer="SGS Lab",
            content=pdf_bytes,
            declared_mime_type="application/pdf",
            storage_client=storage,
        )

    mock_db.rollback.assert_called_once()
    assert len(storage.uploaded) == 1
    assert storage.deleted == storage.uploaded


def test_get_material_allows_active_buyer_for_published_and_blocks_draft() -> None:
    passport_id = uuid4()
    buyer_id = uuid4()

    published_material = SimpleNamespace(
        id=passport_id,
        listing_status=ListingStatus.PUBLISHED.value,
    )
    mock_db = MagicMock()
    # scalar sequence:
    # 1. material lookup -> published_material
    # 2. ownership_statement -> None
    # 3. admin_statement -> None
    # 4. active buyer check -> uuid4()
    mock_db.scalar.side_effect = [published_material, None, None, uuid4()]

    result = material_service.get_material(mock_db, buyer_id, passport_id)
    assert result is published_material

    draft_material = SimpleNamespace(
        id=passport_id,
        listing_status=ListingStatus.DRAFT.value,
    )
    mock_db_draft = MagicMock()
    # Not owner, not admin, draft so buyer not allowed, not assigned lab -> 404
    mock_db_draft.scalar.side_effect = [draft_material, None, None, None]

    with pytest.raises(HTTPException) as exc_info:
        material_service.get_material(mock_db_draft, buyer_id, passport_id)
    assert exc_info.value.status_code == 404


def test_get_material_allows_assigned_lab_reviewer() -> None:
    passport_id = uuid4()
    lab_user_id = uuid4()
    draft_material = SimpleNamespace(
        id=passport_id,
        listing_status=ListingStatus.DRAFT.value,
    )
    mock_db = MagicMock()
    # 1. material lookup -> draft_material
    # 2. ownership_statement -> None
    # 3. admin_statement -> None
    # 4. assigned lab reviewer -> uuid4()
    mock_db.scalar.side_effect = [draft_material, None, None, uuid4()]

    result = material_service.get_material(mock_db, lab_user_id, passport_id)
    assert result is draft_material
