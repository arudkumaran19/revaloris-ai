"""Idempotent synthetic demo seed helper aligned with docs/DEMO_SCRIPT.md."""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import UTC, date, datetime
from decimal import Decimal
from pathlib import Path
from uuid import UUID, uuid4

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.database.enums import (
    AttributeUnit,
    AvailabilityFrequency,
    BusinessType,
    BusinessVerificationStatus,
    EnquiryStatus,
    ExchangeStatus,
    ImpactVerificationStatus,
    LabVerificationStatus,
    ListingStatus,
    MatchEligibilityStatus,
    MembershipRole,
    MembershipStatus,
    PlatformRole,
    ProvenanceSourceType,
    QuantityUnit,
    RequirementStatus,
    UserStatus,
    VerificationRequestStatus,
    VerificationStatus,
)
from app.models.application_profile import ApplicationProfile
from app.models.business import Business
from app.models.business_member import BusinessMember
from app.models.buyer_requirement import BuyerRequirement
from app.models.enquiry import Enquiry
from app.models.exchange import Exchange
from app.models.impact_record import ImpactRecord
from app.models.lab_profile import LabProfile
from app.models.lab_test_result import LabTestResult
from app.models.match import Match
from app.models.material_attribute import MaterialAttribute
from app.models.material_category import MaterialCategory
from app.models.material_passport import MaterialPassport
from app.models.user import User
from app.models.verification_request import VerificationRequest


@dataclass(frozen=True)
class DemoSeedSummary:
    """Summary of synthetic demo records present after seeding."""

    categories_count: int
    application_profiles_count: int
    passports_count: int
    requirements_count: int
    matches_count: int
    exchanges_count: int
    impact_records_count: int
    created_category_ids: tuple[UUID, ...] = ()
    created_profile_ids: tuple[UUID, ...] = ()


def _knowledge_dir() -> Path:
    return Path(__file__).resolve().parents[3] / "knowledge"


def _get_or_create_category(db: Session, *, code: str, label: str) -> MaterialCategory:
    existing = db.scalar(select(MaterialCategory).where(MaterialCategory.code == code))
    if existing is not None:
        return existing
    created = MaterialCategory(code=code, label=label, is_active=True)
    db.add(created)
    db.flush()
    return created


def _get_or_create_user(
    db: Session,
    *,
    auth_uid: str,
    email: str,
    full_name: str,
    platform_role: str | None = None,
) -> User:
    existing = db.scalar(select(User).where(User.auth_uid == auth_uid))
    if existing is not None:
        return existing
    created = User(
        auth_uid=auth_uid,
        email=email,
        full_name=full_name,
        platform_role=platform_role,
        status=UserStatus.ACTIVE.value,
    )
    db.add(created)
    db.flush()
    return created


