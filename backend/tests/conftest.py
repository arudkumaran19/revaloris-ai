import os
from pathlib import Path

from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError

from database_safety import validate_test_database_url

database_url = os.environ.get("TEST_DATABASE_URL")
database_name = os.environ.get("TEST_DATABASE_NAME")
execution_mode = os.environ.get("TEST_DATABASE_MODE")

if not database_url or not database_name or not execution_mode:
    raise RuntimeError(
        "Set TEST_DATABASE_URL, TEST_DATABASE_NAME, and TEST_DATABASE_MODE "
        "for an isolated test database"
    )

if execution_mode in {"github-runner", "github-container"}:
    if os.environ.get("GITHUB_ACTIONS", "").lower() != "true":
        raise RuntimeError("GitHub test database modes may only run in GitHub Actions")
if execution_mode == "github-container" and (
    os.environ.get("TEST_DATABASE_CONTAINER_JOB", "").lower() != "true"
):
    raise RuntimeError("postgres:5432 requires an explicitly configured container job")
if execution_mode == "github-container" and not Path("/.dockerenv").is_file():
    raise RuntimeError("postgres:5432 is allowed only from inside a container job")

test_database_url = validate_test_database_url(database_url, database_name, execution_mode)

configured_database_url = os.environ.get("DATABASE_URL")
if configured_database_url is not None:
    try:
        if make_url(configured_database_url) != test_database_url:
            raise RuntimeError("DATABASE_URL must match the isolated TEST_DATABASE_URL")
    except (ArgumentError, TypeError, ValueError):
        raise RuntimeError("DATABASE_URL must match the isolated TEST_DATABASE_URL") from None

# Preserve the supplied URL exactly after validation; never rewrite its target.
os.environ["DATABASE_URL"] = database_url
