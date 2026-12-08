import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'

export interface BreadcrumbItem {
  label: string
  to?: string
}

export interface PageHeaderProps {
  title: string
  description?: string
  breadcrumbs?: BreadcrumbItem[]
  badge?: ReactNode
  actions?: ReactNode
}

export function PageHeader({
  title,
  description,
  breadcrumbs,
  badge,
  actions,
}: PageHeaderProps) {
  return (
    <header className="border-b border-[#e3e7e3] pb-5">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap items-center gap-1 text-xs text-[#5f7068]">
          {breadcrumbs.map((crumb, idx) => (
            <span key={crumb.label} className="inline-flex items-center gap-1">
              {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-[#98a69e]" aria-hidden="true" />}
              {crumb.to ? (
                <Link to={crumb.to} className="hover:text-[#164e36] hover:underline">
                  {crumb.label}
                </Link>
              ) : (
                <span className="font-medium text-[#14221d]">{crumb.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#14221d] sm:text-[28px] sm:leading-[1.18]">
              {title}
            </h1>
            {badge}
          </div>
          {description && (
            <p className="max-w-[65ch] text-sm leading-relaxed text-[#43534c]">{description}</p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  )
}