def _get_or_create_business(
    db: Session,
    *,
    registration_number: str,
    legal_name: str,
    business_type: str,
    business_roles: list[str],
    address: str,
    district: str,
    contact_email: str,
    contact_number: str,
    representative_name: str,
) -> Business:
    existing = db.scalar(
        select(Business).where(Business.registration_number == registration_number)
    )
    if existing is not None:
        return existing
    created = Business(
        legal_name=legal_name,
        registration_number=registration_number,
        industry_category="Agro & Industrial Symbiosis (Synthetic Demo)",
        business_type=business_type,
        business_roles=business_roles,
        address=address,
        district=district,
        contact_email=contact_email,
        contact_number=contact_number,
        representative_name=representative_name,
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    db.add(created)
    db.flush()
    return created


def _ensure_membership(
    db: Session,
    *,
    business_id: UUID,
    user_id: UUID,
    role: str,
) -> BusinessMember:
    existing = db.scalar(
        select(BusinessMember).where(
            BusinessMember.business_id == business_id,
            BusinessMember.user_id == user_id,
            BusinessMember.role == role,
        )
    )
    if existing is not None:
        return existing
    created = BusinessMember(
        business_id=business_id,
        user_id=user_id,
        role=role,
        status=MembershipStatus.ACTIVE.value,
    )
    db.add(created)
    db.flush()
    return created


def seed_demo_data(db: Session, *, prefix: str = "demo") -> DemoSeedSummary:
    """Populate idempotent synthetic MVP demo records matching docs/DEMO_SCRIPT.md."""

    knowledge_dir = _knowledge_dir()
    raw_categories = json.loads(
        (knowledge_dir / "material_categories.json").read_text(encoding="utf-8")
    )
    categories_by_code: dict[str, MaterialCategory] = {}
    created_category_ids: list[UUID] = []
    for item in raw_categories:
        existing_cat = db.scalar(
            select(MaterialCategory).where(MaterialCategory.code == item["code"])
        )
        if existing_cat is not None:
            cat = existing_cat
        else:
            cat = MaterialCategory(code=item["code"], label=item["label"], is_active=True)
            db.add(cat)
            db.flush()
            created_category_ids.append(cat.id)
        categories_by_code[cat.code] = cat

    raw_profiles = json.loads(
        (knowledge_dir / "application_profiles.json").read_text(encoding="utf-8")
    )
    profiles_count = 0
    created_profile_ids: list[UUID] = []
    for profile in raw_profiles:
        category = categories_by_code.get(profile["category_code"])
        if category is None:
            continue
        existing_profile = db.scalar(
            select(ApplicationProfile).where(
                ApplicationProfile.category_id == category.id,
                ApplicationProfile.material == profile["material"],
                ApplicationProfile.application_name == profile["application"],
            )
        )
        if existing_profile is None:
            parsed_date = (
                date.fromisoformat(profile["source_date"]) if profile.get("source_date") else None
            )
            created_prof = ApplicationProfile(
                category_id=category.id,
                material=profile["material"],
                application_name=profile["application"],
                required_properties=list(profile["required_properties"]),
                processing_requirements=list(profile["processing_requirements"]),
                limitations=list(profile["limitations"]),
                source_references=list(profile["source_ids"]),
                source_date=parsed_date,
                validation_status=profile["validation_status"],
            )
            db.add(created_prof)
            db.flush()
            created_profile_ids.append(created_prof.id)
        profiles_count += 1

    supplier_user = _get_or_create_user(
        db,
        auth_uid=f"{prefix}-supplier",
        email=f"{prefix}-supplier@synthetic.revaloris.local",
        full_name="[SYNTHETIC DEMO] Anuradhapura Miller",
    )
    buyer_user = _get_or_create_user(
        db,
        auth_uid=f"{prefix}-buyer",
        email=f"{prefix}-buyer@synthetic.revaloris.local",
        full_name="[SYNTHETIC DEMO] Colombo Biomass Buyer",
    )
    lab_user = _get_or_create_user(
        db,
        auth_uid=f"{prefix}-lab",
        email=f"{prefix}-lab@synthetic.revaloris.local",
        full_name="[SYNTHETIC DEMO] Agro-Material Lab Analyst",
    )
    _get_or_create_user(
        db,
        auth_uid=f"{prefix}-admin",
        email=f"{prefix}-admin@synthetic.revaloris.local",
        full_name="[SYNTHETIC DEMO] Platform Moderator",
        platform_role=PlatformRole.ADMIN.value,
    )

    supplier_biz = _get_or_create_business(
        db,
        registration_number=f"{prefix.upper()}-SUP-001",
        legal_name="[SYNTHETIC DEMO] Anuradhapura Rice Millers Ltd",
        business_type=BusinessType.SUPPLIER.value,
        business_roles=[MembershipRole.SUPPLIER.value],
        address="Plot 12, Mihintale Industrial Estate, Anuradhapura",
        district="Anuradhapura",
        contact_email=f"{prefix}-mill@synthetic.revaloris.local",
        contact_number="+94252000101",
        representative_name="Synthetic Supplier Rep",
    )
    buyer_biz = _get_or_create_business(
        db,
        registration_number=f"{prefix.upper()}-BUY-001",
        legal_name="[SYNTHETIC DEMO] Colombo Biomass Energy Co",
        business_type=BusinessType.BUYER.value,
        business_roles=[MembershipRole.BUYER.value],
        address="Lot 8, Kelanitissa Energy Park, Colombo",
        district="Colombo",
        contact_email=f"{prefix}-biomass@synthetic.revaloris.local",
        contact_number="+94112000202",
        representative_name="Synthetic Buyer Rep",
    )
    lab_biz = _get_or_create_business(
        db,
        registration_number=f"{prefix.upper()}-LAB-001",
        legal_name="[SYNTHETIC DEMO] Peradeniya Agro-Materials Testing Lab",
        business_type=BusinessType.LABORATORY.value,
        business_roles=[MembershipRole.LABORATORY.value],
        address="Research Lane 4, Peradeniya",
        district="Kandy",
        contact_email=f"{prefix}-labbiz@synthetic.revaloris.local",
        contact_number="+94812000303",
        representative_name="Synthetic Lab Director",
    )

    _ensure_membership(
        db,
        business_id=supplier_biz.id,
        user_id=supplier_user.id,
        role=MembershipRole.SUPPLIER.value,
    )
    _ensure_membership(
        db,
        business_id=buyer_biz.id,
        user_id=buyer_user.id,
        role=MembershipRole.BUYER.value,
    )
    _ensure_membership(
        db,
        business_id=lab_biz.id,
        user_id=lab_user.id,
        role=MembershipRole.LABORATORY.value,
    )

    lab_profile = db.scalar(select(LabProfile).where(LabProfile.business_id == lab_biz.id))
    if lab_profile is None:
        lab_profile = LabProfile(
            business_id=lab_biz.id,
            accreditation_reference=f"{prefix.upper()}-ISO17025-SIM",
            approved_scope=[
                {
                    "attribute_name": "moisture_content",
                    "methods": ["ASTM D4442"],
                    "category_codes": ["AGRICULTURAL_BYPRODUCT", "WOOD_PROCESSING_RESIDUE"],
                },
                {
                    "attribute_name": "calorific_value",
                    "methods": ["ISO 18125"],
                    "category_codes": ["AGRICULTURAL_BYPRODUCT"],
                },
            ],
            verification_status=LabVerificationStatus.APPROVED.value,
        )
        db.add(lab_profile)
        db.flush()

    agro_cat = categories_by_code["AGRICULTURAL_BYPRODUCT"]
    food_cat = categories_by_code["FOOD_PROCESSING_BYPRODUCT"]
    wood_cat = categories_by_code["WOOD_PROCESSING_RESIDUE"]

    demo_passports_specs = [
        (
            "[SYNTHETIC DEMO] Rice Husk",
            agro_cat.id,
            "Parboiled rice milling",
            "Simulated clean dry rice husk from Anuradhapura milling demo workflow.",
            Decimal("500"),
            AvailabilityFrequency.WEEKLY.value,
            "Anuradhapura Mill Yard",
            "Anuradhapura",
            Decimal("12.50"),
            ListingStatus.PUBLISHED.value,
            VerificationStatus.LAB_VERIFIED.value,
        ),
        (
            "[SYNTHETIC DEMO] Coconut Coir Residue",
            agro_cat.id,
            "Coir fiber decortication",
            "Simulated washed coconut husk pith and short fiber residue.",
            Decimal("800"),
            AvailabilityFrequency.MONTHLY.value,
            "Kurunegala Coir Estate",
            "Kurunegala",
            Decimal("18.00"),
            ListingStatus.PUBLISHED.value,
            VerificationStatus.SUPPLIER_DECLARED.value,
        ),
        (
            "[SYNTHETIC DEMO] Pineapple Peels",
            food_cat.id,
            "Fruit canning preparation",
            "Simulated fresh pineapple processing peels stored chilled for valorization.",
            Decimal("300"),
            AvailabilityFrequency.WEEKLY.value,
            "Gampaha Food Zone",
            "Gampaha",
            Decimal("8.00"),
            ListingStatus.PUBLISHED.value,
            VerificationStatus.SUPPLIER_DECLARED.value,
        ),
        (
            "[SYNTHETIC DEMO] Hardwood Sawdust",
            wood_cat.id,
            "Kiln carpentry milling",
            "Simulated untreated dry hardwood sawdust stored under shed cover.",
            Decimal("1200"),
            AvailabilityFrequency.MONTHLY.value,
            "Moratuwa Timber Shed",
            "Colombo",
            Decimal("14.00"),
            ListingStatus.DRAFT.value,
            VerificationStatus.SUPPLIER_DECLARED.value,
        ),
    ]

    passports_by_name: dict[str, MaterialPassport] = {}
    for (
        mat_name,
        cat_id,
        src_proc,
        desc,
        qty,
        freq,
        loc,
        dist,
        price,
        l_status,
        v_status,
    ) in demo_passports_specs:
        passport = db.scalar(
            select(MaterialPassport).where(
                MaterialPassport.supplier_business_id == supplier_biz.id,
                MaterialPassport.material_name == mat_name,
            )
        )
        if passport is None:
            passport = MaterialPassport(
                supplier_business_id=supplier_biz.id,
                category_id=cat_id,
                material_name=mat_name,
                source_process=src_proc,
                description=desc,
                available_quantity=qty,
                quantity_unit=QuantityUnit.KG.value,
                availability_frequency=freq,
                location=loc,
                district=dist,
                storage_conditions="Covered dry storage shed (simulated)",
                contamination_notes="No synthetic chemical additives",
                unit_price=price,
                price_currency="LKR",
                listing_status=l_status,
                verification_status=v_status,
            )
            db.add(passport)
            db.flush()
        passports_by_name[mat_name] = passport

    rice_husk = passports_by_name["[SYNTHETIC DEMO] Rice Husk"]

    existing_attr = db.scalar(
        select(MaterialAttribute).where(
            MaterialAttribute.passport_id == rice_husk.id,
            MaterialAttribute.attribute_name == "moisture_content",
            MaterialAttribute.source_type == ProvenanceSourceType.LAB_SUBMITTED.value,
        )
    )
    if existing_attr is None:
        db.add_all(
            [
                MaterialAttribute(
                    passport_id=rice_husk.id,
                    attribute_name="moisture_content",
                    numeric_value=Decimal("11.5"),
                    unit=AttributeUnit.PERCENT.value,
                    source_type=ProvenanceSourceType.SUPPLIER_DECLARED.value,
                    verification_status=VerificationStatus.SUPPLIER_DECLARED.value,
                ),
                MaterialAttribute(
                    passport_id=rice_husk.id,
                    attribute_name="moisture_content",
                    numeric_value=Decimal("10.8"),
                    unit=AttributeUnit.PERCENT.value,
                    source_type=ProvenanceSourceType.LAB_SUBMITTED.value,
                    measured_at=datetime.now(UTC),
                    measurement_method="ASTM D4442",
                    verification_status=VerificationStatus.LAB_VERIFIED.value,
                ),
            ]
        )
        db.flush()

    ver_req = db.scalar(
        select(VerificationRequest).where(VerificationRequest.passport_id == rice_husk.id)
    )
    if ver_req is None:
        ver_req = VerificationRequest(
            passport_id=rice_husk.id,
            lab_id=lab_profile.id,
            requested_by=supplier_user.id,
            requested_tests=["moisture_content"],
            status=VerificationRequestStatus.RESULTS_SUBMITTED.value,
            assigned_at=datetime.now(UTC),
            sample_received_at=datetime.now(UTC),
        )
        db.add(ver_req)
        db.flush()

        db.add(
            LabTestResult(
                verification_request_id=ver_req.id,
                attribute_name="moisture_content",
                result_value=Decimal("10.8"),
                unit=AttributeUnit.PERCENT.value,
                method="ASTM D4442",
                test_date=date(2026, 12, 1),
                submitted_by=lab_user.id,
            )
        )
        db.flush()

    requirement = db.scalar(
        select(BuyerRequirement).where(
            BuyerRequirement.buyer_business_id == buyer_biz.id,
            BuyerRequirement.intended_application == "[SYNTHETIC DEMO] Industrial biomass boiler",
        )
    )
    if requirement is None:
        requirement = BuyerRequirement(
            buyer_business_id=buyer_biz.id,
            category_id=agro_cat.id,
            intended_application="[SYNTHETIC DEMO] Industrial biomass boiler",
            required_quantity=Decimal("500"),
            quantity_unit=QuantityUnit.KG.value,
            availability_frequency=AvailabilityFrequency.WEEKLY.value,
            specifications={
                "required_attributes": [
                    {
                        "name": "moisture_content",
                        "max": 14,
                        "unit": "PERCENT",
                        "critical": True,
                    }
                ]
            },
            conventional_unit_cost=Decimal("45.00"),
            budget_per_unit=Decimal("20.00"),
            currency="LKR",
            preferred_location="Colombo Energy Park",
            preferred_district="Colombo",
            status=RequirementStatus.ACTIVE.value,
        )
        db.add(requirement)
        db.flush()

    match = db.scalar(
        select(Match).where(
            Match.passport_id == rice_husk.id,
            Match.requirement_id == requirement.id,
        )
    )
    if match is None:
        match = Match(
            matching_run_id=uuid4(),
            passport_id=rice_husk.id,
            requirement_id=requirement.id,
            score=Decimal("84.50"),
            breakdown={
                "process_compatibility": 85,
                "quality_compatibility": 88,
                "quantity_compatibility": 100,
                "logistics": 75,
                "economics": 70,
                "supply_consistency": 80,
            },
            eligibility_status=MatchEligibilityStatus.ELIGIBLE.value,
            missing_information=[],
            explanation=(
                "[SYNTHETIC DEMO] Rice husk moisture (10.8% lab-verified) meets biomass "
                "boiler specification limits."
            ),
        )
        db.add(match)
        db.flush()

    enquiry = db.scalar(select(Enquiry).where(Enquiry.match_id == match.id))
    if enquiry is None:
        enquiry = Enquiry(
            match_id=match.id,
            supplier_business_id=supplier_biz.id,
            buyer_business_id=buyer_biz.id,
            requested_quantity=Decimal("250"),
            quantity_unit=QuantityUnit.KG.value,
            proposed_price=Decimal("12.50"),
            currency="LKR",
            status=EnquiryStatus.COMPLETED.value,
        )
        db.add(enquiry)
        db.flush()

    exchange = db.scalar(select(Exchange).where(Exchange.enquiry_id == enquiry.id))
    if exchange is None:
        exchange = Exchange(
            enquiry_id=enquiry.id,
            confirmed_quantity=Decimal("250"),
            quantity_unit=QuantityUnit.KG.value,
            agreed_price=Decimal("12.50"),
            currency="LKR",
            status=ExchangeStatus.COMPLETED.value,
            completion_date=date(2026, 12, 2),
        )
        db.add(exchange)
        db.flush()

    impact = db.scalar(select(ImpactRecord).where(ImpactRecord.exchange_id == exchange.id))
    if impact is None:
        db.add(
            ImpactRecord(
                exchange_id=exchange.id,
                material_quantity=Decimal("250"),
                quantity_unit=QuantityUnit.KG.value,
                baseline_disposal_route="[SYNTHETIC DEMO] Open agricultural burning (unverified)",
                evidence_reference="synthetic-demo-exchange-record",
                verification_status=ImpactVerificationStatus.EXCHANGE_RECORDED.value,
            )
        )
        db.flush()

    db.commit()

    return DemoSeedSummary(
        categories_count=len(categories_by_code),
        application_profiles_count=profiles_count,
        passports_count=len(passports_by_name),
        requirements_count=1,
        matches_count=1,
        exchanges_count=1,
        impact_records_count=1,
        created_category_ids=tuple(created_category_ids),
        created_profile_ids=tuple(created_profile_ids),
    )


def cleanup_seeded_demo_data(
    db: Session,
    *,
    prefix: str,
    summary: DemoSeedSummary | None = None,
) -> None:
    """Remove synthetic demo data created under a given prefix (used by tests)."""

    reg_numbers = [
        f"{prefix.upper()}-SUP-001",
        f"{prefix.upper()}-BUY-001",
        f"{prefix.upper()}-LAB-001",
    ]
    auth_uids = [
        f"{prefix}-supplier",
        f"{prefix}-buyer",
        f"{prefix}-lab",
        f"{prefix}-admin",
    ]

    biz_ids = list(
        db.scalars(select(Business.id).where(Business.registration_number.in_(reg_numbers))).all()
    )
    user_ids = list(db.scalars(select(User.id).where(User.auth_uid.in_(auth_uids))).all())

    if biz_ids:
        passport_ids = list(
            db.scalars(
                select(MaterialPassport.id).where(
                    MaterialPassport.supplier_business_id.in_(biz_ids)
                )
            ).all()
        )
        req_ids = list(
            db.scalars(
                select(BuyerRequirement.id).where(BuyerRequirement.buyer_business_id.in_(biz_ids))
            ).all()
        )
        enquiry_ids = list(
            db.scalars(
                select(Enquiry.id).where(
                    Enquiry.supplier_business_id.in_(biz_ids)
                    | Enquiry.buyer_business_id.in_(biz_ids)
                )
            ).all()
        )
        if enquiry_ids:
            exchange_ids = list(
                db.scalars(select(Exchange.id).where(Exchange.enquiry_id.in_(enquiry_ids))).all()
            )
            if exchange_ids:
                db.execute(delete(ImpactRecord).where(ImpactRecord.exchange_id.in_(exchange_ids)))
                db.execute(delete(Exchange).where(Exchange.id.in_(exchange_ids)))
            db.execute(delete(Enquiry).where(Enquiry.id.in_(enquiry_ids)))

        if passport_ids or req_ids:
            db.execute(
                delete(Match).where(
                    Match.passport_id.in_(passport_ids) | Match.requirement_id.in_(req_ids)
                )
            )
        if passport_ids:
            ver_ids = list(
                db.scalars(
                    select(VerificationRequest.id).where(
                        VerificationRequest.passport_id.in_(passport_ids)
                    )
                ).all()
            )
            if ver_ids:
                db.execute(
                    delete(LabTestResult).where(LabTestResult.verification_request_id.in_(ver_ids))
                )
                db.execute(delete(VerificationRequest).where(VerificationRequest.id.in_(ver_ids)))
            db.execute(
                delete(MaterialAttribute).where(MaterialAttribute.passport_id.in_(passport_ids))
            )
            db.execute(delete(MaterialPassport).where(MaterialPassport.id.in_(passport_ids)))
        if req_ids:
            db.execute(delete(BuyerRequirement).where(BuyerRequirement.id.in_(req_ids)))

        db.execute(delete(LabProfile).where(LabProfile.business_id.in_(biz_ids)))
        db.execute(delete(BusinessMember).where(BusinessMember.business_id.in_(biz_ids)))
        db.execute(delete(Business).where(Business.id.in_(biz_ids)))

    if user_ids:
        db.execute(delete(User).where(User.id.in_(user_ids)))

    if summary is not None:
        if summary.created_profile_ids:
            db.execute(
                delete(ApplicationProfile).where(
                    ApplicationProfile.id.in_(summary.created_profile_ids)
                )
            )
        if summary.created_category_ids:
            db.execute(
                delete(MaterialCategory).where(
                    MaterialCategory.id.in_(summary.created_category_ids)
                )
            )

    db.commit()
