import { AlertCircle, Inbox, Loader2, RefreshCw, ShieldOff } from 'lucide-react'
import type { ReactNode } from 'react'
import { ApiClientError } from '../lib/api'
import { Button } from './ui/Button'

export type LoadingVariant = 'inline' | 'metrics' | 'cards' | 'table'

export function LoadingState({
  label = 'Loading workspace records…',
  variant = 'inline',
}: {
  label?: string
  variant?: LoadingVariant
}) {
  if (variant === 'metrics') {
    return (
      <div role="status" aria-live="polite" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <span className="sr-only">{label}</span>
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="rv-card p-5 space-y-3" aria-hidden="true">
            <div className="h-3 w-24 rounded bg-[#eaefeb]" />
            <div className="h-7 w-16 rounded bg-[#dfe6e0]" />
            <div className="h-3 w-36 rounded bg-[#f1f4f1]" />
          </div>
        ))}
      </div>
    )
  }

  if (variant === 'cards') {
    return (
      <div role="status" aria-live="polite" className="grid gap-5 md:grid-cols-2">
        <span className="sr-only">{label}</span>
        {[0, 1].map((idx) => (
          <div key={idx} className="rv-card p-5 space-y-4" aria-hidden="true">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="h-4 w-44 rounded bg-[#dfe6e0]" />
                <div className="h-3 w-28 rounded bg-[#eaefeb]" />
              </div>
              <div className="h-5 w-24 rounded bg-[#eaefeb]" />
            </div>
            <div className="h-12 w-full rounded bg-[#f4f6f4]" />
            <div className="h-8 w-full rounded bg-[#f1f4f1]" />
          </div>
        ))}
      </div>
    )
  }

  if (variant === 'table') {
    return (
      <div role="status" aria-live="polite" className="rv-card overflow-hidden">
        <span className="sr-only">{label}</span>
        <div className="border-b border-[#e3e7e3] bg-[#f7f8f6] px-4 py-3" aria-hidden="true">
          <div className="h-3 w-48 rounded bg-[#dfe6e0]" />
        </div>
        <div className="divide-y divide-[#eef1ee]" aria-hidden="true">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="flex items-center justify-between gap-4 px-4 py-3.5">
              <div className="h-3.5 w-32 rounded bg-[#eaefeb]" />
              <div className="h-3.5 w-48 rounded bg-[#f1f4f1]" />
              <div className="h-5 w-20 rounded bg-[#eaefeb]" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="rv-card flex items-center justify-center gap-2.5 p-8 text-sm text-[#43534c]"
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
      <div className="flex items-start gap-2.5 min-w-0">
        {isForbidden ? (
          <ShieldOff className="mt-0.5 h-4 w-4 shrink-0 text-[#9f1239]" aria-hidden="true" />
        ) : (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#9f1239]" aria-hidden="true" />
        )}
        <div className="min-w-0">
          <p className="font-semibold">{title}</p>
          <p className="mt-0.5 text-xs text-[#9f1239] break-words">{detail}</p>
        </div>
      </div>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          className="shrink-0 border-[#fecdd3] text-[#881337] hover:bg-white"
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

export function AccessRestrictedNotice({
  title,
  description,
  actions,
}: {
  title: string
  description: string
  actions?: ReactNode
}) {
  return (
    <section
      role="status"
      aria-label={title}
      className="rv-card border-[#dce3dd] bg-white p-6 space-y-4"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e3e7e3] bg-[#fafbf9] text-[#5f7068]">
          <ShieldOff className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[#14221d]">{title}</h2>
          <p className="max-w-2xl text-sm leading-relaxed text-[#43534c]">{description}</p>
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 pl-12">{actions}</div>}
    </section>
  )
}
