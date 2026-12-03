
"""Material Passport API endpoints."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.material_passport import MaterialPassport
from app.schemas.common import ApiSuccessResponse
from app.schemas.material import (
    MaterialAttributeResponse,
    MaterialCreateRequest,
    MaterialCreateResponse,
    MaterialEvidenceResponse,
    MaterialListResponse,
    MaterialResponse,
    MaterialUpdateRequest,
)
from app.security.current_user import CurrentUser
from app.services.material_service import (
    create_material,
    get_material,
    list_materials,
    publish_material,
    update_material,
)

router = APIRouter(prefix="/materials", tags=["materials"])

DatabaseSession = Annotated[Session, Depends(get_db)]


def _material_response(material: MaterialPassport) -> MaterialResponse:
    """Convert ORM models into the public API response schema."""

    return MaterialResponse(
        passport_id=material.id,
        supplier_business_id=material.supplier_business_id,
        category_code=material.category.code,
        material_name=material.material_name,
        source_process=material.source_process,
        description=material.description,
        quantity=material.available_quantity,
        unit=material.quantity_unit,
        availability_frequency=material.availability_frequency,
        location=material.location,
        district=material.district,
        storage_conditions=material.storage_conditions,
        contamination_notes=material.contamination_notes,
        unit_price=material.unit_price,
        price_currency=material.price_currency,
        listing_status=material.listing_status,
        verification_status=material.verification_status,
        attributes=[
            MaterialAttributeResponse(
                attribute_id=attribute.id,
                name=attribute.attribute_name,
                numeric_value=attribute.numeric_value,
                text_value=attribute.text_value,
                unit=attribute.unit,
                source_type=attribute.source_type,
                verification_status=attribute.verification_status,
                measured_at=attribute.measured_at,
            )
            for attribute in material.attributes
        ],
        evidence=[
            MaterialEvidenceResponse(
                evidence_id=evidence.id,
                evidence_type=evidence.evidence_type,
                mime_type=evidence.mime_type,
                file_size_bytes=evidence.file_size_bytes,
                issuer=evidence.issuer,
                created_at=evidence.created_at,
            )
            for evidence in material.evidence
        ],
        created_at=material.created_at,
        updated_at=material.updated_at,
    )


@router.post(
    "",
    response_model=ApiSuccessResponse[MaterialCreateResponse],
    status_code=status.HTTP_201_CREATED,
)
def create_material_endpoint(
    request: MaterialCreateRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[MaterialCreateResponse]:
    """Create a material passport draft."""

    material = create_material(db, current_user, request)

    result = MaterialCreateResponse(
        passport_id=material.id,
        listing_status=material.listing_status,
        verification_status=material.verification_status,
    )
    return ApiSuccessResponse(data=result)


@router.get(
    "",
    response_model=ApiSuccessResponse[MaterialListResponse],
)
def read_materials(
    current_user: CurrentUser,
    db: DatabaseSession,
    category_code: str | None = None,
    district: str | None = None,
    q: str | None = None,
    mine: bool = False,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> ApiSuccessResponse[MaterialListResponse]:
    """Search published listings or the caller's own organisation listings."""

    materials, total = list_materials(
        db,
        current_user.id,
        category_code=category_code,
        district=district,
        search=q,
        mine=mine,
        page=page,
        page_size=page_size,
    )

    result = MaterialListResponse(
        items=[_material_response(material) for material in materials],
        total=total,
        page=page,
        page_size=page_size,
    )
    return ApiSuccessResponse(data=result)


@router.get(
    "/{passport_id}",
    response_model=ApiSuccessResponse[MaterialResponse],
)
def read_material(
    passport_id: UUID,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[MaterialResponse]:
    """Read a material passport subject to access checks."""

    material = get_material(db, current_user.id, passport_id)
    return ApiSuccessResponse(data=_material_response(material))


@router.patch(
    "/{passport_id}",
    response_model=ApiSuccessResponse[MaterialResponse],
)
def update_material_endpoint(
    passport_id: UUID,
    request: MaterialUpdateRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[MaterialResponse]:
    """Update an owned material listing."""

    material = update_material(
        db,
        current_user.id,
        passport_id,
        request,
    )
    return ApiSuccessResponse(data=_material_response(material))


@router.post(
    "/{passport_id}/publish",
    response_model=ApiSuccessResponse[MaterialResponse],
)
def publish_material_endpoint(
    passport_id: UUID,
    current_user: CurrentUser,
    db: DatabaseSession,
) -> ApiSuccessResponse[MaterialResponse]:
    """Publish an eligible material listing."""

    material = publish_material(
        db,
        current_user.id,
        passport_id,
    )
    return ApiSuccessResponse(data=_material_response(material))
