import { AlertCircle, Inbox, Loader2, ShieldOff } from 'lucide-react'
import type { ReactNode } from 'react'
import { ApiClientError } from '../lib/api'

export function LoadingState({ label = 'Loading workspace data…' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-3 rounded-lg border border-[#d4ddd6] bg-white px-5 py-6 text-sm text-[#4a6258]"
    >
      <Loader2 className="h-4 w-4 animate-spin text-[#185a3f]" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}

export function ErrorAlert({
  error,
  onRetry,
}: {
  error: unknown
  onRetry?: () => void
}) {
  const apiErr = error instanceof ApiClientError ? error : null
  const isAuthError = apiErr?.status === 401
  const isForbidden = apiErr?.status === 403
  const title = isAuthError
    ? 'Authentication required'
    : isForbidden
      ? 'Action restricted by server authorization'
      : 'Request could not be completed'

  const detail =
    error instanceof Error ? error.message : 'An unexpected error occurred while contacting API.'

  return (
    <div
      role="alert"
      className="rv-panel-reveal rounded-lg border border-rose-300 bg-rose-50 px-5 py-4 text-sm text-rose-950"
    >
      <div className="flex items-start gap-3">
        {isForbidden || isAuthError ? (
          <ShieldOff className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
        ) : (
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
        )}
        <div className="flex-1">
          <p className="font-semibold">{title}</p>
          <p className="mt-1 text-rose-900">
            {detail}
            {apiErr?.code ? ` (${apiErr.code})` : ''}
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 rounded-md border border-rose-400 bg-white px-3 py-1.5 text-xs font-semibold text-rose-900 hover:bg-rose-100"
            >
              Try again
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="rounded-lg border border-dashed border-[#c2cfc5] bg-white px-6 py-10 text-center">
      <Inbox className="mx-auto h-8 w-8 text-[#4a6258]" aria-hidden="true" />
      <h2 className="mt-3 text-base font-semibold text-[#132a22]">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4a6258]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
