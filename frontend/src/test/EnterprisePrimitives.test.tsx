import { render, screen } from '@testing-library/react'
import { Package } from 'lucide-react'
import { describe, expect, it } from 'vitest'
import {
  CircularScoreRing,
  CompositorBar,
  KpiMetricTile,
  StepProgress,
} from '../components/EnterprisePrimitives'

describe('Enterprise UI primitives', () => {
  it('renders CircularScoreRing and CompositorBar with GPU scaleX transform', () => {
    const { container } = render(
      <div>
        <CircularScoreRing value={82} label="82%" sublabel="score" />
        <CompositorBar label="Process compatibility" valueText="25.0" ratio={0.5} />
      </div>,
    )

    expect(screen.getByText('82%')).toBeInTheDocument()
    expect(screen.getByText('score')).toBeInTheDocument()
    expect(screen.getByText('Process compatibility')).toBeInTheDocument()
    expect(screen.getByText('25.0')).toBeInTheDocument()

    const bar = container.querySelector('.rv-bar-fill') as HTMLElement
    expect(bar.style.transform).toBe('scaleX(0.5)')
  })

  it('renders StepProgress steps and KpiMetricTile values', () => {
    render(
      <div>
        <StepProgress
          steps={[
            { number: 1, label: 'Upload', state: 'done' },
            { number: 2, label: 'AI Extract', state: 'active' },
            { number: 3, label: 'Confirm', state: 'pending' },
          ]}
        />
        <KpiMetricTile
          label="Active Listings"
          value={12}
          helper="2 pending review"
          icon={<Package className="h-5 w-5" />}
        />
      </div>,
    )

    expect(screen.getByText('Upload')).toBeInTheDocument()
    expect(screen.getByText('AI Extract')).toBeInTheDocument()
    expect(screen.getByText('Active Listings')).toBeInTheDocument()
    expect(screen.getByText('12')).toBeInTheDocument()
  })
})
