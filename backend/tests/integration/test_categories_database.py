"""PostgreSQL integration tests for material categories."""

from uuid import uuid4

from app.database.session import SessionLocal
from app.models.material_category import MaterialCategory
from app.services.category_service import list_active_categories


def test_list_active_categories_excludes_inactive_records() -> None:
    """Only active categories should be returned from PostgreSQL."""

    with SessionLocal() as db:
        transaction = db.begin()

        try:
            unique_id = uuid4()

            active_category = MaterialCategory(
                code=f"TEST-ACTIVE-{unique_id}",
                label="Active Test Category",
                is_active=True,
            )

            inactive_category = MaterialCategory(
                code=f"TEST-INACTIVE-{unique_id}",
                label="Inactive Test Category",
                is_active=False,
            )

            db.add_all([active_category, inactive_category])
            db.flush()

            result = list_active_categories(db)
            result_ids = {category.id for category in result}

            assert active_category.id in result_ids
            assert inactive_category.id not in result_ids

        finally:
            transaction.rollback()
