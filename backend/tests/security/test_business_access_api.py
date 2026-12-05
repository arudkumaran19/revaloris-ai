"""HTTP-level tests for business authorization."""

from types import SimpleNamespace
from typing import Annotated
from unittest.mock import MagicMock
from uuid import UUID, uuid4

from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

from app.core.exception_handlers import register_exception_handlers
from app.database.enums import MembershipRole
from app.database.session import get_db
from app.models.business_member import BusinessMember
from app.security.business_access import require_business_roles
from app.security.current_user import get_current_user


def create_test_client(
    db: MagicMock,
    user: SimpleNamespace,
) -> TestClient:
    """Create a test API with mocked authentication and database access."""

    test_app = FastAPI()
    register_exception_handlers(test_app)

    test_app.dependency_overrides[get_current_user] = lambda: user
    test_app.dependency_overrides[get_db] = lambda: db

    @test_app.get("/businesses/{business_id}/supplier-area")
    def supplier_area(
        business_id: UUID,
        membership: Annotated[
            BusinessMember,
            Depends(require_business_roles(MembershipRole.SUPPLIER)),
        ],
    ) -> dict[str, str]:
        return {
            "business_id": str(business_id),
            "role": membership.role,
        }

    return TestClient(test_app)


def test_active_supplier_can_access_own_business() -> None:
    business_id = uuid4()
    user = SimpleNamespace(id=uuid4())

    membership = MagicMock()
    membership.role = MembershipRole.SUPPLIER.value

    db = MagicMock()
    db.scalar.return_value = membership

    client = create_test_client(db, user)

    response = client.get(f"/businesses/{business_id}/supplier-area")

    assert response.status_code == 200
    assert response.json() == {
        "business_id": str(business_id),
        "role": "SUPPLIER",
    }


def test_non_member_cannot_access_another_business() -> None:
    business_id = uuid4()
    user = SimpleNamespace(id=uuid4())

    db = MagicMock()
    db.scalar.return_value = None

    client = create_test_client(db, user)

    response = client.get(f"/businesses/{business_id}/supplier-area")

    assert response.status_code == 403
    assert response.json() == {
        "success": False,
        "error": {
            "code": "PERMISSION_DENIED",
            "message": "Active business membership required",
        },
    }


def test_buyer_cannot_access_supplier_only_endpoint() -> None:
    business_id = uuid4()
    user = SimpleNamespace(id=uuid4())

    membership = MagicMock()
    membership.role = MembershipRole.BUYER.value

    db = MagicMock()
    db.scalar.return_value = membership

    client = create_test_client(db, user)

    response = client.get(f"/businesses/{business_id}/supplier-area")

    assert response.status_code == 403
    assert response.json() == {
        "success": False,
        "error": {
            "code": "PERMISSION_DENIED",
            "message": ("Your business membership does not have the required role"),
        },
    }
