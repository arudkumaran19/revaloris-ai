"""Business logic and organisation-level access for material passports."""

from decimal import Decimal
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.database.enums import (
    BusinessVerificationStatus,
    ListingStatus,
    MembershipRole,
    MembershipStatus,
    PlatformRole,
    ProvenanceSourceType,
    VerificationStatus,
)
from app.models.business import Business
from app.models.business_member import BusinessMember
from app.models.material_attribute import MaterialAttribute
from app.models.material_category import MaterialCategory
from app.models.material_passport import MaterialPassport
from app.models.user import User
from app.schemas.material import MaterialCreateRequest, MaterialUpdateRequest
from app.services.audit_service import write_audit_event
from app.services.evidence_service import _is_active_buyer, _is_assigned_lab_reviewer


def _owned_material_statement(user_id: UUID):
    """Return a query restricted to materials owned by an active supplier."""

    return (
        select(MaterialPassport)
        .join(
            BusinessMember,
            BusinessMember.business_id == MaterialPassport.supplier_business_id,
        )
        .where(
            BusinessMember.user_id == user_id,
            BusinessMember.role == MembershipRole.SUPPLIER.value,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
        )
    )


def create_material(
    db: Session,
    current_user: User,
    request: MaterialCreateRequest,
) -> MaterialPassport:
    """Create a supplier-owned material passport draft."""

    eligible_statuses = {
        BusinessVerificationStatus.PENDING_VERIFICATION.value,
        BusinessVerificationStatus.ACTIVE.value,
    }

    memberships = db.execute(
        select(BusinessMember, Business)
        .join(
            Business,
            Business.id == BusinessMember.business_id,
        )
        .where(
            BusinessMember.user_id == current_user.id,
            BusinessMember.role == MembershipRole.SUPPLIER.value,
            BusinessMember.status == MembershipStatus.ACTIVE.value,
            Business.verification_status.in_(eligible_statuses),
        )
    ).all()

    if not memberships:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="An eligible active supplier business membership is required",
        )

    if request.supplier_business_id is not None:
        matched = next(
            (pair for pair in memberships if pair[1].id == request.supplier_business_id),
            None,
        )
        if matched is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "An eligible active supplier membership is required for the selected business"
                ),
            )
        _, business = matched
    elif len(memberships) > 1:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Multiple eligible supplier businesses found; business selection is required",
        )
    else:
        _, business = memberships[0]

    category = db.scalar(
        select(MaterialCategory).where(
            MaterialCategory.code == request.category_code,
            MaterialCategory.is_active.is_(True),
        )
    )

    if category is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid or inactive material category",
        )

    passport = MaterialPassport(
        supplier_business_id=business.id,
        category_id=category.id,
        material_name=request.material_name,
        source_process=request.source_process,
        description=request.description,
        available_quantity=request.quantity,
        quantity_unit=request.unit.value,
        availability_frequency=request.availability_frequency.value,
        location=request.location,
        district=request.district,
        storage_conditions=request.storage_conditions,
        contamination_notes=request.contamination_notes,
        unit_price=request.unit_price,
        price_currency=request.price_currency,
        listing_status=ListingStatus.DRAFT.value,
        verification_status=VerificationStatus.SUPPLIER_DECLARED.value,
    )

    for attribute in request.attributes:
        passport.attributes.append(
            MaterialAttribute(
                attribute_name=attribute.name,
                numeric_value=attribute.numeric_value,
                text_value=attribute.text_value,
                unit=attribute.unit.value if attribute.unit else None,
                source_type=ProvenanceSourceType.SUPPLIER_DECLARED.value,
                verification_status=VerificationStatus.SUPPLIER_DECLARED.value,
            )
        )

    try:
        db.add(passport)
        db.commit()
        db.refresh(passport)
        return passport
    except Exception:
        db.rollback()
        raise


def list_materials(
    db: Session,
    user_id: UUID,
    *,
    category_code: str | None = None,
    district: str | None = None,
    search: str | None = None,
    mine: bool = False,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[MaterialPassport], int]:
    """Search published materials or the authenticated supplier's materials."""

    statement = select(MaterialPassport)

    if mine:
        statement = statement.where(
            MaterialPassport.id.in_(
                _owned_material_statement(user_id).with_only_columns(MaterialPassport.id)
            )
        )
    else:
        statement = statement.where(
            MaterialPassport.listing_status == ListingStatus.PUBLISHED.value
        )

    if category_code:
        statement = statement.join(
            MaterialCategory,
            MaterialCategory.id == MaterialPassport.category_id,
        ).where(MaterialCategory.code == category_code)

    if district:
        statement = statement.where(func.lower(MaterialPassport.district) == district.lower())

    if search:
        term = f"%{search.strip()}%"
        statement = statement.where(
            or_(
                MaterialPassport.material_name.ilike(term),
                MaterialPassport.description.ilike(term),
                MaterialPassport.source_process.ilike(term),
            )
        )

    total = db.scalar(select(func.count()).select_from(statement.subquery())) or 0

    statement = (
        statement.options(
            selectinload(MaterialPassport.attributes),
            selectinload(MaterialPassport.evidence),
            selectinload(MaterialPassport.category),
        )
        .order_by(MaterialPassport.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )

    materials = list(db.scalars(statement).all())
    return materials, total


def get_material(
    db: Session,
    user_id: UUID,
    passport_id: UUID,
) -> MaterialPassport:
    """Get material details for its owner, admin, active buyer (published), or assigned lab."""

    statement = (
        select(MaterialPassport)
        .where(MaterialPassport.id == passport_id)
        .options(
            selectinload(MaterialPassport.attributes),
            selectinload(MaterialPassport.evidence),
            selectinload(MaterialPassport.category),
        )
    )

    material = db.scalar(statement)

    if material is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Material passport not found",
        )

    ownership_statement = (
        _owned_material_statement(user_id)
        .with_only_columns(MaterialPassport.id)
        .where(MaterialPassport.id == passport_id)
        .limit(1)
    )
    is_owner = db.scalar(ownership_statement) is not None

    admin_statement = select(User.id).where(
        User.id == user_id,
        User.platform_role == PlatformRole.ADMIN.value,
    )
    is_admin = db.scalar(admin_statement) is not None

    is_authorized_viewer = is_owner or is_admin
    if not is_authorized_viewer and material.listing_status == ListingStatus.PUBLISHED.value:
        is_authorized_viewer = _is_active_buyer(db, user_id)
    if not is_authorized_viewer:
        is_authorized_viewer = _is_assigned_lab_reviewer(db, user_id, passport_id)

    if not is_authorized_viewer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Material passport not found",
        )

    return material


