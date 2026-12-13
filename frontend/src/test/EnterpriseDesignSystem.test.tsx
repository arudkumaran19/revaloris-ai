import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { DataTable } from '../components/ui/DataTable'
import { MaterialImage } from '../components/ui/MaterialImage'
import { resolveMaterialMedia } from '../components/ui/materialMedia'
import { ToastProvider } from '../components/ui/Toast'
import { useToast } from '../components/ui/toastStore'
import { AuthGate } from '../features/auth/AuthGate'
import { AuthContext, type AuthContextValue } from '../features/auth/authContextStore'

function renderAuth(overrides: Partial<AuthContextValue>) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const base: AuthContextValue = {
    session: null,
    accessToken: null,
    profile: null,
    isSessionLoading: false,
    isProfileLoading: false,
    profileError: null,
    isConfigured: true,
    isPasswordRecovery: false,
    signIn: vi.fn(),
    signUp: vi.fn().mockResolvedValue('Created.'),
    requestPasswordReset: vi.fn().mockResolvedValue('Reset link dispatched.'),
    completePasswordRecovery: vi.fn().mockResolvedValue('Password updated.'),
    cancelPasswordRecovery: vi.fn(),
    signOut: vi.fn(),
    refreshProfile: vi.fn(),
    ...overrides,
  }
  return render(
    <QueryClientProvider client={qc}>
      <AuthContext.Provider value={base}>
        <AuthGate />
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

function ToastTriggerHarness() {
  const { pushToast } = useToast()
  return (
    <Button
      onClick={() =>
        pushToast({ tone: 'success', title: 'Passport saved', description: 'Status DRAFT' })
      }
    >
      Fire toast
    </Button>
  )
}

describe('Enterprise design system and AuthGate flows', () => {
  it('handles forgot-password flow and confirmation screen with real photography anchors', async () => {
    const requestPasswordReset = vi.fn().mockResolvedValue('Reset instructions sent.')
    renderAuth({ requestPasswordReset })

    const images = screen.getAllByRole('img')
    expect(images.length).toBeGreaterThanOrEqual(4)

    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }))
    expect(screen.getByText('Reset your password')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Work email'), {
      target: { value: 'ops@revaloris.lk' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send reset instructions' }))

    await waitFor(() => {
      expect(requestPasswordReset).toHaveBeenCalledWith('ops@revaloris.lk')
    })
    expect(screen.getByText('Check your email')).toBeInTheDocument()
    expect(screen.getByText('Reset instructions sent.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Back to sign in' })).toBeInTheDocument()
  })

  it('activates password recovery mode automatically and validates matching passwords', () => {
    renderAuth({ isPasswordRecovery: true })
    expect(screen.getByText('Choose a new password')).toBeInTheDocument()
    expect(screen.getByLabelText('New password')).toBeInTheDocument()
    expect(screen.getByLabelText('Confirm new password')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('New password'), {
      target: { value: 'StrongPass123' },
    })
    fireEvent.change(screen.getByLabelText('Confirm new password'), {
      target: { value: 'Different123' },
    })
    expect(screen.getByText('Passwords do not match yet.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save new password' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  it('opens centered login and registration surfaces and returns to overview', () => {
    renderAuth({})

    fireEvent.click(screen.getAllByRole('button', { name: 'Get started' })[0])
    expect(screen.getByLabelText('Full name')).toBeInTheDocument()
    expect(screen.getByText('8+ characters')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Back to overview' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Back to overview' }))
    expect(screen.getByText('Turn Resources Into Opportunities.')).toBeInTheDocument()
  })

  it('filters landing feedstock cards interactively by sector', () => {
    renderAuth({})

    fireEvent.click(screen.getByRole('button', { name: 'Forestry & mill' }))
    expect(screen.getByText('Dry Mill Sawdust')).toBeInTheDocument()
    expect(screen.queryByText('Rice Husk')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'All streams' }))
    expect(screen.getByText('Rice Husk')).toBeInTheDocument()
  })

  it('resolves authentic material photos and falls back gracefully on image load error', () => {
    expect(resolveMaterialMedia('Rice Husk', 'AG_RICE').src).toBe('/images/mat-rice-husk.jpg')
    expect(resolveMaterialMedia('Coir Pith', 'AG_COIR').src).toBe('/images/mat-coconut-coir.jpg')
    expect(resolveMaterialMedia('Pineapple Peel', 'AG_PINE').src).toBe('/images/mat-pineapple-peel.jpg')
    expect(resolveMaterialMedia('Hardwood Sawdust', 'IND_WOOD').src).toBe('/images/mat-sawdust.jpg')

    render(<MaterialImage title="Rice Husk Ash" categoryCode="AG_RICE" />)
    const img = screen.getByRole('img') as HTMLImageElement
    fireEvent.error(img)
    expect(screen.getByText('Rice Husk Ash')).toBeInTheDocument()
  })

  it('renders ConfirmDialog, DataTable, Button loading, and Toast notifications', () => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()

    render(
      <ToastProvider>
        <ToastTriggerHarness />
        <Button isLoading loadingText="Saving...">
          Save
        </Button>
        <DataTable
          columns={[
            { key: 'code', header: 'Code', render: (r: { code: string; name: string }) => r.code },
            { key: 'name', header: 'Name', render: (r: { code: string; name: string }) => r.name },
          ]}
          rows={[{ code: 'AG_01', name: 'Rice Husk' }]}
          getRowKey={(r) => r.code}
        />
        <ConfirmDialog
          isOpen
          title="Confirm publication"
          description="Listing will become visible."
          confirmLabel="Publish now"
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      </ToastProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Fire toast' }))
    expect(screen.getByText('Passport saved')).toBeInTheDocument()
    expect(screen.getByText('Saving...')).toBeInTheDocument()
    expect(screen.getByText('AG_01')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Publish now' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })
})
