import type { ReactNode } from 'react'

export interface DataTableColumn<T> {
  key: string
  header: string
  align?: 'left' | 'right'
  className?: string
  render: (row: T) => ReactNode
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[]
  rows: T[]
  getRowKey: (row: T) => string
  emptyState?: ReactNode
  caption?: string
}

export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  emptyState,
  caption,
}: DataTableProps<T>) {
  if (rows.length === 0 && emptyState) {
    return <>{emptyState}</>
  }

  return (
    <div className="overflow-x-auto overscroll-x-contain rounded-[6px] border border-[#e2dcd1] bg-white">
      <table className="min-w-full border-collapse text-left text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="border-b border-[#e2dcd1] bg-[#f4f0e8] text-[11px] font-medium text-[#696f68]">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={`px-4 py-2.5 whitespace-nowrap ${col.align === 'right' ? 'text-right' : 'text-left'} ${col.className ?? ''}`.trim()}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#ede8df]">
          {rows.map((row) => (
            <tr
              key={getRowKey(row)}
              className="transition-colors duration-100 [@media(hover:hover)]:hover:bg-[#faf8f3]"
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-4 py-3 align-top text-xs leading-relaxed text-[#151916] ${col.align === 'right' ? 'text-right tabular-nums' : 'text-left'} ${col.className ?? ''}`.trim()}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