def update_material(
    db: Session,
    user_id: UUID,
    passport_id: UUID,
    request: MaterialUpdateRequest,
) -> MaterialPassport:
    """Update a material owned by an active supplier member."""

    statement = (
        _owned_material_statement(user_id)
        .where(MaterialPassport.id == passport_id)
        .options(
            selectinload(MaterialPassport.attributes),
            selectinload(MaterialPassport.evidence),
            selectinload(MaterialPassport.category),
        )
    )

    material = db.scalar(statement)

    if material is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Material passport not found",
        )

    if material.listing_status in {
        ListingStatus.SUSPENDED.value,
        ListingStatus.ARCHIVED.value,
    }:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This material listing cannot be updated",
        )

    changes = request.model_dump(exclude_unset=True)
    updated_fields = sorted(changes.keys())
    spec_affecting_fields = {
        "material_name",
        "category_code",
        "source_process",
        "description",
        "storage_conditions",
        "contamination_notes",
    }
    spec_changed = False

    if "category_code" in changes:
        category = db.scalar(
            select(MaterialCategory).where(
                MaterialCategory.code == changes.pop("category_code"),
                MaterialCategory.is_active.is_(True),
            )
        )
        if category is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Invalid or inactive material category",
            )
        if material.category_id != category.id:
            spec_changed = True
        material.category_id = category.id

    for api_field, model_field in (
        ("quantity", "available_quantity"),
        ("unit", "quantity_unit"),
    ):
        if api_field in changes:
            value = changes.pop(api_field)
            setattr(
                material,
                model_field,
                value.value if hasattr(value, "value") else value,
            )

    for field, value in changes.items():
        if hasattr(value, "value"):
            value = value.value
        if field in spec_affecting_fields and getattr(material, field, None) != value:
            spec_changed = True
        setattr(material, field, value)

    if material.unit_price is not None and not material.price_currency:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="price_currency is required when unit_price is provided",
        )

    if material.unit_price is None:
        material.price_currency = None

    previous_verification_status = getattr(material, "verification_status", None)
    verification_reset = False
    if spec_changed and previous_verification_status == VerificationStatus.LAB_VERIFIED.value:
        material.verification_status = VerificationStatus.SUPPLIER_DECLARED.value
        verification_reset = True

    db.flush()
    write_audit_event(
        db,
        actor_id=user_id,
        organisation_id=getattr(material, "supplier_business_id", None),
        action="MATERIAL_PASSPORT_UPDATED",
        resource_type="MATERIAL_PASSPORT",
        resource_id=material.id,
        metadata={
            "updated_fields": updated_fields,
            "previous_verification_status": previous_verification_status,
            "new_verification_status": getattr(material, "verification_status", None),
            "verification_reset": verification_reset,
        },
    )

    try:
        db.commit()
        db.refresh(material)
    except Exception:
        db.rollback()
        raise

    return material


def publish_material(
    db: Session,
    user_id: UUID,
    passport_id: UUID,
) -> MaterialPassport:
    """Publish an eligible material owned by an active supplier member."""

    statement = (
        _owned_material_statement(user_id)
        .where(MaterialPassport.id == passport_id)
        .options(selectinload(MaterialPassport.supplier_business))
    )

    material = db.scalar(statement)

    if material is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Material passport not found",
        )

    if material.listing_status not in {
        ListingStatus.DRAFT.value,
        ListingStatus.PAUSED.value,
    }:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Invalid material listing state transition",
        )

    if material.supplier_business.verification_status != BusinessVerificationStatus.ACTIVE.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "BUSINESS_NOT_VERIFIED",
                "message": "The supplier business must be ACTIVE to publish",
            },
        )

    if material.available_quantity <= Decimal("0"):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Material quantity must be positive",
        )

    material.listing_status = ListingStatus.PUBLISHED.value

    try:
        db.commit()
        db.refresh(material)
    except Exception:
        db.rollback()
        raise

    return material
