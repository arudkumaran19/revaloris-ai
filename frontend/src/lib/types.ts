export type PlatformRole = 'ADMIN'

export type BusinessType = 'SUPPLIER' | 'BUYER' | 'LABORATORY' | 'HYBRID'

export type BusinessVerificationStatus =
  | 'PENDING_VERIFICATION'
  | 'INFO_REQUESTED'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'REJECTED'

export type MembershipRole = 'SUPPLIER' | 'BUYER' | 'LABORATORY'

export type MembershipStatus = 'ACTIVE' | 'INVITED' | 'SUSPENDED'

export type QuantityUnit = 'KG' | 'TONNE' | 'LITER' | 'CUBIC_METER' | 'UNIT'

export type AttributeUnit =
  | QuantityUnit
  | 'PERCENT'
  | 'MJ_PER_KG'
  | 'MM'
  | 'PH'
  | 'PPM'
  | 'DAYS'
  | 'TEXT'

export type AvailabilityFrequency =
  | 'ONE_OFF'
  | 'DAILY'
  | 'WEEKLY'
  | 'MONTHLY'
  | 'SEASONAL'
  | 'CONTINUOUS'

export type ListingStatus = 'DRAFT' | 'PUBLISHED' | 'PAUSED' | 'SUSPENDED' | 'ARCHIVED'

export type ProvenanceSourceType =
  | 'SUPPLIER_DECLARED'
  | 'AI_EXTRACTED'
  | 'LAB_SUBMITTED'
  | 'SYSTEM_DERIVED'

export type AttributeVerificationStatus =
  | 'UNVERIFIED'
  | 'EVIDENCE_ATTACHED'
  | 'LAB_VERIFIED'
  | 'REJECTED'

export type ApplicationValidationStatus =
  | 'PENDING_SOURCE_VERIFICATION'
  | 'CANDIDATE_WITH_SOURCES'
  | 'ESTABLISHED_REFERENCE'
  | 'REJECTED'

export type MatchEligibilityStatus = 'ELIGIBLE' | 'PROVISIONAL' | 'INELIGIBLE'

export interface ApiSuccessEnvelope<T> {
  success: true
  data: T
}

export interface ApiErrorDetail {
  code: string
  message: string
}

export interface ApiErrorEnvelope {
  success: false
  error: ApiErrorDetail
}

export interface MembershipSummary {
  business_id: string
  business_name: string
  role: MembershipRole
  status: MembershipStatus
}

export interface UserProfile {
  user_id: string
  email: string
  full_name: string
  platform_role: PlatformRole | null
  memberships: MembershipSummary[]
}

export interface BusinessCreatePayload {
  legal_name: string
  registration_number?: string | null
  industry_category?: string | null
  business_type: BusinessType
  business_roles: MembershipRole[]
  membership_role: MembershipRole
  address: string
  district: string
  contact_email: string
  contact_number: string
  representative_name: string
}

export interface BusinessCreateResult {
  business_id: string
  verification_status: BusinessVerificationStatus
}

export interface BusinessRecord {
  business_id: string
  legal_name: string
  registration_number: string | null
  industry_category: string | null
  business_type: BusinessType
  business_roles: string[]
  address: string
  district: string
  contact_email: string
  contact_number: string
  representative_name: string
  verification_status: BusinessVerificationStatus
}

export interface BusinessListData {
  businesses: BusinessRecord[]
}

export interface MaterialCategory {
  id: string
  code: string
  label: string
  parent_id: string | null
  is_active: boolean
}

export interface CategoryListData {
  categories: MaterialCategory[]
}

export interface ApplicationProfileItem {
  id: string
  category_code: string
  material: string
  application: string
  required_properties: string[]
  processing_requirements: string[]
  limitations: string[]
  source_date: string | null
  validation_status: ApplicationValidationStatus
  source_ids: string[]
}

export interface ApplicationDiscoveryData {
  applications: ApplicationProfileItem[]
  grounded_count: number
  notice: string | null
}
