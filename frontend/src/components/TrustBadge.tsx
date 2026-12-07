import type { ReactNode } from 'react'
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

export type TrustVariant =
  | 'SUPPLIER_DECLARED'
  | 'AI_EXTRACTED'
  | 'EVIDENCE_ATTACHED'
  | 'PENDING_VERIFICATION'
  | 'INFO_REQUESTED'
  | 'LAB_VERIFIED'
  | 'PROVISIONAL'
  | 'ESTIMATE'
  | 'EXCHANGE_RECORDED'
  | 'IMPACT_SUPPORTED'
  | 'ELIGIBLE'
  | 'INELIGIBLE'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'REJECTED'

interface BadgeMeta {
  label: string
  classes: string
  icon: ReactNode
}

const BADGE_META: Record<TrustVariant, BadgeMeta> = {
  AI_EXTRACTED: {
    label: 'AI extracted (draft)',
    classes: 'bg-[#fef7ec] text-[#8c5008] border-[#f0d2a2]',
    icon: <Bot className="h-3 w-3 shrink-0" aria-hidden="true" />,
  },
  SUPPLIER_DECLARED: {
    label: 'Supplier declared (unverified)',
    classes: 'bg-[#f4f6f4] text-[#43534c] border-[#d3dbd4]',
    icon: <UserCheck className="h-3 w-3 shrink-0" aria-hidden="true" />,
  },
  EVIDENCE_ATTACHED: {
    label: 'Evidence attached (not lab certified)',
    classes: 'bg-[#f4f6f4] text-[#43534c] border-[#d3dbd4]',
    icon: <FileCheck2 className="h-3 w-3 shrink-0" aria-hidden="true" />,
  },
  PENDING_VERIFICATION: {
    label: 'Pending verification',
    classes: 'bg-[#fef7ec] text-[#8c5008] border-[#f0d2a2]',
    icon: <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />,
  },
  INFO_REQUESTED: {
    label: 'Additional info requested',
    classes: 'bg-[#fef7ec] text-[#8c5008] border-[#f0d2a2]',
    icon: <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />,
  },
  LAB_VERIFIED: {
    label: 'Laboratory verified',
    classes: 'bg-[#ecf6f0] text-[#145338] border-[#b8dac6]',
    icon: <FlaskConical className="h-3 w-3 shrink-0" aria-hidden="true" />,
  },
  PROVISIONAL: {
    label: 'Provisional (missing evidence)',
    classes: 'bg-[#fef7ec] text-[#8c5008] border-[#f0d2a2]',
    icon: <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />,
  },
  ESTIMATE: {
    label: 'Estimate (unverified assumptions)',
    classes: 'bg-[#fef7ec] text-[#8c5008] border-[#f0d2a2]',
    icon: <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />,
  },
  EXCHANGE_RECORDED: {
    label: 'Exchange recorded',
    classes: 'bg-[#ecf6f0] text-[#145338] border-[#b8dac6]',
    icon: <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />,
  },
  IMPACT_SUPPORTED: {
    label: 'Impact supported',
    classes: 'bg-[#ecf6f0] text-[#145338] border-[#b8dac6]',
    icon: <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />,
  },
  ELIGIBLE: {
    label: 'Eligible (gate passed)',
    classes: 'bg-[#ecf6f0] text-[#145338] border-[#b8dac6]',
    icon: <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />,
  },
  INELIGIBLE: {
    label: 'Ineligible',
    classes: 'bg-[#fff1f2] text-[#9f1239] border-[#fecdd3]',
    icon: <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />,
  },
  ACTIVE: {
    label: 'Verified account',
    classes: 'bg-[#ecf6f0] text-[#145338] border-[#b8dac6]',
    icon: <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />,
  },
  SUSPENDED: {
    label: 'Suspended',
    classes: 'bg-[#fff1f2] text-[#9f1239] border-[#fecdd3]',
    icon: <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />,
  },
  REJECTED: {
    label: 'Rejected',
    classes: 'bg-[#fff1f2] text-[#9f1239] border-[#fecdd3]',
    icon: <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />,
  },
}

export type TrustBadgeVariant = TrustVariant

export function TrustBadge({
  variant,
  customLabel,
}: {
  variant: TrustVariant
  customLabel?: string
}) {
  const meta = BADGE_META[variant]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-tight ${meta.classes}`}
    >
      {meta.icon}
      <span>{customLabel ?? meta.label}</span>
    </span>
  )
}
