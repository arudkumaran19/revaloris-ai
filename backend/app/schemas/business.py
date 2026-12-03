from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    model_validator,
)

from app.database.enums import (
    BusinessType,
    BusinessVerificationStatus,
    MembershipRole,
)


class BusinessCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    legal_name: str = Field(min_length=2, max_length=255)
    registration_number: str | None = Field(default=None, max_length=100)
    industry_category: str | None = Field(default=None, max_length=150)
    business_type: BusinessType
    business_roles: list[MembershipRole] = Field(min_length=1)
    membership_role: MembershipRole
    address: str = Field(min_length=5, max_length=500)
    district: str = Field(min_length=2, max_length=100)
    contact_email: EmailStr
    contact_number: str = Field(min_length=7, max_length=30)
    representative_name: str = Field(min_length=2, max_length=255)

    @model_validator(mode="after")
    def validate_membership_role(self):
        if self.membership_role not in self.business_roles:
            raise ValueError("membership_role must be included in business_roles")
        return self


class BusinessCreateResponse(BaseModel):
    business_id: UUID
    verification_status: BusinessVerificationStatus


class BusinessResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    business_id: UUID
    legal_name: str
    registration_number: str | None
    industry_category: str | None
    business_type: BusinessType
    business_roles: list[str]
    address: str
    district: str
    contact_email: EmailStr
    contact_number: str
    representative_name: str
    verification_status: BusinessVerificationStatus


class BusinessListResponse(BaseModel):
    businesses: list[BusinessResponse]
