import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppShell } from '../components/AppShell'
import { ToastProvider } from '../components/ui/Toast'
import { ApplicationsPage } from '../features/applications/ApplicationsPage'
import { AuthContext, type AuthContextValue } from '../features/auth/authContextStore'
import { OnboardingPage } from '../features/businesses/OnboardingPage'
import { CategoriesPage, OverviewPage } from '../features/categories/OverviewAndCategoriesPage'
import { EnquiriesPage } from '../features/enquiries/EnquiriesPage'
import { LabWorkspacePage } from '../features/labs/LabWorkspacePage'
import { MaterialsPage } from '../features/materials/MaterialsPage'
import { ModerationPage } from '../features/moderation/ModerationPage'
import { RequirementsPage } from '../features/requirements/RequirementsPage'
import { ValueCalculatorPage } from '../features/value/ValueCalculatorPage'
import type {
  AdminReportRecord,
  ApplicationProfileItem,
  AuditLogRecord,
  BusinessRecord,
  DashboardAnalyticsData,
  EnquiryRecord,
  ImpactAnalyticsData,
  MaterialCategory,
  MaterialRecord,
  RequirementRecord,
  UserProfile,
  ValueCalculationResult,
  VerificationRequestRecord,
} from '../lib/types'

const SAMPLE_CATEGORIES: MaterialCategory[] = [
  {
    id: 'cat-1',
    code: 'AGRICULTURAL_BIOMASS',
    label: 'Agricultural Biomass',
    parent_id: null,
    is_active: true,
  },
  {
    id: 'cat-2',
    code: 'TIMBER_SAWDUST',
    label: 'Timber & Sawdust',
    parent_id: null,
    is_active: true,
  },
]

const SAMPLE_BUSINESSES: BusinessRecord[] = [
  {
    business_id: '11111111-1111-4111-8111-111111111111',
    legal_name: 'Green Agro Industries Ltd',
    registration_number: 'PV-002145',
    industry_category: 'Rice Milling',
    business_type: 'HYBRID',
    business_roles: ['SUPPLIER', 'BUYER', 'LABORATORY'],
    address: 'Plot 14, Mill Zone',
    district: 'Kurunegala',
    contact_email: 'ops@greenagro.example',
    contact_number: '+94 37 222 1000',
    representative_name: 'Amara Perera',
    verification_status: 'ACTIVE',
  },
]

const SAMPLE_DASHBOARD: DashboardAnalyticsData = {
  listings_count: 12,
  active_requirements: 5,
  potential_matches: 4,
  open_enquiries: 2,
  completed_exchanges: 1,
  estimated_savings: '245000',
  savings_status: 'ESTIMATE',
}

const SAMPLE_IMPACT: ImpactAnalyticsData = {
  registered_quantity: '150',
  matched_quantity: '90',
  completed_exchange_quantity: '45',
  supported_diversion_quantity: '40',
}

const SAMPLE_MATERIALS: MaterialRecord[] = [
  {
    passport_id: '22222222-2222-4222-8222-222222222222',
    supplier_business_id: SAMPLE_BUSINESSES[0].business_id,
    category_code: 'AGRICULTURAL_BIOMASS',
    material_name: 'Parboiled Rice Husk',
    source_process: 'Milling separation',
    description: 'Silica-rich lignocellulosic biomass suitable for industrial thermal recovery.',
    quantity: '45',
    unit: 'TONNE',
    availability_frequency: 'MONTHLY',
    location: 'Mill Zone',
    district: 'Kurunegala',
    storage_conditions: 'Covered dry bay',
    contamination_notes: 'Free from non-organic soil contaminants',
    unit_price: '6500',
    price_currency: 'LKR',
    listing_status: 'PUBLISHED',
    verification_status: 'LAB_VERIFIED',
    attributes: [
      {
        attribute_id: 'attr-1',
        name: 'Moisture Content',
        numeric_value: '9.4',
        text_value: null,
        unit: 'PERCENT',
        source_type: 'LAB_SUBMITTED',
        verification_status: 'LAB_VERIFIED',
        measured_at: '2026-12-01T10:00:00Z',
      },
    ],
    evidence: [
      {
        evidence_id: 'ev-1',
        evidence_type: 'LAB_CERTIFICATE',
        mime_type: 'application/pdf',
        file_size_bytes: 204800,
        issuer: 'SGS Accredited Lab',
        created_at: '2026-12-01T10:05:00Z',
      },
    ],
    created_at: '2026-12-01T08:00:00Z',
    updated_at: '2026-12-01T10:05:00Z',
  },
]

