import { Badge } from '@astryxdesign/core/Badge'
import { Tab, TabList } from '@astryxdesign/core/TabList'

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
    <TabList
      value={activeTab}
      onChange={(next) => onChange(next as T)}
      size="sm"
      role="tablist"
      aria-label={ariaLabel}
    >
      {tabs.map((tab) => (
        <Tab
          key={tab.id}
          value={tab.id}
          label={tab.label}
          endContent={tab.count !== undefined ? <Badge variant="neutral" label={tab.count} /> : undefined}
        />
      ))}
    </TabList>
  )
}
