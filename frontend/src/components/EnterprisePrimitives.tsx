import type { ReactNode } from 'react'

export function CircularScoreRing({
  value,
  max = 100,
  size = 76,
  strokeWidth = 7,
  label,
  sublabel,
  accentHex = '#185a3f',
}: {
  value: number
  max?: number
  size?: number
  strokeWidth?: number
  label?: string
  sublabel?: string
  accentHex?: string
}) {
  const safeMax = max > 0 ? max : 100
  const ratio = Math.min(1, Math.max(0, value / safeMax))
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - ratio)

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e2ebe4"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={accentHex}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="rv-ring-arc"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-sm font-bold leading-none text-[#132a22] tabular-nums">
          {label ?? `${Math.round(value)}`}
        </span>
        {sublabel && (
          <span className="mt-0.5 text-[10px] font-medium text-[#4a6258]">{sublabel}</span>
        )}
      </div>
    </div>
  )
}

export function CompositorBar({
  label,
  valueText,
  ratio,
  barColorClass = 'bg-[#185a3f]',
}: {
  label: string
  valueText: string
  ratio: number
  barColorClass?: string
}) {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(ratio) ? ratio : 0))
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-[#4a6258]">{label}</span>
        <span className="font-semibold text-[#132a22] tabular-nums">{valueText}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[#e6eee7]">
        <div
          className={`rv-bar-fill h-full w-full origin-left rounded-full ${barColorClass}`}
          style={{ transform: `scaleX(${clamped})` }}
        />
      </div>
    </div>
  )
}

export function StepProgress({
  steps,
}: {
  steps: Array<{ number: number; label: string; state: 'done' | 'active' | 'pending' }>
}) {
  return (
    <ol className="flex flex-wrap items-center gap-2 sm:gap-4" aria-label="Workflow steps">
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1
        const circleClass =
          step.state === 'done'
            ? 'bg-[#185a3f] text-white border-[#185a3f]'
            : step.state === 'active'
              ? 'bg-[#0f3426] text-white border-[#0f3426]'
              : 'bg-white text-[#4a6258] border-[#c3d0c6]'
        return (
          <li key={step.number} className="flex items-center gap-2">
            <span
              className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums ${circleClass}`}
            >
              {step.number}
            </span>
            <span
              className={`text-xs font-medium ${
                step.state === 'pending' ? 'text-[#4a6258]' : 'text-[#132a22] font-semibold'
              }`}
            >
              {step.label}
            </span>
            {!isLast && (
              <span className="hidden h-px w-6 bg-[#d4ddd6] sm:inline-block" aria-hidden="true" />
            )}
          </li>
        )
      })}
    </ol>
  )
}

export function KpiMetricTile({
  label,
  value,
  helper,
  icon,
  toneClass = 'bg-[#eaf3ed] text-[#185a3f]',
}: {
  label: string
  value: string | number
  helper?: string
  icon: ReactNode
  toneClass?: string
}) {
  return (
    <div className="rv-interactive-card flex items-start gap-3.5 rounded-xl border border-[#d9e2da] bg-white p-4">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${toneClass}`}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-[#4a6258]">{label}</p>
        <p className="mt-1 text-xl font-bold tracking-tight text-[#132a22] tabular-nums">
          {value}
        </p>
        {helper && <p className="mt-0.5 text-[11px] font-medium text-[#4a6258]">{helper}</p>}
      </div>
    </div>
  )
}
