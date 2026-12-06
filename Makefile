.PHONY: db-up db-down seed-demo api web test typecheck lint

db-up:
	docker compose up -d db

db-down:
	docker compose down

seed-demo:
	cd backend && uv run python scripts/seed_demo.py

api:
	cd backend && uv run uvicorn app.main:app --reload --port 8000

web:
	cd frontend && npm run dev

test:
	cd backend && uv run pytest

typecheck:
	cd backend && uv run mypy app
	cd frontend && npm run typecheck

lint:
	cd backend && uv run ruff check . && uv run ruff format --check .
	cd frontend && npm run lint
