import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { EmptyState, ErrorAlert, LoadingState } from '../components/FeedbackStates'
import { ApiClientError } from '../lib/api'

describe('FeedbackStates', () => {
  it('renders loading indicator with accessible status role', () => {
    render(<LoadingState label="Checking analytics..." />)
    expect(screen.getByRole('status')).toHaveTextContent('Checking analytics...')
  })

  it('renders 401 and 403 error alerts with action callback', () => {
    const onRetry = vi.fn()
    const { rerender } = render(
      <ErrorAlert error={new ApiClientError('Authentication required', 401, 'AUTH_REQUIRED')} />,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Authentication required (AUTH_REQUIRED)')

    rerender(
      <ErrorAlert
        error={new ApiClientError('Admin MFA required', 403, 'MFA_REQUIRED')}
        onRetry={onRetry}
      />,
    )
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Action restricted by server authorization',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('renders empty state with optional action button', () => {
    render(
      <EmptyState
        title="No material drafts"
        description="Create your first material passport draft."
        action={<button type="button">Create draft</button>}
      />,
    )
    expect(screen.getByRole('heading', { name: 'No material drafts' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create draft' })).toBeInTheDocument()
  })
})
