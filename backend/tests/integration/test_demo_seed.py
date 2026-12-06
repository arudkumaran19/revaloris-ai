"""PostgreSQL integration tests verifying idempotent synthetic demo seeding."""

from __future__ import annotations

from uuid import uuid4

from sqlalchemy import func, select

from app.database.demo_seed import cleanup_seeded_demo_data, seed_demo_data
from app.database.enums import ImpactVerificationStatus
from app.database.session import SessionLocal
from app.models.impact_record import ImpactRecord
from app.models.material_passport import MaterialPassport


def test_seed_demo_data_is_idempotent_and_uses_synthetic_labels() -> None:
    db = SessionLocal()
    prefix = f"seedtest-{uuid4().hex[:8]}"
    first_summary = None
    try:
        first_summary = seed_demo_data(db, prefix=prefix)
        second_summary = seed_demo_data(db, prefix=prefix)

        assert second_summary.categories_count == first_summary.categories_count == 6
        assert second_summary.created_category_ids == ()
        assert second_summary.created_profile_ids == ()
        assert first_summary.passports_count == 4
        assert first_summary.exchanges_count == 1
        assert first_summary.impact_records_count == 1

        rice_husk_count = db.scalar(
            select(func.count(MaterialPassport.id)).where(
                MaterialPassport.material_name == "[SYNTHETIC DEMO] Rice Husk"
            )
        )
        assert rice_husk_count is not None and rice_husk_count >= 1

        impact = db.scalar(
            select(ImpactRecord).where(
                ImpactRecord.evidence_reference == "synthetic-demo-exchange-record"
            )
        )
        assert impact is not None
        assert impact.verification_status == ImpactVerificationStatus.EXCHANGE_RECORDED.value
    finally:
        db.rollback()
        cleanup_seeded_demo_data(db, prefix=prefix, summary=first_summary)
        db.close()
