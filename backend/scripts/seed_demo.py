"""CLI entrypoint to seed idempotent synthetic demo records."""

from __future__ import annotations

from app.database.demo_seed import seed_demo_data
from app.database.session import SessionLocal


def main() -> None:
    db = SessionLocal()
    try:
        summary = seed_demo_data(db)
        print(
            "Seeded synthetic demo records: "
            f"categories={summary.categories_count}, "
            f"profiles={summary.application_profiles_count}, "
            f"passports={summary.passports_count}, "
            f"requirements={summary.requirements_count}, "
            f"matches={summary.matches_count}, "
            f"exchanges={summary.exchanges_count}, "
            f"impact_records={summary.impact_records_count}"
        )
    finally:
        db.close()


if __name__ == "__main__":
    main()
