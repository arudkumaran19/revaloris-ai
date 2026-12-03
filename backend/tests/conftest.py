
import os

from dotenv import dotenv_values
from sqlalchemy.engine import make_url

environment = dotenv_values(".env")
database_url = environment.get("DATABASE_URL") or environment.get(
    "database_url"
)

if not database_url:
    raise RuntimeError(
        "DATABASE_URL must be configured in backend/.env"
    )

test_database_url = make_url(database_url).set(
    database="revaloris_test"
)

os.environ["DATABASE_URL"] = test_database_url.render_as_string(
    hide_password=False
)
