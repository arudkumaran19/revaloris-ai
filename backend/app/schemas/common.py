from typing import Literal

from pydantic import BaseModel


class ApiSuccessResponse[T](BaseModel):
    """Standard API success response."""

    success: Literal[True] = True
    data: T


class ApiErrorDetail(BaseModel):
    """Standard API error information."""

    code: str
    message: str


class ApiErrorResponse(BaseModel):
    """Standard API error response."""

    success: Literal[False] = False
    error: ApiErrorDetail
