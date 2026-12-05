
"""Security tests for business membership authorization."""

from uuid import uuid4

import pytest
from fastapi import HTTPException

from app.database.enums import MembershipRole, MembershipStatus
from app.models.business_member import BusinessMember
from app.security.business_access import (
    get_active_business_membership,
    require_business_roles,
)


def test_active_business_member_is_allowed() -> None:
    business_id = uuid4()
    user = type("UserStub", (), {"id": uuid4()})()

    membership = BusinessMember(
        business_id=business_id,
        user_id=user.id,
        role=MembershipRole.SUPPLIER.value,
        status=MembershipStatus.ACTIVE.value,
    )

    db = type(
        "DatabaseStub",
        (),
        {"scalar": lambda self, statement: membership},
    )()

    result = get_active_business_membership(
        business_id=business_id,
        current_user=user,
        db=db,  # type: ignore[arg-type]
    )

    assert result is membership


def test_missing_active_membership_is_denied() -> None:
    user = type("UserStub", (), {"id": uuid4()})()

    db = type(
        "DatabaseStub",
        (),
        {"scalar": lambda self, statement: None},
    )()

    with pytest.raises(HTTPException) as exc_info:
        get_active_business_membership(
            business_id=uuid4(),
            current_user=user,
            db=db,  # type: ignore[arg-type]
        )

    assert exc_info.value.status_code == 403
    assert exc_info.value.detail == "Active business membership required"


def test_supplier_role_is_allowed() -> None:
    membership = type(
        "MembershipStub",
        (),
        {"role": MembershipRole.SUPPLIER.value},
    )()

    dependency = require_business_roles(MembershipRole.SUPPLIER)
    result = dependency(membership)  # type: ignore[arg-type]

    assert result is membership


def test_buyer_role_is_denied_supplier_access() -> None:
    membership = type(
        "MembershipStub",
        (),
        {"role": MembershipRole.BUYER.value},
    )()

    dependency = require_business_roles(MembershipRole.SUPPLIER)

    with pytest.raises(HTTPException) as exc_info:
        dependency(membership)  # type: ignore[arg-type]

    assert exc_info.value.status_code == 403
    assert exc_info.value.detail == (
        "Your business membership does not have the required role"
    )


def test_role_dependency_requires_at_least_one_role() -> None:
    with pytest.raises(ValueError):
        require_business_roles()


@pytest.mark.parametrize(
    "inactive_status",
    [
        MembershipStatus.INVITED,
        MembershipStatus.SUSPENDED,
    ],
)
def test_inactive_membership_statuses_are_excluded(
    inactive_status: MembershipStatus,
) -> None:
    user_id = uuid4()
    business_id = uuid4()
    captured_statements = []

    user = type("UserStub", (), {"id": user_id})()

    class DatabaseStub:
        def scalar(self, statement):
            captured_statements.append(statement)
            return None

    with pytest.raises(HTTPException) as exc_info:
        get_active_business_membership(
            business_id=business_id,
            current_user=user,
            db=DatabaseStub(),  # type: ignore[arg-type]
        )

    assert exc_info.value.status_code == 403
    assert len(captured_statements) == 1

    statement = captured_statements[0]
    compiled = statement.compile()
    parameters = list(compiled.params.values())

    assert user_id in parameters
    assert MembershipStatus.ACTIVE.value in parameters
    assert inactive_status.value not in parameters


def test_multiple_business_roles_are_allowed() -> None:
    membership = type(
        "MembershipStub",
        (),
        {"role": MembershipRole.LABORATORY.value},
    )()

    dependency = require_business_roles(
        MembershipRole.SUPPLIER,
        MembershipRole.LABORATORY,
    )

    assert dependency(membership) is membership
