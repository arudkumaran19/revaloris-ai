import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TrustBadge, type TrustBadgeVariant } from '../components/TrustBadge'

describe('TrustBadge provenance and verification labels', () => {
  const expectedLabels: Array<[TrustBadgeVariant, string]> = [
    ['AI_EXTRACTED', 'AI extracted (draft)'],
    ['SUPPLIER_DECLARED', 'Supplier declared (unverified)'],
    ['EVIDENCE_ATTACHED', 'Evidence attached (not lab certified)'],
    ['LAB_VERIFIED', 'Laboratory verified'],
    ['PROVISIONAL', 'Provisional (missing evidence)'],
    ['ESTIMATE', 'Estimate (unverified assumptions)'],
    ['EXCHANGE_RECORDED', 'Exchange recorded'],
    ['IMPACT_SUPPORTED', 'Impact supported'],
    ['ELIGIBLE', 'Eligible (gate passed)'],
    ['INELIGIBLE', 'Ineligible'],
  ]

  it.each(expectedLabels)('renders distinct label for %s', (variant, expectedText) => {
    render(<TrustBadge variant={variant} />)
    expect(screen.getByText(expectedText)).toBeInTheDocument()
  })
})
