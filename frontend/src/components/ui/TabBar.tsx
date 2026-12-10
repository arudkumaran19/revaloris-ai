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
      className="inline-flex max-w-full flex-wrap gap-1 rounded-[4px] bg-[#efeae0] p-1"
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
            className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[3px] px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              isActive
                ? 'border border-[#d8d0c3] bg-white text-[#151916]'
                : 'border border-transparent bg-transparent text-[#454b46] hover:text-[#151916]'
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span className="font-mono text-[11px] text-[#696f68] tabular-nums">
                {tab.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
