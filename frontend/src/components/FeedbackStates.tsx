import { AlertCircle, Inbox, Loader2, RefreshCw, ShieldOff } from 'lucide-react'
import type { ReactNode } from 'react'
import { ApiClientError } from '../lib/api'
import { Button } from './ui/Button'

export function LoadingState({ label = 'Loading workspace records...' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rv-card flex items-center justify-center gap-2.5 p-10 text-sm text-[#43534c]"
    >
      <Loader2 className="h-4 w-4 animate-spin text-[#164e36]" aria-hidden="true" />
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
  const titleBase = isAuthError
    ? 'Authentication required'
    : isForbidden
      ? 'Action restricted by server authorization'
      : 'Request could not be completed'
  const title = apiErr ? `${titleBase} (${apiErr.code})` : titleBase

  const detail =
    error instanceof Error ? error.message : 'An unexpected error occurred while contacting API.'

  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-4 text-sm text-[#881337] sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-2.5">
        {isForbidden ? (
          <ShieldOff className="mt-0.5 h-4 w-4 shrink-0 text-[#9f1239]" aria-hidden="true" />
        ) : (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#9f1239]" aria-hidden="true" />
        )}
        <div>
          <p className="font-semibold">{title}</p>
          <p className="mt-0.5 text-xs text-[#9f1239]">{detail}</p>
        </div>
      </div>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          className="border-[#fecdd3] text-[#881337] hover:bg-white"
        >
          Try again
        </Button>
      )}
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
    <div className="rounded-xl border border-dashed border-[#c7d1ca] bg-white px-6 py-10 text-center">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-[#f1f4f1] text-[#43534c]">
        <Inbox className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[#14221d]">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#5f7068]">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
