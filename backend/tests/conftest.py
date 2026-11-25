import os

os.environ.setdefault(
    "DATABASE_URL",
    "postgresql+psycopg://revaloris:revaloris_test@localhost:5432/revaloris_test",
)
