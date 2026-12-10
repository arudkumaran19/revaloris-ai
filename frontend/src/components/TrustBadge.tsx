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
}

const BADGE_META: Record<TrustVariant, BadgeMeta> = {
  AI_EXTRACTED: {
    label: 'AI extracted (draft)',
    classes: 'bg-[#faf3e6] text-[#8c5412]',
  },
  SUPPLIER_DECLARED: {
    label: 'Supplier declared (unverified)',
    classes: 'bg-[#f1ede4] text-[#454b46]',
  },
  EVIDENCE_ATTACHED: {
    label: 'Evidence attached (not lab certified)',
    classes: 'bg-[#f1ede4] text-[#454b46]',
  },
  PENDING_VERIFICATION: {
    label: 'Pending verification',
    classes: 'bg-[#faf3e6] text-[#8c5412]',
  },
  INFO_REQUESTED: {
    label: 'Additional info requested',
    classes: 'bg-[#faf3e6] text-[#8c5412]',
  },
  LAB_VERIFIED: {
    label: 'Laboratory verified',
    classes: 'bg-[#edf4f0] text-[#144a37]',
  },
  PROVISIONAL: {
    label: 'Provisional (missing evidence)',
    classes: 'bg-[#faf3e6] text-[#8c5412]',
  },
  ESTIMATE: {
    label: 'Estimate (unverified assumptions)',
    classes: 'bg-[#faf3e6] text-[#8c5412]',
  },
  EXCHANGE_RECORDED: {
    label: 'Exchange recorded',
    classes: 'bg-[#edf4f0] text-[#144a37]',
  },
  IMPACT_SUPPORTED: {
    label: 'Impact supported',
    classes: 'bg-[#edf4f0] text-[#144a37]',
  },
  ELIGIBLE: {
    label: 'Eligible (gate passed)',
    classes: 'bg-[#edf4f0] text-[#144a37]',
  },
  INELIGIBLE: {
    label: 'Ineligible',
    classes: 'bg-[#fcf0f2] text-[#a11c36]',
  },
  ACTIVE: {
    label: 'Verified account',
    classes: 'bg-[#edf4f0] text-[#144a37]',
  },
  SUSPENDED: {
    label: 'Suspended',
    classes: 'bg-[#fcf0f2] text-[#a11c36]',
  },
  REJECTED: {
    label: 'Rejected',
    classes: 'bg-[#fcf0f2] text-[#a11c36]',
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
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-[3px] px-2 py-0.5 font-mono text-[11px] font-medium tracking-[-0.01em] ${meta.classes}`}
    >
      {customLabel ?? meta.label}
    </span>
  )
}
