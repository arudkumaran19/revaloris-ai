"""Pydantic schemas for dashboard and circular impact analytics."""

from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class DashboardAnalyticsResponse(BaseModel):
    """Role- and organisation-scoped operational metrics."""

    model_config = ConfigDict(extra="forbid")

    listings_count: int = Field(ge=0)
    active_requirements: int = Field(ge=0)
    potential_matches: int = Field(ge=0)
    open_enquiries: int = Field(ge=0)
    completed_exchanges: int = Field(ge=0)
    estimated_savings: Decimal = Field(ge=0)
    savings_status: Literal["ESTIMATE"] = "ESTIMATE"


class ImpactAnalyticsResponse(BaseModel):
    """Material quantities separated strictly by evidence and completion stage."""

    model_config = ConfigDict(extra="forbid")

    registered_quantity: Decimal = Field(ge=0)
    matched_quantity: Decimal = Field(ge=0)
    completed_exchange_quantity: Decimal = Field(ge=0)
    supported_diversion_quantity: Decimal = Field(ge=0)
