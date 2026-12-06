"""Authorization and lifecycle checks for laboratory verification services."""

from unittest.mock import MagicMock
from uuid import uuid4

import pytest
from fastapi import HTTPException

from app.database.enums import LabVerificationStatus
from app.schemas.lab import LabProfileCreateRequest
from app.services.lab_verification_service import (
    _get_assigned_request,
    create_lab_profile,
    verify_lab_profile,
)


def test_lab_profile_creation_requires_an_active_laboratory_membership() -> None:
    db = MagicMock()
    db.scalars.return_value.all.return_value = []
    user = MagicMock()
    user.id = uuid4()
    request = LabProfileCreateRequest(
        approved_scope=[
            {
                "attribute_name": "Moisture",
                "methods": ["Oven dry"],
                "category_codes": ["RICE_HUSK"],
            }
        ]
    )

    with pytest.raises(HTTPException) as exc_info:
        create_lab_profile(db, user, request)

    assert exc_info.value.status_code == 403
    db.commit.assert_not_called()


def test_lab_profile_approval_requires_platform_admin() -> None:
    db = MagicMock()
    user = MagicMock()
    user.platform_role = None

    with pytest.raises(HTTPException) as exc_info:
        verify_lab_profile(
            db,
            user,
            uuid4(),
            MagicMock(verification_status=LabVerificationStatus.APPROVED, reason="Verified"),
        )

    assert exc_info.value.status_code == 403
    db.scalar.assert_not_called()


def test_assigned_lab_must_have_active_membership_to_access_request() -> None:
    request = MagicMock()
    request.id = uuid4()
    request.lab_id = uuid4()
    profile = MagicMock()
    profile.business_id = uuid4()
    profile.verification_status = LabVerificationStatus.APPROVED.value

    db = MagicMock()
    db.scalar.side_effect = [request, profile, None]
    user = MagicMock()
    user.id = uuid4()

    with pytest.raises(HTTPException) as exc_info:
        _get_assigned_request(db, user, request.id)

    assert exc_info.value.status_code == 404
    assert db.scalar.call_count == 3
