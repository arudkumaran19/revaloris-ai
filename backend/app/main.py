from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.businesses import router as businesses_router
from app.api.v1.categories import router as categories_router
from app.api.v1.materials import router as materials_router
from app.api.v1.requirements import router as requirements_router
from app.api.v1.users import router as users_router
from app.core.config import settings
from app.core.exception_handlers import register_exception_handlers

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="REVALORIS circular materials marketplace API",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

register_exception_handlers(app)

app.include_router(users_router, prefix=settings.api_v1_prefix)
app.include_router(businesses_router, prefix=settings.api_v1_prefix)
app.include_router(materials_router, prefix=settings.api_v1_prefix)
app.include_router(categories_router, prefix=settings.api_v1_prefix)
app.include_router(requirements_router, prefix=settings.api_v1_prefix)


@app.get("/health", tags=["health"])
def health() -> dict[str, str]:
    return {"status": "ok", "service": "revaloris-api"}