const SAMPLE_APPLICATIONS: ApplicationProfileItem[] = [
  {
    id: 'app-1',
    category_code: 'AGRICULTURAL_BIOMASS',
    material: 'Rice Husk',
    application: 'Industrial Fluidized-Bed Boiler Fuel',
    required_properties: ['Moisture <= 12%', 'Bulk density >= 90 kg/m3'],
    processing_requirements: ['Pneumatic dust extraction'],
    limitations: ['High silica ash slagging above 850C'],
    source_date: '2025-06-01',
    validation_status: 'ESTABLISHED_REFERENCE',
    source_ids: ['SRC-001'],
  },
]

const SAMPLE_REQUIREMENTS: RequirementRecord[] = [
  {
    requirement_id: '33333333-3333-4333-8333-333333333333',
    category_code: 'AGRICULTURAL_BIOMASS',
    intended_application: 'Biomass Boiler Fuel',
    required_quantity: '30',
    quantity_unit: 'TONNE',
    availability_frequency: 'MONTHLY',
    specifications: { moisture_max: '12%' },
    conventional_unit_cost: '9200',
    budget_per_unit: '7200',
    currency: 'LKR',
    preferred_location: 'Mill Zone',
    preferred_district: 'Kurunegala',
    status: 'ACTIVE',
  },
]

const SAMPLE_VALUE_RESULT: ValueCalculationResult = {
  alternative_cost_per_functional_unit: '14282.60869565217391304347826',
  conventional_cost_per_functional_unit: '37717.39130434782608695652174',
  estimated_savings_per_functional_unit: '23434.78260869565217391304348',
  break_even_material_price: '28120.5',
  unit: 'KG',
  currency: 'LKR',
  status: 'ESTIMATE',
  missing_assumptions: [],
  calculation_breakdown: {
    conventional_cost_per_functional_unit: {
      value: '45.00',
      status: 'USER_PROVIDED_UNVERIFIED_ESTIMATE',
    },
    material_cost_per_input_unit: {
      value: '12.00',
      status: 'USER_PROVIDED_UNVERIFIED_ESTIMATE',
    },
    transport_cost_per_input_unit: {
      value: '6.00',
      status: 'USER_PROVIDED_UNVERIFIED_ESTIMATE',
    },
    processing_cost_per_input_unit: {
      value: '8.00',
      status: 'USER_PROVIDED_UNVERIFIED_ESTIMATE',
    },
    testing_cost_per_input_unit: {
      value: '2.00',
      status: 'USER_PROVIDED_UNVERIFIED_ESTIMATE',
    },
    handling_cost_per_input_unit: {
      value: '1.50',
      status: 'USER_PROVIDED_UNVERIFIED_ESTIMATE',
    },
    storage_cost_per_input_unit: {
      value: '1.00',
      status: 'USER_PROVIDED_UNVERIFIED_ESTIMATE',
    },
    usable_yield_ratio: {
      value: '0.85',
      status: 'USER_PROVIDED_UNVERIFIED_ESTIMATE',
    },
    total_alternative_cost_per_input_unit: '30.50',
    other_alternative_cost_per_input_unit: '18.50',
    break_even_note: 'Alternative saves 7.35 LKR per functional unit against baseline.',
  },
}

const SAMPLE_ENQUIRIES: EnquiryRecord[] = [
  {
    enquiry_id: '44444444-4444-4444-8444-444444444444',
    match_id: '55555555-5555-4555-8555-555555555555',
    buyer_business_id: SAMPLE_BUSINESSES[0].business_id,
    supplier_business_id: SAMPLE_BUSINESSES[0].business_id,
    requested_quantity: '25',
    quantity_unit: 'TONNE',
    proposed_price: '6500',
    currency: 'LKR',
    status: 'UNDER_DISCUSSION',
    created_at: '2026-12-03T11:00:00Z',
    updated_at: '2026-12-03T11:30:00Z',
  },
]

