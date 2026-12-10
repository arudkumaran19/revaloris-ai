import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppShell } from '../components/AppShell'
import { StatusBanner } from '../components/ui/StatusBanner'
import { ToastProvider } from '../components/ui/Toast'
import { AuthGate } from '../features/auth/AuthGate'
import { AuthContext, type AuthContextValue } from '../features/auth/authContextStore'
import { OnboardingPage } from '../features/businesses/OnboardingPage'
import { EnquiriesPage } from '../features/enquiries/EnquiriesPage'
import { LabWorkspacePage } from '../features/labs/LabWorkspacePage'
import { ValueCalculatorPage } from '../features/value/ValueCalculatorPage'
import type { UserProfile } from '../lib/types'

function buildProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    user_id: 'user-ui-1',
    email: 'ops@lankaricemills.lk',
    full_name: 'Nimal Perera',
    platform_role: null,
    memberships: [
      {
        business_id: 'biz-sup-1',
        business_name: 'Lanka Rice Mills Ltd',
        role: 'SUPPLIER',
        status: 'ACTIVE',
      },
    ],
    ...overrides,
  }
}

function renderWithWorkspace(
  ui: ReactNode,
  {
    profile = buildProfile(),
    initialRoute = '/',
  }: { profile?: UserProfile | null; initialRoute?: string } = {},
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const authValue: AuthContextValue = {
    session: profile ? ({ access_token: 'test-token' } as AuthContextValue['session']) : null,
    accessToken: profile ? 'test-token' : null,
    profile,
    isSessionLoading: false,
    isProfileLoading: false,
    profileError: null,
    isConfigured: true,
    isPasswordRecovery: false,
    signIn: vi.fn(),
    signUp: vi.fn(),
    requestPasswordReset: vi.fn(),
    completePasswordRecovery: vi.fn(),
    cancelPasswordRecovery: vi.fn(),
    signOut: vi.fn(),
    refreshProfile: vi.fn(),
  }

  return render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={authValue}>
        <ToastProvider>
          <MemoryRouter initialEntries={[initialRoute]}>{ui}</MemoryRouter>
        </ToastProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

function mockFetchJson(routes: Record<string, unknown>) {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = typeof input === 'string' ? input : input.toString()
    for (const [pattern, body] of Object.entries(routes)) {
      if (url.includes(pattern)) {
        return new Response(JSON.stringify(body), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
    }
    return new Response(JSON.stringify({ items: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('Enterprise UI/UX Transformation Verification', () => {
  it('renders StatusBanner with semantic role and tone copy', () => {
    render(
      <StatusBanner tone="warning" title="Verification pending" role="note">
        Laboratory testing is required before matching approval.
      </StatusBanner>,
    )
    expect(screen.getByRole('note')).toBeInTheDocument()
    expect(screen.getByText('Verification pending')).toBeInTheDocument()
    expect(
      screen.getByText('Laboratory testing is required before matching approval.'),
    ).toBeInTheDocument()
  })

  it('closes the AuthGate mobile navigation menu on Escape key', () => {
    renderWithWorkspace(<AuthGate />, { profile: null })
    const toggle = screen.getByRole('button', { name: /Open navigation menu/i })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(toggle)
    expect(screen.getByRole('navigation', { name: /Mobile navigation/i })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('navigation', { name: /Mobile navigation/i })).not.toBeInTheDocument()
  })

  it('displays crisp unboxed role metadata and active organisation scope in AppShell sidebar', () => {
    renderWithWorkspace(
      <AppShell>
        <div>Workspace content</div>
      </AppShell>,
      {
        profile: buildProfile({
          memberships: [
            { business_id: 'b1', business_name: 'Lanka Mills', role: 'SUPPLIER', status: 'ACTIVE' },
            { business_id: 'b2', business_name: 'Ceylon Biomass', role: 'BUYER', status: 'ACTIVE' },
          ],
        }),
      },
    )
    expect(screen.getByText('SUPPLIER · BUYER')).toBeInTheDocument()
    expect(screen.getByText('2 active organisations')).toBeInTheDocument()
  })

  it('groups OnboardingPage registration form into three numbered enterprise fieldsets', async () => {
    mockFetchJson({ '/api/v1/businesses/me': { businesses: [] } })
    renderWithWorkspace(<OnboardingPage />)
    await waitFor(() => {
      expect(screen.getByText('1. Organisation identity')).toBeInTheDocument()
    })
    expect(screen.getByText(/2\. Marketplace roles & capabilities/i)).toBeInTheDocument()
    expect(screen.getByText(/3\. Facility & representative contact/i)).toBeInTheDocument()
  })

  it('filters enquiries by stage and displays the non-exchange boundary disclaimer', async () => {
    mockFetchJson({
      '/api/v1/enquiries': {
        items: [
          {
            enquiry_id: 'enq-open-1',
            match_id: 'match-1',
            buyer_business_id: 'biz-buy-1',
            supplier_business_id: 'biz-sup-1',
            requested_quantity: 500,
            quantity_unit: 'KG',
            proposed_price: 12,
            currency: 'LKR',
            status: 'SUBMITTED',
          },
          {
            enquiry_id: 'enq-done-2',
            match_id: 'match-2',
            buyer_business_id: 'biz-buy-1',
            supplier_business_id: 'biz-sup-1',
            requested_quantity: 1200,
            quantity_unit: 'KG',
            proposed_price: 15,
            currency: 'LKR',
            status: 'COMPLETED',
          },
        ],
      },
    })

    renderWithWorkspace(<EnquiriesPage />)
    await waitFor(() => {
      expect(screen.getByText('enq-open-1')).toBeInTheDocument()
      expect(screen.getByText('enq-done-2')).toBeInTheDocument()
    })

    expect(
      screen.getByText(/do not constitute completed exchanges or verified diversion totals/i),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Completed' }))
    expect(screen.queryByText('enq-open-1')).not.toBeInTheDocument()
    expect(screen.getByText('enq-done-2')).toBeInTheDocument()
  })

  it('renders active custody traceability bar on LabWorkspacePage for assigned laboratory queue', async () => {
    mockFetchJson({
      '/api/v1/lab/requests': {
        items: [
          {
            verification_request_id: 'vr-900',
            passport_id: 'pass-77',
            lab_id: 'lab-1',
            status: 'SAMPLE_RECEIVED',
            requested_tests: ['moisture_content'],
          },
        ],
      },
    })

    renderWithWorkspace(<LabWorkspacePage />, {
      profile: buildProfile({
        memberships: [
          { business_id: 'bl', business_name: 'ITI Lab', role: 'LABORATORY', status: 'ACTIVE' },
        ],
      }),
    })

    await waitFor(() => {
      expect(screen.getByText('Chain of custody')).toBeInTheDocument()
      expect(screen.getByText('Passport pass-77')).toBeInTheDocument()
    })
  })

  it('shows structured pre-calculation yield formula guidance on ValueCalculatorPage', () => {
    renderWithWorkspace(<ValueCalculatorPage />)
    expect(screen.getByText('Yield-normalised formula')).toBeInTheDocument()
    expect(
      screen.getByText(/Calculated outputs based solely on entered assumptions/i),
    ).toBeInTheDocument()
  })
})
