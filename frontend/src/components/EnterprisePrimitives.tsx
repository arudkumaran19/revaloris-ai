import type { ReactNode } from 'react'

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
  const accentClasses =
    tone === 'accent'
      ? 'border-[#b8dac6] bg-[#f7fbf9]'
      : tone === 'warning'
        ? 'border-[#f0d2a2] bg-[#fffcf7]'
        : 'border-[#e3e7e3] bg-white'

  const iconClasses =
    tone === 'accent'
      ? 'bg-[#eaf2ee] text-[#164e36]'
      : tone === 'warning'
        ? 'bg-[#fef7ec] text-[#8c5008]'
        : 'bg-[#f1f4f1] text-[#43534c]'

  return (
    <div className={`rv-interactive-card rounded-xl border p-5 shadow-xs ${accentClasses}`}>
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-[#5f7068]">{label}</span>
        {icon && (
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${iconClasses}`}
          >
            {icon}
          </span>
        )}
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-[#14221d] tabular-nums">
        {value}
      </p>
      <p className="mt-1.5 text-xs leading-relaxed text-[#5f7068]">{hint}</p>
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
    <div className="rv-interactive-card rounded-xl border border-[#e3e7e3] bg-white p-5 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-[#5f7068]">{label}</span>
        {icon && (
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${
              toneClass ?? 'bg-[#f1f4f1] text-[#43534c]'
            }`}
          >
            {icon}
          </span>
        )}
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-[#14221d] tabular-nums">
        {value}
      </p>
      {helper && <p className="mt-1.5 text-xs leading-relaxed text-[#5f7068]">{helper}</p>}
    </div>
  )
}

export function CircularScoreRing({
  score,
  value,
  label = 'Match',
  sublabel,
  size = 64,
  strokeWidth = 5,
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
    accentHex ?? (isProvisional ? '#b45309' : clamped >= 75 ? '#164e36' : '#326e54')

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
          stroke="#e5ebe6"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="rv-ring-arc"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-sm font-semibold leading-none text-[#14221d] tabular-nums">
          {sublabel ? label : Math.round(clamped)}
        </span>
        <span className="mt-0.5 text-[9px] font-medium uppercase tracking-wider text-[#5f7068]">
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
    barColorClass ?? (tone === 'warning' ? 'bg-[#b45309]' : 'bg-[#164e36]')

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="truncate font-medium text-[#43534c]">{label}</span>
        <span className="shrink-0 font-semibold text-[#14221d] tabular-nums">
          {displayValue ?? valueText ?? ''}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e9eeea]">
        <div
          className={`rv-bar-fill h-full rounded-full ${fillClass}`}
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
    <ol className="flex flex-wrap items-center gap-2 text-xs" aria-label="Workflow steps">
      {steps.map((step, index) => {
        const isDone = step.state === 'done'
        const isActive = step.state === 'active'
        const pillClasses = isDone
          ? 'border-[#b8dac6] bg-[#ecf6f0] text-[#145338]'
          : isActive
            ? 'border-[#164e36] bg-[#164e36] text-white'
            : 'border-[#e3e7e3] bg-[#f7f8f6] text-[#5f7068]'

        return (
          <li
            key={step.label}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium ${pillClasses}`}
          >
            <span className="tabular-nums">{step.number ?? index + 1}.</span>
            <span>{step.label}</span>
          </li>
        )
      })}
    </ol>
  )
}