const SAMPLE_LAB_REQUESTS: VerificationRequestRecord[] = [
  {
    verification_request_id: '66666666-6666-4666-8666-666666666666',
    passport_id: SAMPLE_MATERIALS[0].passport_id,
    lab_id: '77777777-7777-4777-8777-777777777777',
    enquiry_id: null,
    requested_tests: ['Moisture Content', 'Calorific Value'],
    status: 'ASSIGNED',
    assigned_at: '2026-12-04T08:00:00Z',
    sample_received_at: null,
    created_at: '2026-12-04T07:45:00Z',
    updated_at: '2026-12-04T08:00:00Z',
  },
]

const SAMPLE_REPORTS: AdminReportRecord[] = [
  {
    report_id: '88888888-8888-4888-8888-888888888888',
    reporter_id: 'user-1',
    resource_type: 'MATERIAL_PASSPORT',
    resource_id: SAMPLE_MATERIALS[0].passport_id,
    reason: 'Verify attached silica ash certificate date.',
    details: 'Certificate stamp date mismatch flagged for review.',
    status: 'OPEN',
    reviewed_by: null,
    resolution_note: null,
    created_at: '2026-12-05T10:00:00Z',
    reviewed_at: null,
  },
]

const SAMPLE_AUDIT_LOGS: AuditLogRecord[] = [
  {
    audit_log_id: '99999999-9999-4999-8999-999999999999',
    actor_id: 'user-admin',
    organisation_id: SAMPLE_BUSINESSES[0].business_id,
    action: 'BUSINESS_VERIFIED',
    resource_type: 'BUSINESS',
    resource_id: SAMPLE_BUSINESSES[0].business_id,
    timestamp: '2026-12-05T10:30:00Z',
    metadata: { decision: 'ACTIVE' },
  },
]

const TEST_PROFILE: UserProfile = {
  user_id: 'user-1',
  email: 'ops@greenagro.example',
  full_name: 'Amara Perera',
  platform_role: 'ADMIN',
  memberships: [
    {
      business_id: SAMPLE_BUSINESSES[0].business_id,
      business_name: 'Green Agro Industries Ltd',
      role: 'SUPPLIER',
      status: 'ACTIVE',
    },
    {
      business_id: SAMPLE_BUSINESSES[0].business_id,
      business_name: 'Green Agro Industries Ltd',
      role: 'BUYER',
      status: 'ACTIVE',
    },
    {
      business_id: SAMPLE_BUSINESSES[0].business_id,
      business_name: 'Green Agro Industries Ltd',
      role: 'LABORATORY',
      status: 'ACTIVE',
    },
  ],
}

function makeAuthValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    session: null,
    accessToken: 'test-access-token',
    profile: TEST_PROFILE,
    isSessionLoading: false,
    isProfileLoading: false,
    profileError: null,
    isConfigured: true,
    signIn: vi.fn(async () => {}),
    signUp: vi.fn(async () => 'ok'),
    signOut: vi.fn(async () => {}),
    refreshProfile: vi.fn(async () => {}),
    ...overrides,
  }
}

function renderWithProviders(ui: ReactNode, initialEntries: string[] = ['/']) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  return render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={makeAuthValue()}>
        <ToastProvider>
          <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
        </ToastProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

