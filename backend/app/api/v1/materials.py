"""Material Passport API endpoints."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.agents.material_agent import extract_material_draft
from app.ai.agents.runtime import AgentTextRunner, GoogleADKTextRunner
from app.ai.exceptions import (
    AIOutputValidationError,
    AIProviderConfigurationError,
    AIProviderTimeoutError,
)
from app.ai.schemas import MaterialExtractionDraft, MaterialExtractionRequest
from app.ai.tools.categories import get_material_categories
from app.database.enums import (
    BusinessVerificationStatus,
    MembershipRole,
    MembershipStatus,
    PlatformRole,
)
from app.database.session import get_db
from app.models.business import Business
from app.models.business_member import BusinessMember
from app.models.material_passport import MaterialPassport
from app.models.user import User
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
from app.services.evidence_service import (
    _is_active_buyer,
    _is_active_supplier_owner,
    _is_assigned_lab_reviewer,
)
from app.services.material_service import (
    create_material,
    get_material,
    list_materials,
    publish_material,
    update_material,
)

router = APIRouter(prefix="/materials", tags=["materials"])

DatabaseSession = Annotated[Session, Depends(get_db)]


def get_ai_extraction_runner() -> AgentTextRunner:
    """Provide the default ADK runner for material extraction."""
    return GoogleADKTextRunner()


def _require_eligible_supplier(db: Session, current_user: User) -> None:
    """Require at least one active supplier membership in a non-suspended business."""
    eligible_statuses = {
        BusinessVerificationStatus.PENDING_VERIFICATION.value,
        BusinessVerificationStatus.ACTIVE.value,
    }
    membership_id = db.scalar(
        select(BusinessMember.id)
        .join(Business, Business.id == BusinessMember.business_id)
        .where(
            BusinessMember.user_id == current_user.id,
            BusinessMember.role == MembershipRole.SUPPLIER.value,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
            Business.verification_status.in_(eligible_statuses),
        )
        .limit(1)
    )
    if membership_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="An eligible active supplier business membership is required",
        )


@router.post(
    "/ai/extract",
    response_model=ApiSuccessResponse[MaterialExtractionDraft],
)
async def extract_material_endpoint(
    request: MaterialExtractionRequest,
    current_user: CurrentUser,
    db: DatabaseSession,
    runner: Annotated[AgentTextRunner, Depends(get_ai_extraction_runner)],
) -> ApiSuccessResponse[MaterialExtractionDraft]:
    """Extract a draft material passport from an untrusted supplier description."""
    _require_eligible_supplier(db, current_user)
    categories = get_material_categories(db=db)
    try:
        draft = await extract_material_draft(
            description=request.description,
            context=request.context,
            categories=categories,
            actor_id=current_user.id,
            runner=runner,
        )
    except AIOutputValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={"code": "VALIDATION_ERROR", "message": str(exc)},
        ) from exc
    except (AIProviderConfigurationError, AIProviderTimeoutError) as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={
                "code": "UPSTREAM_ERROR",
                "message": "AI extraction service is temporarily unavailable.",
            },
        ) from exc
    return ApiSuccessResponse(data=draft)


def _can_view_listing_evidence(
    db: Session,
    current_user: User,
    material: MaterialPassport,
) -> bool:
    """Return True if the caller may inspect evidence metadata for a listing."""
    if current_user.platform_role == PlatformRole.ADMIN.value:
        return True
    if _is_active_supplier_owner(db, current_user.id, material.supplier_business_id):
        return True
    if _is_active_buyer(db, current_user.id):
        return True
    return _is_assigned_lab_reviewer(db, current_user.id, material.id)


def _material_response(
    material: MaterialPassport,
    *,
    include_evidence: bool = True,
) -> MaterialResponse:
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
        evidence=(
            [
                MaterialEvidenceResponse(
                    evidence_id=evidence.id,
                    evidence_type=evidence.evidence_type,
                    mime_type=evidence.mime_type,
                    file_size_bytes=evidence.file_size_bytes,
                    issuer=evidence.issuer,
                    created_at=evidence.created_at,
                )
                for evidence in material.evidence
            ]
            if include_evidence
            else []
        ),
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
        items=[
            _material_response(
                material,
                include_evidence=(mine or _can_view_listing_evidence(db, current_user, material)),
            )
            for material in materials
        ],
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
