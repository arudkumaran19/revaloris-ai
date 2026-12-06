import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  FileCheck2,
  FlaskConical,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react'
import type { ReactNode } from 'react'

export type TrustBadgeVariant =
  | 'AI_EXTRACTED'
  | 'SUPPLIER_DECLARED'
  | 'EVIDENCE_ATTACHED'
  | 'LAB_VERIFIED'
  | 'EXCHANGE_RECORDED'
  | 'IMPACT_SUPPORTED'
  | 'PROVISIONAL'
  | 'ESTIMATE'
  | 'ELIGIBLE'
  | 'INELIGIBLE'
  | 'PENDING_VERIFICATION'
  | 'INFO_REQUESTED'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'REJECTED'

interface BadgeConfig {
  label: string
  className: string
  icon: ReactNode
}

const BADGE_STYLES: Record<TrustBadgeVariant, BadgeConfig> = {
  AI_EXTRACTED: {
    label: 'AI extracted (draft)',
    className: 'border-indigo-300 bg-indigo-50 text-indigo-900',
    icon: <Bot className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  SUPPLIER_DECLARED: {
    label: 'Supplier declared (unverified)',
    className: 'border-amber-300 bg-amber-50 text-amber-900',
    icon: <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  EVIDENCE_ATTACHED: {
    label: 'Evidence attached (not lab certified)',
    className: 'border-sky-300 bg-sky-50 text-sky-900',
    icon: <FileCheck2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  LAB_VERIFIED: {
    label: 'Laboratory verified',
    className: 'border-emerald-400 bg-emerald-50 text-emerald-950',
    icon: <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  EXCHANGE_RECORDED: {
    label: 'Exchange recorded',
    className: 'border-teal-300 bg-teal-50 text-teal-950',
    icon: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  IMPACT_SUPPORTED: {
    label: 'Impact supported',
    className: 'border-emerald-500 bg-emerald-100 text-emerald-950',
    icon: <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  PROVISIONAL: {
    label: 'Provisional (missing evidence)',
    className: 'border-amber-400 bg-amber-50 text-amber-950',
    icon: <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  ESTIMATE: {
    label: 'Estimate (unverified assumptions)',
    className: 'border-amber-400 bg-amber-50 text-amber-950',
    icon: <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  ELIGIBLE: {
    label: 'Eligible (gate passed)',
    className: 'border-emerald-400 bg-emerald-50 text-emerald-950',
    icon: <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  INELIGIBLE: {
    label: 'Ineligible',
    className: 'border-rose-300 bg-rose-50 text-rose-950',
    icon: <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  PENDING_VERIFICATION: {
    label: 'Pending verification',
    className: 'border-amber-300 bg-amber-50 text-amber-950',
    icon: <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  INFO_REQUESTED: {
    label: 'Information requested',
    className: 'border-sky-300 bg-sky-50 text-sky-950',
    icon: <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  ACTIVE: {
    label: 'Active business',
    className: 'border-emerald-400 bg-emerald-50 text-emerald-950',
    icon: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  SUSPENDED: {
    label: 'Suspended',
    className: 'border-rose-300 bg-rose-50 text-rose-950',
    icon: <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  REJECTED: {
    label: 'Rejected',
    className: 'border-rose-300 bg-rose-50 text-rose-950',
    icon: <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
}

interface TrustBadgeProps {
  variant: TrustBadgeVariant
  customLabel?: string
}

export function TrustBadge({ variant, customLabel }: TrustBadgeProps) {
  const config = BADGE_STYLES[variant]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-medium ${config.className}`}
    >
      {config.icon}
      <span>{customLabel ?? config.label}</span>
    </span>
  )
}