function envelope(data: unknown) {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('Enterprise workspace pages and AppShell', () => {
  beforeEach(() => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      if (url.includes('/api/v1/categories')) return envelope({ categories: SAMPLE_CATEGORIES })
      if (url.includes('/api/v1/businesses/me')) return envelope({ businesses: SAMPLE_BUSINESSES })
      if (url.includes('/api/v1/analytics/dashboard')) return envelope(SAMPLE_DASHBOARD)
      if (url.includes('/api/v1/analytics/impact')) return envelope(SAMPLE_IMPACT)
      if (url.includes('/api/v1/applications')) {
        return envelope({
          applications: SAMPLE_APPLICATIONS,
          grounded_count: 1,
          notice: 'Curated application guidance backed by verified references.',
        })
      }
      if (url.includes('/api/v1/materials')) {
        return envelope({ items: SAMPLE_MATERIALS, page: 1, page_size: 20, total: 1 })
      }
      if (url.includes('/api/v1/requirements')) {
        return envelope({ items: SAMPLE_REQUIREMENTS })
      }
      if (url.includes('/api/v1/value/calculate')) {
        return envelope(SAMPLE_VALUE_RESULT)
      }
      if (url.includes('/api/v1/enquiries')) {
        return envelope({ items: SAMPLE_ENQUIRIES })
      }
      if (url.includes('/api/v1/lab/requests')) {
        return envelope({ items: SAMPLE_LAB_REQUESTS })
      }
      if (url.includes('/api/v1/admin/reports')) {
        return envelope({ items: SAMPLE_REPORTS })
      }
      if (url.includes('/api/v1/admin/audit-logs')) {
        return envelope({ items: SAMPLE_AUDIT_LOGS, page: 1, page_size: 50, total: 1 })
      }
      return envelope({})
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders AppShell grouped navigation with 44px mobile drawer control and admin access', () => {
    renderWithProviders(
      <AppShell>
        <div>Workspace child</div>
      </AppShell>,
    )

    expect(screen.getByText('Workspace child')).toBeInTheDocument()
    expect(screen.getAllByText('Marketplace').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Trade & Verification').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Organisation').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByRole('link', { name: /Moderation & Audit/i }).length).toBeGreaterThanOrEqual(
      1,
    )
    const menuBtn = screen.getByRole('button', { name: /Open navigation menu/i })
    expect(menuBtn.className).toContain('min-h-11')
    expect(menuBtn.className).toContain('min-w-11')
  })

  it('renders OverviewPage metrics, impact ledger, and collapsible concern disclosure', async () => {
    renderWithProviders(<OverviewPage />)

    await waitFor(() => {
      expect(screen.getByText('Operational overview')).toBeInTheDocument()
      expect(screen.getByText('Active Listings')).toBeInTheDocument()
      expect(screen.getByText('Circular volume & impact separation')).toBeInTheDocument()
    })

    const reportToggle = screen.getByRole('button', { name: /Report a concern/i })
    fireEvent.click(reportToggle)
    expect(screen.getByRole('button', { name: /Submit moderation report/i })).toBeInTheDocument()
  })

  it('renders CategoriesPage and filters active taxonomy records', async () => {
    renderWithProviders(<CategoriesPage />)

    await waitFor(() => {
      expect(screen.getByText('Agricultural Biomass')).toBeInTheDocument()
      expect(screen.getByText('Timber & Sawdust')).toBeInTheDocument()
    })

    fireEvent.change(screen.getByLabelText(/Filter categories/i), {
      target: { value: 'Timber' },
    })
    expect(screen.queryByText('Agricultural Biomass')).not.toBeInTheDocument()
    expect(screen.getByText('Timber & Sawdust')).toBeInTheDocument()
  })

  it('renders OnboardingPage with registered organisation cards', async () => {
    renderWithProviders(<OnboardingPage />)

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Business onboarding & verification status/i }),
      ).toBeInTheDocument()
      expect(screen.getByText('Green Agro Industries Ltd')).toBeInTheDocument()
    })
  })

  it('renders MaterialsPage Operate tabs and expandable specs disclosure', async () => {
    renderWithProviders(<MaterialsPage />)

    await waitFor(() => {
      expect(screen.getByText('Parboiled Rice Husk')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: /Process & storage specs/i }))
    expect(screen.getByText('Milling separation')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: /AI draft & create passport/i }))
    expect(screen.getByRole('heading', { name: /AI-assisted draft extractor/i })).toBeInTheDocument()
  })

  it('renders ApplicationsPage curated knowledge profiles with progressive disclosure', async () => {
    renderWithProviders(<ApplicationsPage />)

    await waitFor(() => {
      expect(screen.getByText('Curated application knowledge')).toBeInTheDocument()
      expect(screen.getByText(/Industrial Fluidized-Bed Boiler Fuel/i)).toBeInTheDocument()
    })

    expect(screen.queryByText('Pneumatic dust extraction')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Processing & technical limits/i }))
    expect(screen.getByText('Pneumatic dust extraction')).toBeInTheDocument()
  })

  it('renders RequirementsPage and toggles new requirement form disclosure', async () => {
    renderWithProviders(<RequirementsPage />)

    await waitFor(() => {
      expect(screen.getByText('Buyer requirements & matching')).toBeInTheDocument()
      expect(screen.getByText('Biomass Boiler Fuel')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: /New requirement/i }))
    expect(screen.getByRole('button', { name: /Save requirement/i })).toBeInTheDocument()
  })

  it('renders ValueCalculatorPage scenarios and displays deterministic ESTIMATE output', async () => {
    renderWithProviders(<ValueCalculatorPage />)

    fireEvent.click(screen.getByRole('button', { name: /Wood pellet conversion/i }))
    fireEvent.click(screen.getByRole('button', { name: /Calculate estimate/i }))

    await waitFor(() => {
      expect(screen.getByText(/Estimated economic breakdown/i)).toBeInTheDocument()
      expect(screen.getAllByText(/14,282\.61 LKR/i).length).toBeGreaterThanOrEqual(1)
      expect(screen.queryByText(/60869565/)).not.toBeInTheDocument()
    })
  })

  it('renders EnquiriesPage focused tabs cleanly', async () => {
    renderWithProviders(<EnquiriesPage />)

    await waitFor(() => {
      expect(screen.getByText(/Enquiries, samples & completed exchanges/i)).toBeInTheDocument()
      expect(screen.getByRole('tab', { name: /Active enquiries/i })).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('tab', { name: /Create enquiry & sample dispatch/i }))
    expect(screen.getByRole('heading', { name: /Create buyer enquiry/i })).toBeInTheDocument()
  })

  it('renders graceful buyer access restriction notice when supplier opens RequirementsPage', async () => {
    const supplierOnlyAuth = makeAuthValue({
      profile: {
        ...TEST_PROFILE,
        platform_role: null,
        memberships: [
          {
            business_id: SAMPLE_BUSINESSES[0].business_id,
            business_name: 'Green Agro Industries Ltd',
            role: 'SUPPLIER',
            status: 'ACTIVE',
          },
        ],
      },
    })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <AuthContext.Provider value={supplierOnlyAuth}>
          <ToastProvider>
            <MemoryRouter>
              <RequirementsPage />
            </MemoryRouter>
          </ToastProvider>
        </AuthContext.Provider>
      </QueryClientProvider>,
    )

    expect(
      screen.getByRole('heading', { name: /Buyer membership required/i }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /New requirement/i })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Manage organisations/i })).toBeInTheDocument()
  })

  it('renders LabWorkspacePage assigned queue and lab scope tabs', async () => {
    renderWithProviders(<LabWorkspacePage />)

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Laboratory accreditation & verification results/i }),
      ).toBeInTheDocument()
      expect(screen.getByText(/Moisture Content, Calorific Value/i)).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('tab', { name: /Lab scope & request verification/i }))
    expect(screen.getByRole('heading', { name: /Register testing laboratory scope/i })).toBeInTheDocument()
  })

  it('renders ModerationPage summary metrics, labeled forms, report filters, and audit trail', async () => {
    renderWithProviders(<ModerationPage />)

    await waitFor(() => {
      expect(screen.getByText('Platform moderation & audit trail')).toBeInTheDocument()
      expect(screen.getByText('Open reports')).toBeInTheDocument()
      expect(screen.getByText('Verify attached silica ash certificate date.')).toBeInTheDocument()
      expect(screen.getByText('BUSINESS_VERIFIED')).toBeInTheDocument()
    })

    expect(screen.getByLabelText('Business ID')).toBeInTheDocument()
    expect(screen.getByLabelText('Lab profile ID')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/Filter by report status/i), {
      target: { value: 'DISMISSED' },
    })
    expect(screen.queryByText('Verify attached silica ash certificate date.')).not.toBeInTheDocument()
    expect(screen.getByText('No matching moderation reports')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/Filter audit events/i), {
      target: { value: 'LAB_UNKNOWN' },
    })
    expect(screen.queryByText('BUSINESS_VERIFIED')).not.toBeInTheDocument()
  })
})
