
"""PostgreSQL integration tests for business membership authorization."""

from uuid import uuid4

import pytest
from fastapi import HTTPException

from app.database.enums import (
    BusinessType,
    MembershipRole,
    MembershipStatus,
)
from app.database.session import SessionLocal
from app.models.business import Business
from app.models.business_member import BusinessMember
from app.models.user import User
from app.security.business_access import get_active_business_membership


@pytest.mark.parametrize(
    ("membership_status", "should_be_allowed"),
    [
        (MembershipStatus.ACTIVE, True),
        (MembershipStatus.INVITED, False),
        (MembershipStatus.SUSPENDED, False),
    ],
)
def test_database_enforces_active_business_membership(
    membership_status: MembershipStatus,
    should_be_allowed: bool,
) -> None:
    """Verify membership authorization using real PostgreSQL records."""

    with SessionLocal() as db:
        transaction = db.begin()

        try:
            unique_id = uuid4()

            user = User(
                auth_uid=f"test-auth-{unique_id}",
                email=f"test-{unique_id}@example.com",
                full_name="Authorization Test User",
            )

            business = Business(
                legal_name=f"Authorization Test Business {unique_id}",
                registration_number=f"REG-{unique_id}",
                industry_category="Agriculture",
                business_type=BusinessType.HYBRID.value,
                business_roles=[
                    MembershipRole.SUPPLIER.value,
                    MembershipRole.BUYER.value,
                ],
                address="Colombo, Sri Lanka",
                district="Colombo",
                contact_email=f"business-{unique_id}@example.com",
                contact_number="+94112345678",
                representative_name="Test Representative",
            )

            db.add_all([user, business])
            db.flush()

            membership = BusinessMember(
                business_id=business.id,
                user_id=user.id,
                role=MembershipRole.SUPPLIER.value,
                status=membership_status.value,
            )

            db.add(membership)
            db.flush()

            if should_be_allowed:
                result = get_active_business_membership(
                    business_id=business.id,
                    current_user=user,
                    db=db,
                )

                assert result.id == membership.id

            else:
                with pytest.raises(HTTPException) as exc_info:
                    get_active_business_membership(
                        business_id=business.id,
                        current_user=user,
                        db=db,
                    )

                assert exc_info.value.status_code == 403
                assert exc_info.value.detail == (
                    "Active business membership required"
                )

        finally:
            # Always roll back test records.
            transaction.rollback()
