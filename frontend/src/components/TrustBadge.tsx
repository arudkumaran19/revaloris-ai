import { Badge, type BadgeVariant } from '@astryxdesign/core/Badge'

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
  variant: BadgeVariant
}

const BADGE_META: Record<TrustVariant, BadgeMeta> = {
  AI_EXTRACTED: {
    label: 'AI extracted (draft)',
    variant: 'yellow',
  },
  SUPPLIER_DECLARED: {
    label: 'Supplier declared (unverified)',
    variant: 'neutral',
  },
  EVIDENCE_ATTACHED: {
    label: 'Evidence attached (not lab certified)',
    variant: 'neutral',
  },
  PENDING_VERIFICATION: {
    label: 'Pending verification',
    variant: 'yellow',
  },
  INFO_REQUESTED: {
    label: 'Additional info requested',
    variant: 'yellow',
  },
  LAB_VERIFIED: {
    label: 'Laboratory verified',
    variant: 'green',
  },
  PROVISIONAL: {
    label: 'Provisional (missing evidence)',
    variant: 'yellow',
  },
  ESTIMATE: {
    label: 'Estimate (unverified assumptions)',
    variant: 'yellow',
  },
  EXCHANGE_RECORDED: {
    label: 'Exchange recorded',
    variant: 'green',
  },
  IMPACT_SUPPORTED: {
    label: 'Impact supported',
    variant: 'green',
  },
  ELIGIBLE: {
    label: 'Eligible (gate passed)',
    variant: 'green',
  },
  INELIGIBLE: {
    label: 'Ineligible',
    variant: 'red',
  },
  ACTIVE: {
    label: 'Verified account',
    variant: 'green',
  },
  SUSPENDED: {
    label: 'Suspended',
    variant: 'red',
  },
  REJECTED: {
    label: 'Rejected',
    variant: 'red',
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
  return <Badge variant={meta.variant} label={customLabel ?? meta.label} />
}
