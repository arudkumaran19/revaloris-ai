import { Banner } from '@astryxdesign/core/Banner'
import type { ReactNode } from 'react'

export type StatusBannerTone = 'success' | 'warning' | 'info' | 'neutral'

export function StatusBanner({
  tone = 'success',
  title,
  children,
  action,
  role = 'status',
}: {
  tone?: StatusBannerTone
  title?: string
  children: ReactNode
  action?: ReactNode
  role?: 'status' | 'note'
}) {
  const status = tone === 'neutral' ? 'info' : tone
  return (
    <div role={role} aria-live={role === 'status' ? 'polite' : undefined}>
      <Banner
        status={status}
        title={title ?? children}
        description={title ? children : undefined}
        endContent={action}
      />
    </div>
  )
}
