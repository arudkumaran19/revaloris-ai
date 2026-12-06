from typing import Any

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.utils import get_openapi

from app.api.v1.analytics import router as analytics_router
from app.api.v1.applications import router as applications_router
from app.api.v1.businesses import router as businesses_router
from app.api.v1.categories import router as categories_router
from app.api.v1.enquiries import router as enquiries_router
from app.api.v1.evidence import router as evidence_router
from app.api.v1.labs import router as labs_router
from app.api.v1.matches import router as matches_router
from app.api.v1.materials import router as materials_router
from app.api.v1.moderation import router as moderation_router
from app.api.v1.requirements import router as requirements_router
from app.api.v1.samples import router as samples_router
from app.api.v1.users import router as users_router
from app.api.v1.value import router as value_router
from app.core.config import settings
from app.core.exception_handlers import register_exception_handlers
from app.core.rate_limit import InMemoryRateLimiter, enforce_rate_limit
from app.schemas.common import ApiErrorResponse

OPENAPI_TAGS = [
    {"name": "users", "description": "Authenticated user profile operations."},
    {"name": "businesses", "description": "Business onboarding and membership operations."},
    {"name": "enquiries", "description": "Buyer and supplier enquiry workflows."},
    {"name": "materials", "description": "Material passport operations."},
    {
        "name": "evidence",
        "description": "Private evidence upload and short-lived signed download URLs.",
    },
    {"name": "categories", "description": "Material category discovery."},
    {"name": "applications", "description": "Curated application knowledge discovery."},
    {"name": "requirements", "description": "Buyer requirement operations."},
    {"name": "samples", "description": "Sample request and lifecycle operations."},
    {"name": "matches", "description": "Deterministic material matching operations."},
    {
        "name": "laboratory verification",
        "description": "Laboratory profile and verification workflows.",
    },
    {"name": "moderation", "description": "Platform moderation and audit operations."},
    {"name": "value", "description": "Circular value estimation operations."},
    {"name": "analytics", "description": "Role-scoped operational and impact analytics."},
    {"name": "health", "description": "Service health check."},
]


def _build_openapi(application: FastAPI) -> dict[str, Any]:
    """Generate OpenAPI with the standard API error envelope documented."""

    if application.openapi_schema is not None:
        return application.openapi_schema

    openapi_schema = get_openapi(
        title=application.title,
        version=application.version,
        description=application.description,
        routes=application.routes,
        tags=OPENAPI_TAGS,
    )
    error_schema = ApiErrorResponse.model_json_schema(
        mode="serialization",
        ref_template="#/components/schemas/{model}",
    )
    error_definitions = error_schema.pop("$defs", {})
    components = openapi_schema.setdefault("components", {}).setdefault("schemas", {})
    components.update(error_definitions)
    components["ApiErrorResponse"] = error_schema

    error_response = {
        "description": "Standard API error response.",
        "content": {
            "application/json": {"schema": {"$ref": "#/components/schemas/ApiErrorResponse"}}
        },
    }
    for path, path_item in openapi_schema["paths"].items():
        if not path.startswith(f"{settings.api_v1_prefix}/"):
            continue
        for operation in path_item.values():
            if not isinstance(operation, dict) or "operationId" not in operation:
                continue
            responses = operation.setdefault("responses", {})
            if "422" in responses:
                responses["422"] = error_response
            responses["default"] = error_response

    application.openapi_schema = openapi_schema
    return openapi_schema


class ContractFastAPI(FastAPI):
    def openapi(self) -> dict[str, Any]:
        return _build_openapi(self)


app = ContractFastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="REVALORIS circular materials marketplace API",
)

app.state.rate_limiter = InMemoryRateLimiter(
    requests_per_minute=settings.rate_limit_requests_per_minute,
    enabled=settings.app_env != "test",
)


@app.middleware("http")
async def rate_limit_middleware(request: Request, call_next):
    return await enforce_rate_limit(
        app.state.rate_limiter,
        request,
        call_next,
        api_prefix=settings.api_v1_prefix,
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
app.include_router(enquiries_router, prefix=settings.api_v1_prefix)
app.include_router(materials_router, prefix=settings.api_v1_prefix)
app.include_router(evidence_router, prefix=settings.api_v1_prefix)
app.include_router(categories_router, prefix=settings.api_v1_prefix)
app.include_router(applications_router, prefix=settings.api_v1_prefix)
app.include_router(requirements_router, prefix=settings.api_v1_prefix)
app.include_router(samples_router, prefix=settings.api_v1_prefix)
app.include_router(matches_router, prefix=settings.api_v1_prefix)
app.include_router(labs_router, prefix=settings.api_v1_prefix)
app.include_router(moderation_router, prefix=settings.api_v1_prefix)
app.include_router(value_router, prefix=settings.api_v1_prefix)
app.include_router(analytics_router, prefix=settings.api_v1_prefix)


@app.get("/health", tags=["health"])
def health() -> dict[str, str]:
    return {"status": "ok", "service": "revaloris-api"}
