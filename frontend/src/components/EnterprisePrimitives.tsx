import type { ReactNode } from 'react'
import { Check } from 'lucide-react'

export function MetricCard({
  label,
  value,
  hint,
  icon,
  tone = 'default',
}: {
  label: string
  value: string | number
  hint: string
  icon?: ReactNode
  tone?: 'default' | 'accent' | 'warning'
}) {
  const valueTone =
    tone === 'warning'
      ? 'text-[#8c5412]'
      : tone === 'accent'
        ? 'text-[#144a37]'
        : 'text-[#151916]'

  return (
    <div className="bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#696f68]">{label}</span>
        {icon && <span className="text-[#696f68]">{icon}</span>}
      </div>
      <p className={`mt-2 font-display text-[28px] font-semibold leading-none tracking-[-0.03em] tabular-nums ${valueTone}`}>
        {value}
      </p>
      <p className="mt-2 text-xs leading-relaxed text-[#696f68]">{hint}</p>
    </div>
  )
}

export function KpiMetricTile({
  label,
  value,
  helper,
  icon,
  toneClass,
}: {
  label: string
  value: string | number
  helper?: string
  icon?: ReactNode
  toneClass?: string
}) {
  return (
    <div className="rounded-[6px] border border-[#e2dcd1] bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#696f68]">{label}</span>
        {icon && <span className={toneClass ?? 'text-[#696f68]'}>{icon}</span>}
      </div>
      <p className="mt-2 font-display text-[28px] font-semibold leading-none tracking-[-0.03em] text-[#151916] tabular-nums">
        {value}
      </p>
      {helper && <p className="mt-2 text-xs leading-relaxed text-[#696f68]">{helper}</p>}
    </div>
  )
}

export function CircularScoreRing({
  score,
  value,
  label = 'Match',
  sublabel,
  size = 64,
  strokeWidth = 3.5,
  accentHex,
  isProvisional = false,
}: {
  score?: number
  value?: number
  label?: string
  sublabel?: string
  size?: number
  strokeWidth?: number
  accentHex?: string
  isProvisional?: boolean
}) {
  const raw = score ?? value ?? 0
  const clamped = Math.max(0, Math.min(100, Number.isFinite(raw) ? raw : 0))
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference - (clamped / 100) * circumference
  const strokeColor =
    accentHex ?? (isProvisional ? '#916224' : clamped >= 75 ? '#144a37' : '#151916')

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={`${sublabel ?? label}: ${clamped.toFixed(1)} out of 100`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e5dfd4"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="butt"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="rv-ring-arc"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-tight">
        <span className="font-mono text-sm font-medium leading-none text-[#151916] tabular-nums">
          {sublabel ? label : `${Math.round(clamped)}${label === 'Rate' ? '%' : ''}`}
        </span>
        <span className="mt-1 text-[10px] font-medium leading-none text-[#696f68]">
          {sublabel ?? label}
        </span>
      </div>
    </div>
  )
}

export function CompositorBar({
  label,
  value,
  max = 100,
  displayValue,
  valueText,
  ratio,
  barColorClass,
  tone = 'primary',
}: {
  label: string
  value?: number
  max?: number
  displayValue?: string
  valueText?: string
  ratio?: number
  barColorClass?: string
  tone?: 'primary' | 'warning'
}) {
  const computedRatio =
    ratio !== undefined
      ? ratio
      : value !== undefined && max > 0
        ? value / max
        : 0
  const clampedRatio = Math.max(0, Math.min(1, computedRatio))
  const fillClass =
    barColorClass ?? (tone === 'warning' ? 'bg-[#916224]' : 'bg-[#144a37]')

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="truncate font-medium text-[#454b46]">{label}</span>
        <span className="shrink-0 font-mono font-medium text-[#151916] tabular-nums">
          {displayValue ?? valueText ?? ''}
        </span>
      </div>
      <div className="h-1 w-full overflow-hidden bg-[#ebe5da]">
        <div
          className={`rv-bar-fill h-full ${fillClass}`}
          style={{ transform: `scaleX(${clampedRatio})` }}
        />
      </div>
    </div>
  )
}

export function StepProgress({
  steps,
}: {
  steps: { number?: number; label: string; state: 'done' | 'active' | 'pending' }[]
}) {
  return (
    <ol className="flex flex-wrap items-center gap-1.5 text-xs" aria-label="Workflow steps">
      {steps.map((step, index) => {
        const isDone = step.state === 'done'
        const isActive = step.state === 'active'
        const stepClasses = isDone
          ? 'bg-[#edf4f0] text-[#144a37]'
          : isActive
            ? 'bg-[#151916] text-white'
            : 'bg-[#f1ede4] text-[#696f68]'

        return (
          <li
            key={step.label}
            className={`inline-flex items-center gap-1.5 rounded-[3px] px-2.5 py-1 font-medium ${stepClasses}`}
          >
            {isDone ? (
              <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
            ) : (
              <span className="font-mono text-[11px] tabular-nums">{step.number ?? index + 1}.</span>
            )}
            <span>{step.label}</span>
          </li>
        )
      })}
    </ol>
  )
}
