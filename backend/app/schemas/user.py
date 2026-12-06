from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr

from app.database.enums import MembershipRole, MembershipStatus, PlatformRole


class MembershipResponse(BaseModel):
    business_id: UUID
    business_name: str
    role: MembershipRole
    status: MembershipStatus


class UserProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: UUID
    email: EmailStr
    full_name: str
    platform_role: PlatformRole | None
    memberships: list[MembershipResponse]
