import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.schemas.common import ApiErrorDetail, ApiErrorResponse

logger = logging.getLogger(__name__)


def get_error_code(status_code: int) -> str:
    """Map HTTP status codes to API contract error codes."""
    error_codes = {
        400: "BAD_REQUEST",
        401: "AUTH_REQUIRED",
        403: "PERMISSION_DENIED",
        404: "NOT_FOUND",
        409: "CONFLICT",
        413: "FILE_TOO_LARGE",
        415: "UNSUPPORTED_MEDIA_TYPE",
        422: "VALIDATION_ERROR",
        429: "RATE_LIMIT_EXCEEDED",
        502: "UPSTREAM_ERROR",
    }
    return error_codes.get(status_code, "HTTP_ERROR")


async def http_exception_handler(
    request: Request,
    exc: Exception,
) -> JSONResponse:
    """Convert HTTP exceptions into the standard API error envelope."""
    if not isinstance(exc, StarletteHTTPException):
        raise TypeError("Expected an HTTP exception")

    if isinstance(exc.detail, dict):
        code = exc.detail.get("code")
        message = exc.detail.get("message")

        if not isinstance(code, str):
            code = get_error_code(exc.status_code)

        if not isinstance(message, str):
            message = "The request could not be completed."
    else:
        code = get_error_code(exc.status_code)
        message = (
            exc.detail
            if isinstance(exc.detail, str)
            else "The request could not be completed."
        )

    response = ApiErrorResponse(
        error=ApiErrorDetail(
            code=code,
            message=message,
        )
    )

    return JSONResponse(
        status_code=exc.status_code,
        content=response.model_dump(mode="json"),
        headers=exc.headers,
    )


async def validation_exception_handler(
    request: Request,
    exc: Exception,
) -> JSONResponse:
    """Convert request validation errors into the standard API envelope."""
    if not isinstance(exc, RequestValidationError):
        raise TypeError("Expected a request validation exception")

    response = ApiErrorResponse(
        error=ApiErrorDetail(
            code="VALIDATION_ERROR",
            message="Request validation failed.",
        )
    )

    return JSONResponse(
        status_code=422,
        content=response.model_dump(mode="json"),
    )


async def unexpected_exception_handler(
    request: Request,
    exc: Exception,
) -> JSONResponse:
    """Return a safe error response for unexpected server errors."""
    logger.error(
        "Unhandled application exception; exception_type=%s",
        type(exc).__name__,
    )

    response = ApiErrorResponse(
        error=ApiErrorDetail(
            code="INTERNAL_SERVER_ERROR",
            message="An unexpected server error occurred.",
        )
    )

    return JSONResponse(
        status_code=500,
        content=response.model_dump(mode="json"),
    )


def register_exception_handlers(app: FastAPI) -> None:
    """Register centralized API exception handlers."""
    app.add_exception_handler(
        StarletteHTTPException,
        http_exception_handler,
    )
    app.add_exception_handler(
        RequestValidationError,
        validation_exception_handler,
    )
    app.add_exception_handler(
        Exception,
        unexpected_exception_handler,
    )
