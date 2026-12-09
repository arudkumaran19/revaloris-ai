const EXACT_LABELS: Record<string, string> = {
  MOISTURE_CONTENT: 'Moisture content',
  MOISTURE_PERCENT: 'Moisture (%)',
  CALORIFIC_VALUE: 'Calorific value',
  PARTICLE_SIZE: 'Particle size',
  ASH_CONTENT: 'Ash content',
  RESULTS_SUBMITTED: 'Results submitted',
  TESTING_IN_PROGRESS: 'Testing in progress',
  SAMPLE_RECEIVED: 'Sample received',
  PENDING_SOURCE_VERIFICATION: 'Pending source verification',
  ESTABLISHED_REFERENCE: 'Verified reference',
  RESOLVED_ACTION_TAKEN: 'Action taken',
  UNDER_REVIEW: 'Under review',
  UNDER_DISCUSSION: 'Under discussion',
  SAMPLE_REQUESTED: 'Sample requested',
  AGREEMENT_RECORDED: 'Agreement recorded',
  INFO_REQUESTED: 'Info requested',
  PENDING_VERIFICATION: 'Pending verification',
}

/** Format snake_case codes, statuses, or attribute keys into readable sentence case. */
export function formatCodeLabel(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  const upper = trimmed.toUpperCase()
  if (EXACT_LABELS[upper]) {
    return EXACT_LABELS[upper]
  }
  const normalized = trimmed.replace(/[_-]+/g, ' ').toLowerCase().trim()
  return normalized.charAt(0).toUpperCase() + normalized.slice(1)
}

export function formatMoney(raw: string | number | null | undefined, currency: string): string {
  const num = Number(raw)
  if (!Number.isFinite(num)) {
    return `${raw ?? '-'} ${currency}`.trim()
  }
  return `${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num)} ${currency}`.trim()
}
