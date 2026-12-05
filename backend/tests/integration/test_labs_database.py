"""PostgreSQL-backed lab verification lifecycle and ownership tests."""

from collections.abc import Iterator
from datetime import UTC, date, datetime
from decimal import Decimal
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.database.enums import (
    AttributeUnit,
    AvailabilityFrequency,
    BusinessType,
    BusinessVerificationStatus,
    EnquiryStatus,
    EvidenceType,
    LabVerificationStatus,
    ListingStatus,
    MatchEligibilityStatus,
    MembershipRole,
    MembershipStatus,
    ProvenanceSourceType,
    QuantityUnit,
    RequirementStatus,
    SampleStatus,
    VerificationStatus,
)
from app.database.session import SessionLocal
from app.models.audit_log import AuditLog
from app.models.business import Business
from app.models.business_member import BusinessMember
from app.models.buyer_requirement import BuyerRequirement
from app.models.enquiry import Enquiry
from app.models.lab_profile import LabProfile
from app.models.lab_test_result import LabTestResult
from app.models.match import Match
from app.models.material_attribute import MaterialAttribute
from app.models.material_category import MaterialCategory
from app.models.material_evidence import MaterialEvidence
from app.models.material_passport import MaterialPassport
from app.models.sample import Sample
from app.models.user import User
from app.models.verification_request import VerificationRequest
from app.schemas.lab import (
    LabProfileCreateRequest,
    LabProfileVerificationRequest,
    LabResultsSubmissionRequest,
    VerificationRequestCreateRequest,
)
from app.services.lab_verification_service import (
    acknowledge_sample_receipt,
    assign_verification_request,
    create_lab_profile,
    create_verification_request,
    list_assigned_requests,
    start_testing,
    submit_lab_results,
    verify_lab_profile,
)


