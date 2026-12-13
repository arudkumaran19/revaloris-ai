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

export interface GroundedApplicationExplanationData {
  discovery: ApplicationDiscoveryData
  summary: string
  cited_source_ids: string[]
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

export interface MaterialUpdatePayload {
  material_name?: string
  category_code?: string
  source_process?: string
  description?: string
  quantity?: number
  unit?: QuantityUnit
  availability_frequency?: AvailabilityFrequency
  location?: string
  district?: string
  storage_conditions?: string | null
  contamination_notes?: string | null
  unit_price?: number | null
  price_currency?: string | null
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

export type EvidenceType =
  | 'LAB_CERTIFICATE'
  | 'PROCESS_PHOTO'
  | 'SAFETY_DATA_INFO'
  | 'BUSINESS_REGISTRATION'
  | 'OTHER'

export interface MaterialEvidenceRecord {
  evidence_id: string
  evidence_type: string
  mime_type: string
  file_size_bytes: number
  issuer: string | null
  created_at: string
}

export interface SignedDownloadUrlData {
  evidence_id: string
  download_url: string
  expires_in_seconds: number
  expires_at: string
  mime_type: string
  evidence_type: EvidenceType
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

export interface ValueSensitivityScenario {
  scenario_name: string
  estimated_savings_per_functional_unit: DecimalLike
  delta_from_baseline: DecimalLike
}

export interface ValueExplanationResult {
  calculation: ValueCalculationResult
  primary_cost_driver: string
  sensitivities: ValueSensitivityScenario[]
  explanation: string
}

export type EnquiryStatus =
  | 'SUBMITTED'
  | 'RECEIVED'
  | 'UNDER_DISCUSSION'
  | 'SAMPLE_REQUESTED'
  | 'SAMPLE_RECEIVED'
  | 'TECHNICAL_REVIEW'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'AGREEMENT_REACHED'
  | 'COMPLETED'
  | 'CANCELLED'

export type SampleStatus = 'REQUESTED' | 'DISPATCHED' | 'RECEIVED' | 'TESTED' | 'CANCELLED'

export type ExchangeStatus = 'AGREED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'

export type ImpactVerificationStatus =
  | 'ESTIMATED_POTENTIAL'
  | 'EXCHANGE_RECORDED'
  | 'BASELINE_SUPPORTED'

export type LabVerificationStatus = 'PENDING_VERIFICATION' | 'APPROVED' | 'SUSPENDED' | 'REJECTED'

export type VerificationRequestStatus =
  | 'REQUESTED'
  | 'ASSIGNED'
  | 'SAMPLE_RECEIVED'
  | 'IN_TESTING'
  | 'RESULTS_SUBMITTED'
  | 'CANCELLED'

export type ReportResourceType = 'MATERIAL_PASSPORT' | 'BUSINESS' | 'BUYER_REQUIREMENT'

export type ReportStatus = 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED_ACTION_TAKEN' | 'DISMISSED'

export interface EnquiryCreatePayload {
  match_id: string
  requested_quantity: number
  quantity_unit: QuantityUnit
  proposed_price?: number | null
  currency: string
}

export interface EnquiryCreateResult {
  enquiry_id: string
  status: EnquiryStatus
}

export interface EnquiryStatusUpdatePayload {
  status: EnquiryStatus
  requested_quantity?: number
  proposed_price?: number | null
}

export interface EnquiryRecord {
  enquiry_id: string
  match_id: string
  buyer_business_id: string
  supplier_business_id: string
  requested_quantity: DecimalLike
  quantity_unit: QuantityUnit
  proposed_price: DecimalLike | null
  currency: string
  status: EnquiryStatus
  created_at: string
  updated_at: string
}

export interface EnquiryListData {
  items: EnquiryRecord[]
}

export interface SampleCreateResult {
  sample_id: string
  sample_reference: string
  status: SampleStatus
}

export interface SampleRecord {
  sample_id: string
  enquiry_id: string
  sample_reference: string
  status: SampleStatus
  dispatched_at: string | null
  received_at: string | null
  created_at: string
}

export interface ExchangeAgreementPayload {
  confirmed_quantity: number
  quantity_unit: QuantityUnit
  agreed_price?: number | null
  currency: string
}

export interface ExchangeCompletionPayload {
  confirmed_quantity: number
  quantity_unit: QuantityUnit
  completion_date: string
  completion_evidence_path?: string | null
  baseline_disposal_route?: string | null
}

export interface ExchangeRecord {
  exchange_id: string
  enquiry_id: string
  confirmed_quantity: DecimalLike
  quantity_unit: QuantityUnit
  agreed_price: DecimalLike | null
  currency: string
  status: ExchangeStatus
  completion_date: string | null
  evidence_attached: boolean
  created_at: string
  updated_at: string
}

export interface ImpactRecord {
  impact_record_id: string
  material_quantity: DecimalLike
  quantity_unit: QuantityUnit
  baseline_disposal_route: string | null
  evidence_attached: boolean
  verification_status: ImpactVerificationStatus
  created_at: string
}

export interface ExchangeCompletionResult {
  exchange: ExchangeRecord
  impact_record: ImpactRecord
}

export interface LabScopeEntry {
  attribute_name: string
  methods: string[]
  category_codes: string[]
}

export interface LabProfileCreatePayload {
  accreditation_reference?: string | null
  approved_scope: LabScopeEntry[]
}

export interface LabProfileResult {
  lab_id: string
  verification_status: LabVerificationStatus
}

export interface VerificationRequestCreatePayload {
  passport_id: string
  lab_id?: string | null
  enquiry_id?: string | null
  requested_tests: string[]
}

export interface VerificationRequestRecord {
  verification_request_id: string
  passport_id: string
  lab_id: string | null
  enquiry_id: string | null
  requested_tests: string[]
  status: VerificationRequestStatus
  assigned_at: string | null
  sample_received_at: string | null
  created_at: string
  updated_at: string
}

export interface VerificationRequestListData {
  items: VerificationRequestRecord[]
}

export interface LabTestResultInputPayload {
  attribute_name: string
  result_value?: number | null
  result_text?: string | null
  unit?: AttributeUnit | null
  method: string
  test_date: string
}

export interface LabResultsSubmissionPayload {
  results: LabTestResultInputPayload[]
  report_path?: string | null
}

export interface LabTestResultRecord {
  result_id: string
  attribute_name: string
  result_value: DecimalLike | null
  result_text: string | null
  unit: AttributeUnit | null
  method: string
  test_date: string
  submitted_by: string
  created_at: string
  report_attached: boolean
}

export interface LabResultsSubmissionResult {
  verification_request_id: string
  status: VerificationRequestStatus
  results: LabTestResultRecord[]
}

export interface ReportCreatePayload {
  resource_type: ReportResourceType
  resource_id: string
  reason: string
  details?: string | null
}

export interface ReportCreateResult {
  report_id: string
  status: ReportStatus
}

export interface AdminReportRecord {
  report_id: string
  reporter_id: string
  resource_type: ReportResourceType
  resource_id: string
  reason: string
  details: string | null
  status: ReportStatus
  reviewed_by: string | null
  resolution_note: string | null
  created_at: string
  reviewed_at: string | null
}

export interface AdminReportListData {
  items: AdminReportRecord[]
  total: number
}

export interface AuditLogRecord {
  audit_log_id: string
  actor_id: string | null
  organisation_id: string | null
  action: string
  resource_type: string
  resource_id: string | null
  timestamp: string
  metadata: Record<string, unknown>
}

export interface AuditLogListData {
  items: AuditLogRecord[]
  total: number
}

export interface AdminCategoryRecord {
  id: string
  code: string
  label: string
  description: string | null
  parent_id: string | null
  is_active: boolean
}

export interface DashboardAnalyticsData {
  listings_count: number
  active_requirements: number
  potential_matches: number
  open_enquiries: number
  completed_exchanges: number
  estimated_savings: DecimalLike
  savings_status: 'ESTIMATE'
}

export interface ImpactAnalyticsData {
  registered_quantity: DecimalLike
  matched_quantity: DecimalLike
  completed_exchange_quantity: DecimalLike
  supported_diversion_quantity: DecimalLike
}

export interface AdminBusinessQueueItem {
  business_id: string
  legal_name: string
  business_type: BusinessType
  registration_number: string
  district: string
  verification_status: BusinessVerificationStatus
  created_at: string
}

export interface AdminBusinessListData {
  items: AdminBusinessQueueItem[]
  total: number
}

export interface AdminLabQueueItem {
  lab_id: string
  business_id: string
  legal_name: string
  accreditation_reference: string | null
  verification_status: LabVerificationStatus
  created_at: string
}

export interface AdminLabListData {
  items: AdminLabQueueItem[]
  total: number
}

export interface AdminVerificationRequestItem {
  verification_request_id: string
  passport_id: string
  material_name: string
  lab_id: string | null
  requested_tests: string[]
  status: VerificationRequestStatus
  created_at: string
}

export interface AdminVerificationRequestListData {
  items: AdminVerificationRequestItem[]
  total: number
}
