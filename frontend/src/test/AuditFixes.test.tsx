import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppShell } from '../components/AppShell'
import { ToastProvider } from '../components/ui/Toast'
import { AuthContext, type AuthContextValue } from '../features/auth/authContextStore'
import { EnquiriesPage } from '../features/enquiries/EnquiriesPage'
import { LabWorkspacePage } from '../features/labs/LabWorkspacePage'
import { MaterialsPage } from '../features/materials/MaterialsPage'
import { ModerationPage } from '../features/moderation/ModerationPage'
import { RequirementsPage } from '../features/requirements/RequirementsPage'
import type { UserProfile } from '../lib/types'

function buildProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    user_id: 'user-1',
    email: 'ops@revaloris.example',
    full_name: 'Nimal Perera',
    platform_role: null,
    memberships: [
      {
        business_id: 'biz-supplier',
        business_name: 'Lanka Rice Mills',
        role: 'SUPPLIER',
        status: 'ACTIVE',
      },
    ],
    ...overrides,
  }
}

function renderWithProviders(
  ui: ReactNode,
  profile: UserProfile = buildProfile(),
  initialRoute = '/',
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const authValue: AuthContextValue = {
    session: null,
    accessToken: 'test-token',
    profile,
    isSessionLoading: false,
    isProfileLoading: false,
    isConfigured: true,
    isPasswordRecovery: false,
    profileError: null,
    signIn: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
    refreshProfile: vi.fn(),
  }

  return render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={authValue}>
        <ToastProvider>
          <MemoryRouter initialEntries={[initialRoute]}>{ui}</MemoryRouter>
        </ToastProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('Audit fixes and enterprise workflow verification', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('AppShell ignores INVITED/SUSPENDED memberships and exposes Lab Workspace to active buyers', () => {
    const invitedProfile = buildProfile({
      memberships: [
        {
          business_id: 'biz-1',
          business_name: 'Pending Mill Ltd',
          role: 'SUPPLIER',
          status: 'INVITED',
        },
        {
          business_id: 'biz-2',
          business_name: 'Suspended Buyer Ltd',
          role: 'BUYER',
          status: 'SUSPENDED',
        },
      ],
    })

    const { unmount } = renderWithProviders(
      <AppShell>
        <div>Body</div>
      </AppShell>,
      invitedProfile,
    )

    expect(screen.getByText('Membership pending')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Buyer Matching/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Lab Workspace/i })).not.toBeInTheDocument()
    unmount()

    const activeBuyerProfile = buildProfile({
      memberships: [
        {
          business_id: 'biz-buyer',
          business_name: 'Ceylon Biomass Energy',
          role: 'BUYER',
          status: 'ACTIVE',
        },
      ],
    })

    renderWithProviders(
      <AppShell>
        <div>Body</div>
      </AppShell>,
      activeBuyerProfile,
    )

    expect(screen.getByText('1 organisation')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Lab Workspace/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Buyer Matching/i })).toBeInTheDocument()
  })

  it('RequirementsPage submits canonical required_attributes and renders 0..100 match breakdown bars', async () => {
    const capturedBodies: Record<string, unknown>[] = []

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/api/v1/categories')) {
        return jsonResponse({
          categories: [
            {
              id: 'c1',
              code: 'AGRICULTURAL_BYPRODUCT',
              label: 'Agricultural By-Product',
              parent_id: null,
              is_active: true,
            },
          ],
        })
      }
      if (url.includes('/api/v1/requirements/req-1/matches')) {
        return jsonResponse({
          requirement_id: 'req-1',
          matches: [
            {
              match_id: 'match-1',
              requirement_id: 'req-1',
              passport_id: 'pass-1',
              score: '84.50',
              eligibility: 'ELIGIBLE',
              breakdown: {
                process_compatibility: '85.00',
                quality_compatibility: '88.00',
                quantity_compatibility: '100.00',
                logistics: '75.00',
                economics: '70.00',
                supply_consistency: '80.00',
              },
              missing_information: [],
              explanation: null,
              created_at: '2026-12-01T00:00:00Z',
            },
          ],
        })
      }
      if (url.includes('/api/v1/requirements') && init?.method === 'POST') {
        capturedBodies.push(JSON.parse(String(init.body)) as Record<string, unknown>)
        return jsonResponse({ requirement_id: 'req-new', status: 'ACTIVE' }, 201)
      }
      if (url.includes('/api/v1/requirements')) {
        return jsonResponse({
          items: [
            {
              requirement_id: 'req-1',
              buyer_business_id: 'biz-buyer',
              category_code: 'AGRICULTURAL_BYPRODUCT',
              intended_application: 'Biomass boiler fuel',
              required_quantity: '500',
              quantity_unit: 'KG',
              availability_frequency: 'WEEKLY',
              specifications: {
                required_attributes: [
                  { name: 'moisture_content', max: 14, unit: 'PERCENT', critical: true },
                ],
              },
              conventional_unit_cost: '25',
              budget_per_unit: '15',
              currency: 'LKR',
              preferred_district: 'Kurunegala',
              status: 'ACTIVE',
              created_at: '2026-12-01T00:00:00Z',
              updated_at: '2026-12-01T00:00:00Z',
            },
          ],
        })
      }
      return jsonResponse({})
    })

    vi.stubGlobal('fetch', fetchMock)

    const buyerProfile = buildProfile({
      memberships: [
        {
          business_id: 'biz-buyer',
          business_name: 'Ceylon Biomass Energy',
          role: 'BUYER',
          status: 'ACTIVE',
        },
      ],
    })

    renderWithProviders(<RequirementsPage />, buyerProfile)

    expect(await screen.findByText('Biomass boiler fuel')).toBeInTheDocument()
    expect(screen.getByText('Max moisture: 14%')).toBeInTheDocument()

    // Calculate matches and confirm 0..100 breakdown scale
    fireEvent.click(screen.getByRole('button', { name: /Calculate matches/i }))
    expect(await screen.findByText('85.0 / 100')).toBeInTheDocument()
    expect(screen.getByText(/Process compatibility \(30% weight\)/i)).toBeInTheDocument()

    // Create a requirement and verify canonical required_attributes payload
    fireEvent.click(screen.getByRole('button', { name: /New requirement/i }))
    fireEvent.change(screen.getByLabelText(/Intended industrial application/i), {
      target: { value: 'Briquette production' },
    })
    fireEvent.click(screen.getByLabelText(/Require laboratory-verified moisture result/i))
    fireEvent.click(screen.getByRole('button', { name: /Save requirement/i }))

    await waitFor(() => {
      expect(capturedBodies.length).toBeGreaterThan(0)
    })

    expect(capturedBodies[0]?.specifications).toEqual({
      required_attributes: [
        {
          name: 'moisture_content',
          max: 15,
          unit: 'PERCENT',
          critical: true,
          required_verification_status: 'LAB_VERIFIED',
        },
      ],
    })
  })

  it('MaterialsPage supports inline listing edits via PATCH and downloads evidence without window.open', async () => {
    const patchedPayloads: Record<string, unknown>[] = []
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/api/v1/categories')) {
        return jsonResponse({ categories: [] })
      }
      if (url.includes('/api/v1/materials/pass-1') && init?.method === 'PATCH') {
        const parsed = JSON.parse(String(init.body)) as Record<string, unknown>
        patchedPayloads.push(parsed)
        return jsonResponse({
          passport_id: 'pass-1',
          material_name: parsed.material_name,
        })
      }
      if (url.includes('/api/v1/evidence/ev-1/download-url')) {
        return jsonResponse({
          evidence_id: 'ev-1',
          download_url: 'https://storage.example/signed-doc.pdf',
          expires_in_seconds: 120,
          expires_at: '2026-12-10T08:00:00Z',
          mime_type: 'application/pdf',
          evidence_type: 'LAB_CERTIFICATE',
        })
      }
      if (url.includes('/api/v1/materials')) {
        return jsonResponse({
          items: [
            {
              passport_id: 'pass-1',
              supplier_business_id: 'biz-supplier',
              category_code: 'AGRICULTURAL_BYPRODUCT',
              material_name: 'Dry Rice Husk',
              source_process: 'Milling',
              description: 'Clean dry rice husk from parboiled milling.',
              quantity: '800',
              unit: 'KG',
              availability_frequency: 'WEEKLY',
              location: 'Mill Zone',
              district: 'Kurunegala',
              storage_conditions: 'Dry shed',
              contamination_notes: 'None',
              unit_price: '12',
              price_currency: 'LKR',
              listing_status: 'DRAFT',
              verification_status: 'UNVERIFIED',
              attributes: [],
              evidence: [
                {
                  evidence_id: 'ev-1',
                  evidence_type: 'LAB_CERTIFICATE',
                  mime_type: 'application/pdf',
                  file_size_bytes: 2048,
                  issuer: 'ITI Lab',
                  created_at: '2026-12-01T00:00:00Z',
                },
              ],
              created_at: '2026-12-01T00:00:00Z',
              updated_at: '2026-12-01T00:00:00Z',
            },
          ],
          total: 1,
          page: 1,
          page_size: 20,
        })
      }
      return jsonResponse({})
    })

    vi.stubGlobal('fetch', fetchMock)

    renderWithProviders(<MaterialsPage />, buildProfile())

    expect(await screen.findByText('Dry Rice Husk')).toBeInTheDocument()

    // Download evidence via anchor click, not window.open
    fireEvent.click(screen.getByRole('button', { name: /Signed download/i }))
    await waitFor(() => {
      expect(screen.getByText(/Signed download link opened/i)).toBeInTheDocument()
    })
    expect(openSpy).not.toHaveBeenCalled()

    // Open inline editor and save PATCH update
    fireEvent.click(screen.getByRole('button', { name: /Edit listing/i }))
    const nameInput = screen.getByDisplayValue('Dry Rice Husk')
    fireEvent.change(nameInput, { target: { value: 'Screened Dry Rice Husk' } })
    fireEvent.click(screen.getByRole('button', { name: /Save changes/i }))

    await waitFor(() => {
      expect(patchedPayloads.length).toBeGreaterThan(0)
    })
    expect(patchedPayloads[0]?.material_name).toBe('Screened Dry Rice Husk')
  })

  it('EnquiriesPage gates buttons by active party role and uses today UTC date for completion', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/v1/enquiries')) {
        return jsonResponse({
          items: [
            {
              enquiry_id: 'enq-1',
              match_id: 'match-1',
              buyer_business_id: 'biz-buyer',
              supplier_business_id: 'biz-supplier',
              requested_quantity: '500',
              quantity_unit: 'KG',
              proposed_price: '12',
              currency: 'LKR',
              status: 'SUBMITTED',
              created_at: '2026-12-01T00:00:00Z',
              updated_at: '2026-12-01T00:00:00Z',
            },
          ],
        })
      }
      return jsonResponse({})
    })

    vi.stubGlobal('fetch', fetchMock)

    const buyerOnlyProfile = buildProfile({
      memberships: [
        {
          business_id: 'biz-buyer',
          business_name: 'Ceylon Biomass Energy',
          role: 'BUYER',
          status: 'ACTIVE',
        },
      ],
    })

    renderWithProviders(<EnquiriesPage />, buyerOnlyProfile)

    expect(await screen.findByText('enq-1')).toBeInTheDocument()
    // Buyer sees Cancel enquiry, NOT supplier-only Mark as received
    expect(screen.getByRole('button', { name: /Cancel enquiry/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Mark as received/i })).not.toBeInTheDocument()

    // Check dynamic UTC date default on tools tab
    fireEvent.click(screen.getByRole('tab', { name: /Create enquiry & sample dispatch/i }))
    const dateInput = screen.getByLabelText(/Completion date/i) as HTMLInputElement
    expect(dateInput.value).toBe(new Date().toISOString().slice(0, 10))
  })

  it('LabWorkspacePage derives custody steps dynamically and renders lab certificate upload', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/v1/lab/requests')) {
        return jsonResponse({
          items: [
            {
              verification_request_id: 'vr-1',
              passport_id: 'pass-99',
              lab_id: 'lab-1',
              enquiry_id: null,
              requested_tests: ['moisture_content'],
              status: 'RESULTS_SUBMITTED',
              assigned_at: '2026-12-01T00:00:00Z',
              sample_received_at: '2026-12-02T00:00:00Z',
              created_at: '2026-12-01T00:00:00Z',
              updated_at: '2026-12-03T00:00:00Z',
            },
          ],
        })
      }
      return jsonResponse({})
    })

    vi.stubGlobal('fetch', fetchMock)

    const labProfile = buildProfile({
      memberships: [
        {
          business_id: 'biz-lab',
          business_name: 'Sri Lanka Testing Lab',
          role: 'LABORATORY',
          status: 'ACTIVE',
        },
      ],
    })

    renderWithProviders(<LabWorkspacePage />, labProfile)

    expect(await screen.findByText('vr-1')).toBeInTheDocument()
    expect(screen.getByText(/Attach laboratory certificate/i)).toBeInTheDocument()
    expect(screen.getByText('pass-99')).toBeInTheDocument()

    const dateInput = screen.getByLabelText(/Test date/i) as HTMLInputElement
    expect(dateInput.value).toBe(new Date().toISOString().slice(0, 10))
  })

  it('ModerationPage renders material suspension, taxonomy governance, and resolution note controls', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/v1/admin/reports')) {
        return jsonResponse({ items: [] })
      }
      if (url.includes('/api/v1/admin/audit-logs')) {
        return jsonResponse({ items: [] })
      }
      if (url.includes('/api/v1/categories')) {
        return jsonResponse({
          categories: [
            {
              id: 'c1',
              code: 'AGRICULTURAL_BYPRODUCT',
              label: 'Agricultural By-Product',
              parent_id: null,
              is_active: true,
            },
          ],
        })
      }
      return jsonResponse({})
    })

    vi.stubGlobal('fetch', fetchMock)

    const adminProfile = buildProfile({
      platform_role: 'ADMIN',
      memberships: [],
    })

    renderWithProviders(<ModerationPage />, adminProfile)

    expect(await screen.findByText('Suspend material listing')).toBeInTheDocument()
    expect(screen.getByText('Material taxonomy governance')).toBeInTheDocument()
    expect(screen.getByLabelText(/Resolution note/i)).toBeInTheDocument()
    expect(await screen.findByText('AGRICULTURAL_BYPRODUCT')).toBeInTheDocument()
  })
})
