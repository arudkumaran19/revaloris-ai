export interface TabItem<T extends string> {
  id: T
  label: string
  count?: number
}

export function TabBar<T extends string>({
  tabs,
  activeTab,
  onChange,
  ariaLabel,
}: {
  tabs: TabItem<T>[]
  activeTab: T
  onChange: (id: T) => void
  ariaLabel: string
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex flex-wrap gap-1 rounded-lg border border-[#e3e7e3] bg-white p-1"
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              isActive
                ? 'bg-[#164e36] text-white'
                : 'bg-transparent text-[#43534c] hover:bg-[#f1f4f1] hover:text-[#14221d]'
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={`rounded px-1.5 py-0.5 text-[11px] tabular-nums ${
                  isActive ? 'bg-white/15 text-white' : 'bg-[#f1f4f1] text-[#5f7068]'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
