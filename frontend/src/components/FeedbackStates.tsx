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
      <div
        role="status"
        aria-live="polite"
        className="grid gap-px overflow-hidden rounded-[6px] border border-[#e2dcd1] bg-[#e2dcd1] sm:grid-cols-2 xl:grid-cols-4"
      >
        <span className="sr-only">{label}</span>
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="bg-white p-5 space-y-3" aria-hidden="true">
            <div className="h-3 w-24 rounded-[3px] bg-[#ede8df]" />
            <div className="h-7 w-16 rounded-[3px] bg-[#e2dcd1]" />
            <div className="h-3 w-36 rounded-[3px] bg-[#efeae0]" />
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
                <div className="h-4 w-44 rounded-[3px] bg-[#e2dcd1]" />
                <div className="h-3 w-28 rounded-[3px] bg-[#ede8df]" />
              </div>
              <div className="h-5 w-24 rounded-[3px] bg-[#ede8df]" />
            </div>
            <div className="h-12 w-full rounded-[3px] bg-[#efeae0]" />
            <div className="h-8 w-full rounded-[3px] bg-[#f4f0e8]" />
          </div>
        ))}
      </div>
    )
  }

  if (variant === 'table') {
    return (
      <div role="status" aria-live="polite" className="rv-card overflow-hidden">
        <span className="sr-only">{label}</span>
        <div className="border-b border-[#e2dcd1] bg-[#f4f0e8] px-4 py-3" aria-hidden="true">
          <div className="h-3 w-48 rounded-[3px] bg-[#e2dcd1]" />
        </div>
        <div className="divide-y divide-[#ede8df]" aria-hidden="true">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="flex items-center justify-between gap-4 px-4 py-3.5">
              <div className="h-3.5 w-32 rounded-[3px] bg-[#ede8df]" />
              <div className="h-3.5 w-48 rounded-[3px] bg-[#efeae0]" />
              <div className="h-5 w-20 rounded-[3px] bg-[#ede8df]" />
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
      className="rv-card flex items-center justify-center gap-2.5 p-8 text-sm text-[#454b46]"
    >
      <Loader2 className="h-4 w-4 animate-spin text-[#144a37]" aria-hidden="true" />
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
      className="flex flex-col gap-3 rounded-[6px] border border-[#f3c4cd] bg-[#fcf0f2] p-4 text-sm text-[#881337] sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        {isForbidden ? (
          <ShieldOff className="mt-0.5 h-4 w-4 shrink-0 text-[#a11c36]" aria-hidden="true" />
        ) : (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#a11c36]" aria-hidden="true" />
        )}
        <div className="min-w-0">
          <p className="font-semibold">{title}</p>
          <p className="mt-0.5 text-xs text-[#a11c36] break-words">{detail}</p>
        </div>
      </div>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          className="shrink-0 border-[#f3c4cd] text-[#881337] hover:bg-white"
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
    <div className="rounded-[6px] border border-dashed border-[#cbc3b5] bg-white px-6 py-10 text-center">
      <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-[4px] bg-[#efeae0] text-[#454b46]">
        <Inbox className="h-4 w-4" aria-hidden="true" />
      </div>
      <h3 className="mt-3 font-display text-sm font-semibold text-[#151916]">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#696f68]">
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
      className="rv-card border-[#e2dcd1] bg-white p-6 space-y-4"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-[#e2dcd1] bg-[#f4f0e8] text-[#454b46]">
          <ShieldOff className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[#151916]">
            {title}
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-[#454b46]">{description}</p>
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 pl-12">{actions}</div>}
    </section>
  )
}
