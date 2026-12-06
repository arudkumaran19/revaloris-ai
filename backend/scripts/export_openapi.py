"""Export the deterministic OpenAPI contract from the registered FastAPI app."""

from __future__ import annotations

import json
import os
from pathlib import Path


def main() -> None:
    os.environ.setdefault("APP_ENV", "test")
    os.environ.setdefault(
        "DATABASE_URL",
        "postgresql+psycopg://postgres:postgres@127.0.0.1:5432/revaloris_test",
    )
    from app.main import app

    repo_root = Path(__file__).resolve().parents[2]
    target = repo_root / "contracts" / "openapi.json"
    schema = app.openapi()
    target.write_text(json.dumps(schema, indent=2) + "\n", encoding="utf-8")
    print(f"Exported OpenAPI contract to {target}")


if __name__ == "__main__":
    main()
