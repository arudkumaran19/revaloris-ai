Founder 2 owns schema migrations. Use Alembic for the FastAPI-managed database schema.
Use Supabase migrations only for Supabase-specific configuration/policies if needed.
Do not maintain two competing schema migration histories for the same tables.
