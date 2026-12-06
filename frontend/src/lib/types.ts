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

export type DecimalLike = number | string

export type RequirementStatus = 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'FULFILLED' | 'ARCHIVED'

export interface MaterialExtractionAttribute {
  name: string
  numeric_value: number | null
  text_value: string | null
  unit: AttributeUnit | null
  source_type: 'AI_EXTRACTED'
}

export interface MaterialExtractionDraft {
  material_name: string
  category_code: string | null
  source_process: string | null
  quantity: number | null
  unit: QuantityUnit | null
  availability_frequency: AvailabilityFrequency | null
  attributes: MaterialExtractionAttribute[]
  missing_fields: string[]
  provenance: 'AI_EXTRACTED'
  requires_user_confirmation: true
}

export interface MaterialExtractionRequestPayload {
  description: string
  context?: string | null
}

export interface MaterialAttributeCreatePayload {
  name: string
  numeric_value?: number | null
  text_value?: string | null
  unit?: AttributeUnit | null
  source_type?: 'SUPPLIER_DECLARED'
}

export interface MaterialCreatePayload {
  material_name: string
  category_code: string
  source_process: string
  description: string
  quantity: number
  unit: QuantityUnit
  availability_frequency: AvailabilityFrequency
  location: string
  district: string
  storage_conditions?: string | null
  contamination_notes?: string | null
  unit_price?: number | null
  price_currency?: string | null
  attributes?: MaterialAttributeCreatePayload[]
}

export interface MaterialCreateResult {
  passport_id: string
  listing_status: ListingStatus
  verification_status: AttributeVerificationStatus
}

export interface MaterialAttributeRecord {
  attribute_id: string
  name: string
  numeric_value: DecimalLike | null
  text_value: string | null
  unit: AttributeUnit | null
  source_type: ProvenanceSourceType
  verification_status: AttributeVerificationStatus
  measured_at: string | null
}

export interface MaterialEvidenceRecord {
  evidence_id: string
  evidence_type: string
  mime_type: string
  file_size_bytes: number
  issuer: string | null
  created_at: string
}

export interface MaterialRecord {
  passport_id: string
  supplier_business_id: string
  category_code: string
  material_name: string
  source_process: string
  description: string
  quantity: DecimalLike
  unit: QuantityUnit
  availability_frequency: AvailabilityFrequency
  location: string
  district: string
  storage_conditions: string | null
  contamination_notes: string | null
  unit_price: DecimalLike | null
  price_currency: string | null
  listing_status: ListingStatus
  verification_status: AttributeVerificationStatus
  attributes: MaterialAttributeRecord[]
  evidence: MaterialEvidenceRecord[]
  created_at: string
  updated_at: string
}

export interface MaterialListData {
  items: MaterialRecord[]
  total: number
  page: number
  page_size: number
}

export interface RequirementCreatePayload {
  category_code: string
  intended_application: string
  required_quantity: number
  quantity_unit: QuantityUnit
  availability_frequency?: AvailabilityFrequency | null
  specifications: Record<string, unknown>
  conventional_unit_cost?: number | null
  budget_per_unit?: number | null
  currency?: string
  preferred_location?: string | null
  preferred_district?: string | null
  status?: RequirementStatus
}

export interface RequirementCreateResult {
  requirement_id: string
  status: RequirementStatus
}

export interface RequirementRecord {
  requirement_id: string
  category_code: string
  intended_application: string
  required_quantity: DecimalLike
  quantity_unit: QuantityUnit
  availability_frequency: AvailabilityFrequency | null
  specifications: Record<string, unknown>
  conventional_unit_cost: DecimalLike | null
  budget_per_unit: DecimalLike | null
  currency: string
  preferred_location: string | null
  preferred_district: string | null
  status: RequirementStatus
}

export interface RequirementListData {
  items: RequirementRecord[]
}

export interface MatchBreakdown {
  process_compatibility: number
  quality_compatibility: number
  quantity_compatibility: number
  logistics: number
  economics: number
  supply_consistency: number
}

export interface MatchRecord {
  match_id: string
  eligibility: MatchEligibilityStatus
  score: number
  breakdown: MatchBreakdown
  missing_information: string[]
  explanation: string | null
}

export interface MatchRunData {
  requirement_id: string
  matches: MatchRecord[]
}

export interface ValueCalculationPayload {
  conventional_cost_per_unit: number
  material_cost: number
  transport_cost: number
  processing_cost: number
  testing_cost: number
  handling_cost: number
  storage_cost: number
  usable_yield_ratio: number
  unit: QuantityUnit
  currency: string
}

export interface ValueInputEstimate {
  value: DecimalLike
  status: 'USER_PROVIDED_UNVERIFIED_ESTIMATE'
}

export interface ValueCalculationBreakdown {
  conventional_cost_per_functional_unit: ValueInputEstimate
  material_cost_per_input_unit: ValueInputEstimate
  transport_cost_per_input_unit: ValueInputEstimate
  processing_cost_per_input_unit: ValueInputEstimate
  testing_cost_per_input_unit: ValueInputEstimate
  handling_cost_per_input_unit: ValueInputEstimate
  storage_cost_per_input_unit: ValueInputEstimate
  usable_yield_ratio: ValueInputEstimate
  total_alternative_cost_per_input_unit: DecimalLike
  other_alternative_cost_per_input_unit: DecimalLike
  break_even_note: string | null
}

export interface ValueCalculationResult {
  alternative_cost_per_functional_unit: DecimalLike
  conventional_cost_per_functional_unit: DecimalLike
  estimated_savings_per_functional_unit: DecimalLike
  break_even_material_price: DecimalLike
  calculation_breakdown: ValueCalculationBreakdown
  unit: QuantityUnit
  currency: string
  status: 'ESTIMATE'
  missing_assumptions: string[]
}