@pytest.fixture
def lab_workflow_data() -> Iterator[dict[str, object]]:
    db: Session = SessionLocal()
    suffix = uuid4().hex

    supplier_user = User(
        auth_uid=f"lab-supplier-{suffix}",
        email=f"lab-supplier-{suffix}@example.com",
        full_name="Lab workflow supplier",
    )
    buyer_user = User(
        auth_uid=f"lab-buyer-{suffix}",
        email=f"lab-buyer-{suffix}@example.com",
        full_name="Lab workflow buyer",
    )
    lab_user = User(
        auth_uid=f"lab-user-{suffix}",
        email=f"lab-user-{suffix}@example.com",
        full_name="Laboratory analyst",
    )
    inactive_lab_user = User(
        auth_uid=f"lab-inactive-{suffix}",
        email=f"lab-inactive-{suffix}@example.com",
        full_name="Inactive laboratory analyst",
    )
    outsider = User(
        auth_uid=f"lab-outsider-{suffix}",
        email=f"lab-outsider-{suffix}@example.com",
        full_name="Unrelated user",
    )
    admin = User(
        auth_uid=f"lab-admin-{suffix}",
        email=f"lab-admin-{suffix}@example.com",
        full_name="Platform administrator",
        platform_role="ADMIN",
    )

    supplier_business = Business(
        legal_name=f"Lab Supplier {suffix}",
        registration_number=f"LAB-SUP-{suffix}",
        industry_category="Agriculture",
        business_type=BusinessType.SUPPLIER.value,
        business_roles=[MembershipRole.SUPPLIER.value],
        address="Colombo",
        district="Colombo",
        contact_email=f"lab-supplier-business-{suffix}@example.com",
        contact_number="+94112345671",
        representative_name="Supplier",
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    buyer_business = Business(
        legal_name=f"Lab Buyer {suffix}",
        registration_number=f"LAB-BUY-{suffix}",
        industry_category="Manufacturing",
        business_type=BusinessType.BUYER.value,
        business_roles=[MembershipRole.BUYER.value],
        address="Colombo",
        district="Colombo",
        contact_email=f"lab-buyer-business-{suffix}@example.com",
        contact_number="+94112345672",
        representative_name="Buyer",
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    lab_business = Business(
        legal_name=f"Lab Business {suffix}",
        registration_number=f"LAB-ORG-{suffix}",
        industry_category="Testing",
        business_type=BusinessType.LABORATORY.value,
        business_roles=[MembershipRole.LABORATORY.value],
        address="Colombo",
        district="Colombo",
        contact_email=f"lab-business-{suffix}@example.com",
        contact_number="+94112345673",
        representative_name="Lab",
        verification_status=BusinessVerificationStatus.ACTIVE.value,
    )
    category = MaterialCategory(
        code=f"LAB_TEST_{suffix}",
        label="Lab verification test category",
        is_active=True,
    )
    db.add_all(
        [
            supplier_user,
            buyer_user,
            lab_user,
            inactive_lab_user,
            outsider,
            admin,
            supplier_business,
            buyer_business,
            lab_business,
            category,
        ]
    )
    db.flush()

    db.add_all(
        [
            BusinessMember(
                business_id=supplier_business.id,
                user_id=supplier_user.id,
                role=MembershipRole.SUPPLIER.value,
                status=MembershipStatus.ACTIVE.value,
            ),
            BusinessMember(
                business_id=buyer_business.id,
                user_id=buyer_user.id,
                role=MembershipRole.BUYER.value,
                status=MembershipStatus.ACTIVE.value,
            ),
            BusinessMember(
                business_id=lab_business.id,
                user_id=lab_user.id,
                role=MembershipRole.LABORATORY.value,
                status=MembershipStatus.ACTIVE.value,
            ),
            BusinessMember(
                business_id=lab_business.id,
                user_id=inactive_lab_user.id,
                role=MembershipRole.LABORATORY.value,
                status=MembershipStatus.SUSPENDED.value,
            ),
        ]
    )
    db.flush()

    requirement = BuyerRequirement(
        buyer_business_id=buyer_business.id,
        category_id=category.id,
        intended_application="Material testing",
        required_quantity=Decimal("10"),
        quantity_unit=QuantityUnit.KG.value,
        availability_frequency=AvailabilityFrequency.MONTHLY.value,
        specifications={},
        currency="LKR",
        status=RequirementStatus.ACTIVE.value,
    )
    passport = MaterialPassport(
        supplier_business_id=supplier_business.id,
        category_id=category.id,
        material_name="Test material",
        source_process="Material processing",
        description="A test passport for laboratory verification.",
        available_quantity=Decimal("100"),
        quantity_unit=QuantityUnit.KG.value,
        availability_frequency=AvailabilityFrequency.MONTHLY.value,
        location="Colombo",
        district="Colombo",
        listing_status=ListingStatus.PUBLISHED.value,
        verification_status=VerificationStatus.SUPPLIER_DECLARED.value,
    )
    db.add_all([requirement, passport])
    db.flush()

    match = Match(
        matching_run_id=uuid4(),
        passport_id=passport.id,
        requirement_id=requirement.id,
        score=Decimal("50.00"),
        breakdown={},
        eligibility_status=MatchEligibilityStatus.PROVISIONAL.value,
        missing_information=[],
    )
    db.add(match)
    db.flush()

    enquiry = Enquiry(
        match_id=match.id,
        supplier_business_id=supplier_business.id,
        buyer_business_id=buyer_business.id,
        requested_quantity=Decimal("10"),
        quantity_unit=QuantityUnit.KG.value,
        status=EnquiryStatus.SAMPLE_RECEIVED.value,
    )
    db.add(enquiry)
    db.flush()

    sample = Sample(
        enquiry_id=enquiry.id,
        sample_reference=f"LAB-SAMPLE-{suffix}",
        status=SampleStatus.RECEIVED.value,
        received_at=datetime.now(UTC),
    )
    evidence_path = f"lab-private/{suffix}/result.pdf"
    evidence = MaterialEvidence(
        passport_id=passport.id,
        file_path=evidence_path,
        evidence_type=EvidenceType.LAB_CERTIFICATE.value,
        mime_type="application/pdf",
        file_size_bytes=128,
        uploaded_by=lab_user.id,
    )
    supplier_attribute = MaterialAttribute(
        passport_id=passport.id,
        attribute_name="Moisture",
        numeric_value=Decimal("12"),
        unit=AttributeUnit.PERCENT.value,
        source_type=ProvenanceSourceType.SUPPLIER_DECLARED.value,
        verification_status=VerificationStatus.SUPPLIER_DECLARED.value,
    )
    db.add_all([sample, evidence, supplier_attribute])
    db.commit()

    data: dict[str, object] = {
        "db": db,
        "supplier_user": supplier_user,
        "buyer_user": buyer_user,
        "lab_user": lab_user,
        "inactive_lab_user": inactive_lab_user,
        "outsider": outsider,
        "admin": admin,
        "supplier_business": supplier_business,
        "buyer_business": buyer_business,
        "lab_business": lab_business,
        "category": category,
        "passport": passport,
        "enquiry": enquiry,
        "sample": sample,
        "evidence_path": evidence_path,
        "supplier_attribute": supplier_attribute,
    }

    try:
        yield data
    finally:
        db.rollback()
        db.execute(
            delete(AuditLog).where(
                AuditLog.actor_id.in_(
                    [
                        user.id
                        for user in [
                            supplier_user,
                            buyer_user,
                            lab_user,
                            inactive_lab_user,
                            outsider,
                            admin,
                        ]
                    ]
                )
            )
        )
        db.execute(
            delete(LabTestResult).where(
                LabTestResult.verification_request_id.in_(
                    select(VerificationRequest.id).where(
                        VerificationRequest.passport_id == passport.id
                    )
                )
            )
        )
        db.execute(delete(MaterialAttribute).where(MaterialAttribute.passport_id == passport.id))
        db.execute(delete(Sample).where(Sample.enquiry_id == enquiry.id))
        db.execute(
            delete(VerificationRequest).where(VerificationRequest.passport_id == passport.id)
        )
        db.execute(delete(MaterialEvidence).where(MaterialEvidence.passport_id == passport.id))
        db.execute(delete(Enquiry).where(Enquiry.id == enquiry.id))
        db.execute(delete(Match).where(Match.id == match.id))
        db.execute(delete(MaterialPassport).where(MaterialPassport.id == passport.id))
        db.execute(delete(BuyerRequirement).where(BuyerRequirement.id == requirement.id))
        db.execute(delete(LabProfile).where(LabProfile.business_id == lab_business.id))
        db.execute(
            delete(BusinessMember).where(
                BusinessMember.business_id.in_(
                    [supplier_business.id, buyer_business.id, lab_business.id]
                )
            )
        )
        db.execute(
            delete(Business).where(
                Business.id.in_([supplier_business.id, buyer_business.id, lab_business.id])
            )
        )
        db.execute(
            delete(User).where(
                User.id.in_(
                    [
                        supplier_user.id,
                        buyer_user.id,
                        lab_user.id,
                        inactive_lab_user.id,
                        outsider.id,
                        admin.id,
                    ]
                )
            )
        )
        db.execute(delete(MaterialCategory).where(MaterialCategory.id == category.id))
        db.commit()
        db.close()


def test_lab_workflow_appends_verified_results_and_checks_assignment_access(
    lab_workflow_data: dict[str, object],
) -> None:
    db = lab_workflow_data["db"]
    supplier_user = lab_workflow_data["supplier_user"]
    buyer_user = lab_workflow_data["buyer_user"]
    lab_user = lab_workflow_data["lab_user"]
    inactive_lab_user = lab_workflow_data["inactive_lab_user"]
    outsider = lab_workflow_data["outsider"]
    admin = lab_workflow_data["admin"]
    passport = lab_workflow_data["passport"]
    enquiry = lab_workflow_data["enquiry"]
    sample = lab_workflow_data["sample"]
    supplier_attribute = lab_workflow_data["supplier_attribute"]

    assert isinstance(db, Session)
    assert isinstance(supplier_user, User)
    assert isinstance(buyer_user, User)
    assert isinstance(lab_user, User)
    assert isinstance(inactive_lab_user, User)
    assert isinstance(outsider, User)
    assert isinstance(admin, User)
    assert isinstance(passport, MaterialPassport)
    assert isinstance(enquiry, Enquiry)
    assert isinstance(sample, Sample)
    assert isinstance(supplier_attribute, MaterialAttribute)

    profile = create_lab_profile(
        db,
        lab_user,
        LabProfileCreateRequest(
            approved_scope=[
                {
                    "attribute_name": "Moisture",
                    "methods": ["Oven dry"],
                    "category_codes": [lab_workflow_data["category"].code],
                }
            ]
        ),
    )
    verify_lab_profile(
        db,
        lab_workflow_data["admin"],
        profile.id,
        LabProfileVerificationRequest(
            verification_status=LabVerificationStatus.APPROVED,
            reason="Scope verified for integration test.",
        ),
    )

    verification_request = create_verification_request(
        db,
        buyer_user,
        VerificationRequestCreateRequest(
            passport_id=passport.id,
            lab_id=profile.id,
            enquiry_id=enquiry.id,
            requested_tests=["Moisture"],
        ),
    )
    db.refresh(sample)
    assert verification_request.status == "ASSIGNED"
    assert sample.verification_request_id == verification_request.id

    with pytest.raises(HTTPException) as unrelated_request:
        create_verification_request(
            db,
            outsider,
            VerificationRequestCreateRequest(
                passport_id=passport.id,
                requested_tests=["Moisture"],
            ),
        )
    assert unrelated_request.value.status_code == 404

    unassigned_request = create_verification_request(
        db,
        supplier_user,
        VerificationRequestCreateRequest(
            passport_id=passport.id,
            requested_tests=["Moisture"],
        ),
    )
    assert unassigned_request.status == "REQUESTED"
    assigned_request = assign_verification_request(
        db,
        admin,
        unassigned_request.id,
        profile.id,
    )
    assert assigned_request.status == "ASSIGNED"
    assert {item.id for item in list_assigned_requests(db, lab_user)} == {
        verification_request.id,
        assigned_request.id,
    }
    with pytest.raises(HTTPException) as unrelated_list:
        list_assigned_requests(db, outsider)
    assert unrelated_list.value.status_code == 403

    with pytest.raises(HTTPException) as invalid_transition:
        submit_lab_results(
            db,
            lab_user,
            verification_request.id,
            LabResultsSubmissionRequest(
                results=[
                    {
                        "attribute_name": "Moisture",
                        "result_value": "3.25",
                        "unit": "PERCENT",
                        "method": "Oven dry",
                        "test_date": date.today().isoformat(),
                    }
                ]
            ),
        )
    assert invalid_transition.value.status_code == 409

    for unauthorized_user in (outsider, inactive_lab_user):
        with pytest.raises(HTTPException) as unauthorized:
            acknowledge_sample_receipt(
                db,
                unauthorized_user,
                verification_request.id,
                None,
            )
        assert unauthorized.value.status_code == 404

    acknowledge_sample_receipt(db, lab_user, verification_request.id, None)
    start_testing(db, lab_user, verification_request.id)
    invalid_report = LabResultsSubmissionRequest(
        report_path=f"unregistered/{uuid4().hex}.pdf",
        results=[
            {
                "attribute_name": "Moisture",
                "result_value": "3.25",
                "unit": "PERCENT",
                "method": "Oven dry",
                "test_date": date.today().isoformat(),
            }
        ],
    )
    with pytest.raises(HTTPException) as invalid_evidence:
        submit_lab_results(db, lab_user, verification_request.id, invalid_report)
    assert invalid_evidence.value.status_code == 422

    result_request = LabResultsSubmissionRequest(
        report_path=lab_workflow_data["evidence_path"],
        results=[
            {
                "attribute_name": "Moisture",
                "result_value": "3.2500",
                "unit": "PERCENT",
                "method": "Oven dry",
                "test_date": date.today().isoformat(),
            }
        ],
    )
    updated_request, results = submit_lab_results(
        db,
        lab_user,
        verification_request.id,
        result_request,
    )

    db.refresh(sample)
    db.refresh(supplier_attribute)
    saved_results = db.scalars(
        select(MaterialAttribute).where(
            MaterialAttribute.passport_id == passport.id,
            MaterialAttribute.attribute_name == "Moisture",
            MaterialAttribute.source_type == ProvenanceSourceType.LAB_SUBMITTED.value,
        )
    ).all()
    assert updated_request.status == "RESULTS_SUBMITTED"
    assert sample.status == SampleStatus.TESTED.value
    assert supplier_attribute.numeric_value == Decimal("12")
    assert len(saved_results) == 1
    assert saved_results[0].numeric_value == Decimal("3.2500")
    assert saved_results[0].verification_status == VerificationStatus.LAB_VERIFIED.value
    assert results[0].report_path == lab_workflow_data["evidence_path"]
    assert (
        db.scalar(
            select(AuditLog.id).where(
                AuditLog.resource_id == verification_request.id,
                AuditLog.action == "LAB_RESULTS_SUBMITTED",
            )
        )
        is not None
    )
    with pytest.raises(HTTPException) as duplicate_submission:
        submit_lab_results(db, lab_user, verification_request.id, result_request)
    assert duplicate_submission.value.status_code == 409
