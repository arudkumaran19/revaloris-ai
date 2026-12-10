import type { ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'

export type StatusBannerTone = 'success' | 'warning' | 'info' | 'neutral'

const TONE_CLASSES: Record<StatusBannerTone, { container: string; icon: ReactNode }> = {
  success: {
    container: 'border-[#c2dacd] bg-[#edf4f0] text-[#144a37]',
    icon: <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#144a37]" aria-hidden="true" />,
  },
  warning: {
    container: 'border-[#e7cca1] bg-[#faf3e6] text-[#8c5412]',
    icon: <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#8c5412]" aria-hidden="true" />,
  },
  info: {
    container: 'border-[#c8dbe6] bg-[#f0f5f8] text-[#1d4a63]',
    icon: <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1d4a63]" aria-hidden="true" />,
  },
  neutral: {
    container: 'border-[#e2dcd1] bg-[#f4f0e8] text-[#454b46]',
    icon: null,
  },
}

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
  const styles = TONE_CLASSES[tone]
  return (
    <div
      role={role}
      aria-live={role === 'status' ? 'polite' : undefined}
      className={`flex flex-col gap-2.5 rounded-[4px] border px-4 py-3 text-xs leading-relaxed sm:flex-row sm:items-start sm:justify-between ${styles.container}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        {styles.icon}
        <div className="min-w-0 space-y-0.5">
          {title && <p className="font-semibold text-[#151916]">{title}</p>}
          <div className="break-words">{children}</div>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}
