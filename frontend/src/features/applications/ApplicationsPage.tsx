import { useQuery } from '@tanstack/react-query'
import { BookOpenCheck, ChevronDown, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
import { PageHeader } from '../../components/ui/PageHeader'
import { formatCodeLabel } from '../../lib/formatters'
import { useAuth } from '../auth/authContextStore'
import { fetchMaterialCategories } from '../businesses/businessApi'
import { fetchApplications } from './applicationsApi'

export function ApplicationsPage() {
  const { accessToken, profile } = useAuth()
  const isAdmin = profile?.platform_role === 'ADMIN'

  const [categoryCode, setCategoryCode] = useState('')
  const [materialQuery, setMaterialQuery] = useState('')
  const [includeUnverified, setIncludeUnverified] = useState(false)
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({})

  const categoriesQuery = useQuery({
    queryKey: ['categories', accessToken],
    queryFn: () => fetchMaterialCategories(accessToken!),
    enabled: Boolean(accessToken),
  })

  const appsQuery = useQuery({
    queryKey: ['applications', accessToken, categoryCode, materialQuery, includeUnverified],
    queryFn: () =>
      fetchApplications(accessToken!, {
        category_code: categoryCode || undefined,
        material: materialQuery.trim() || undefined,
        include_unverified: includeUnverified,
      }),
    enabled: Boolean(accessToken),
    retry: false,
  })

  const uniqueApplications = useMemo(() => {
    const items = appsQuery.data?.applications ?? []
    const seen = new Set<string>()
    return items.filter((item) => {
      const key = `${item.id}:${item.material}:${item.application}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  }, [appsQuery.data])

  function toggleDetails(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'Overview', to: '/' }, { label: 'Applications' }]}
        title="Curated application knowledge"
        description="Literature-backed recovery routes. Required properties and source citations stay separate from experimental drafts."
        badge={
          appsQuery.data && (
            <span className="rounded-md border border-[#e3e7e3] bg-[#fafbf9] px-2.5 py-0.5 text-xs font-semibold text-[#14221d] tabular-nums">
              {uniqueApplications.length} grounded profiles
            </span>
          )
        }
      />

      <div className="rv-card p-5">
        <div className={`grid gap-4 sm:grid-cols-2 ${isAdmin ? 'lg:grid-cols-3' : ''}`}>
          <div>
            <label htmlFor="app-cat" className="block text-xs font-medium text-[#14221d]">
              Filter by category
            </label>
            <select
              id="app-cat"
              value={categoryCode}
              onChange={(e) => setCategoryCode(e.target.value)}
              className="rv-input mt-1"
            >
              <option value="">All categories</option>
              {(categoriesQuery.data?.categories ?? []).map((cat) => (
                <option key={cat.code} value={cat.code}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="app-mat" className="block text-xs font-medium text-[#14221d]">
              Material keyword
            </label>
            <div className="relative mt-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5f7068]"
                aria-hidden="true"
              />
              <input
                id="app-mat"
                type="search"
                value={materialQuery}
                onChange={(e) => setMaterialQuery(e.target.value)}
                placeholder="e.g., rice husk, sawdust, coir"
                className="rv-input pl-9"
              />
            </div>
          </div>

          {isAdmin && (
            <div className="flex items-end pb-1.5">
              <label className="inline-flex min-h-9 items-center gap-2 text-xs font-medium text-[#14221d] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeUnverified}
                  onChange={(e) => setIncludeUnverified(e.target.checked)}
                  className="h-4 w-4 accent-[#164e36]"
                />
                <span>Include unverified admin drafts</span>
              </label>
            </div>
          )}
        </div>
      </div>

      {appsQuery.isLoading && (
        <LoadingState variant="cards" label="Searching curated application profiles…" />
      )}
      {appsQuery.isError && (
        <ErrorAlert error={appsQuery.error} onRetry={() => void appsQuery.refetch()} />
      )}

      {appsQuery.data?.notice && (
        <div
          role="status"
          className="rounded-xl border border-[#f0d2a2] bg-[#fef7ec] px-5 py-3 text-xs font-medium text-[#8c5008]"
        >
          {appsQuery.data.notice}
        </div>
      )}

      {appsQuery.data && uniqueApplications.length === 0 && (
        <EmptyState
          title="No source-verified application profiles found"
          description="Try broadening your category or material filter."
        />
      )}

      {uniqueApplications.length > 0 && (
        <div className={`grid gap-5 ${uniqueApplications.length > 1 ? 'md:grid-cols-2' : 'max-w-2xl'}`}>
          {uniqueApplications.map((appItem) => {
            const expanded = Boolean(expandedIds[appItem.id])
            const detailCount =
              appItem.processing_requirements.length + appItem.limitations.length
            return (
              <article
                key={appItem.id}
                className="rv-card rv-interactive-card flex flex-col justify-between p-5 space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold leading-snug text-[#14221d]">
                        {appItem.material}: {appItem.application}
                      </h2>
                      <p className="mt-1 text-xs font-medium text-[#5f7068]">
                        {formatCodeLabel(appItem.category_code)}
                      </p>
                    </div>
                    <div className="shrink-0">
                      <TrustBadge
                        variant={
                          appItem.validation_status === 'PENDING_SOURCE_VERIFICATION'
                            ? 'PENDING_VERIFICATION'
                            : 'LAB_VERIFIED'
                        }
                        customLabel={
                          appItem.validation_status === 'PENDING_SOURCE_VERIFICATION'
                            ? 'Pending source verification'
                            : 'Verified reference'
                        }
                      />
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-[#eef1ee] pt-3">
                    <p className="text-[11px] font-medium text-[#5f7068]">Required properties</p>
                    <div className="flex flex-wrap gap-1.5">
                      {appItem.required_properties.map((prop) => (
                        <span
                          key={prop}
                          className="rounded-md border border-[#e3e7e3] bg-[#fafbf9] px-2 py-0.5 text-xs font-medium text-[#14221d]"
                        >
                          {formatCodeLabel(prop)}
                        </span>
                      ))}
                    </div>
                  </div>

                  {detailCount > 0 && (
                    <div className="pt-1">
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => toggleDetails(appItem.id)}
                        className="inline-flex min-h-8 items-center gap-1.5 text-xs font-medium text-[#164e36] hover:underline cursor-pointer"
                      >
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition-transform duration-150 ${
                            expanded ? 'rotate-180' : ''
                          }`}
                          aria-hidden="true"
                        />
                        <span>
                          {expanded
                            ? 'Hide processing & limitations'
                            : `Processing & technical limits (${detailCount})`}
                        </span>
                      </button>

                      {expanded && (
                        <div className="rv-panel-reveal mt-3 space-y-2.5 rounded-lg border border-[#eef1ee] bg-[#fafbf9] p-3.5 text-xs text-[#43534c]">
                          <div>
                            <span className="font-semibold text-[#14221d]">
                              Processing requirements
                            </span>
                            <ul className="mt-1 list-disc space-y-0.5 pl-4">
                              {appItem.processing_requirements.map((reqText, idx) => (
                                <li key={idx}>{reqText}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <span className="font-semibold text-[#14221d]">
                              Technical limitations
                            </span>
                            <ul className="mt-1 list-disc space-y-0.5 pl-4">
                              {appItem.limitations.map((lim, idx) => (
                                <li key={idx}>{lim}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eef1ee] pt-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#164e36]">
                    <BookOpenCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Sources:{' '}
                      {appItem.source_ids.length > 0 ? appItem.source_ids.join(', ') : 'Pending'}
                    </span>
                  </span>
                  {appItem.source_date && (
                    <span className="text-[#5f7068] tabular-nums">Dated {appItem.source_date}</span>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
