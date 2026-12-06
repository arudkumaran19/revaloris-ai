import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AuthGate } from '../features/auth/AuthGate'
import { AuthContext, type AuthContextValue } from '../features/auth/authContextStore'
import { MfaChallengeCard } from '../features/auth/MfaChallengeCard'

function renderWithAuth(ctxOverrides: Partial<AuthContextValue>, ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const baseCtx: AuthContextValue = {
    session: null,
    accessToken: null,
    profile: null,
    isSessionLoading: false,
    isProfileLoading: false,
    profileError: null,
    isConfigured: true,
    signIn: vi.fn(),
    signUp: vi.fn().mockResolvedValue('Account created.'),
    signOut: vi.fn(),
    refreshProfile: vi.fn(),
    ...ctxOverrides,
  }
  return render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={baseCtx}>{ui}</AuthContext.Provider>
    </QueryClientProvider>,
  )
}

describe('AuthGate and MfaChallengeCard', () => {
  it('renders trust separation statement and switches between sign-in and sign-up', () => {
    renderWithAuth({}, <AuthGate />)

    expect(
      screen.getByText('Turn Resources Into Opportunities.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Separation of claims, drafts, and verification'),
    ).toBeInTheDocument()
    expect(screen.getByText('AI extracted (draft)')).toBeInTheDocument()
    expect(screen.getByText('Laboratory verified')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text')

    fireEvent.click(screen.getByRole('button', { name: 'Need an account? Register here' }))
    expect(screen.getByLabelText('Full name')).toBeInTheDocument()
  })

  it('renders Admin MFA requirement heading and sign-out action', async () => {
    const signOut = vi.fn()
    renderWithAuth({ signOut }, <MfaChallengeCard />)

    expect(screen.getByText('Administrator MFA Required (aal2)')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(signOut).toHaveBeenCalledTimes(1)
  })
})
