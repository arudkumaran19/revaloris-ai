import { useMutation, useQuery } from '@tanstack/react-query'
import { ChevronDown, Search, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { StatusBanner } from '../../components/ui/StatusBanner'
import { formatCodeLabel } from '../../lib/formatters'
import { useAuth } from '../auth/authContextStore'
import { fetchMaterialCategories } from '../businesses/businessApi'
import { explainApplications, fetchApplications } from './applicationsApi'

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

  const explainMutation = useMutation({
    mutationFn: () =>
      explainApplications(accessToken!, {
        category_code: categoryCode || undefined,
        material: materialQuery.trim() || undefined,
      }),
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
            <span className="font-mono text-xs font-medium text-[#454b46] tabular-nums">
              {uniqueApplications.length} grounded profiles
            </span>
          )
        }
        actions={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            isLoading={explainMutation.isPending}
            disabled={!accessToken || uniqueApplications.length === 0}
            onClick={() => explainMutation.mutate()}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Summarize grounded routes</span>
          </Button>
        }
      />

      <div className="border-b border-[#e2dcd1] pb-5">
        <div className={`grid gap-4 sm:grid-cols-2 ${isAdmin ? 'lg:grid-cols-3' : ''}`}>
          <div>
            <label htmlFor="app-cat" className="block text-xs font-medium text-[#151916]">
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
            <label htmlFor="app-mat" className="block text-xs font-medium text-[#151916]">
              Material keyword
            </label>
            <div className="relative mt-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#696f68]"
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
              <label className="inline-flex min-h-9 items-center gap-2 text-xs font-medium text-[#151916] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeUnverified}
                  onChange={(e) => setIncludeUnverified(e.target.checked)}
                  className="h-4 w-4 accent-[#144a37]"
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
        <StatusBanner tone="warning">{appsQuery.data.notice}</StatusBanner>
      )}

      {explainMutation.isError && <ErrorAlert error={explainMutation.error} />}

      {explainMutation.data && (
        <section
          aria-label="Grounded AI application summary"
          className="rv-card border-[#c8ddd1] bg-[#f7faf8] p-5 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold tracking-wide text-[#144a37] uppercase">
              Source-grounded summary
            </h2>
            <span className="font-mono text-[11px] text-[#454b46]">
              Cited sources:{' '}
              {explainMutation.data.cited_source_ids.length > 0
                ? explainMutation.data.cited_source_ids.join(', ')
                : 'None'}
            </span>
          </div>
          <p className="text-sm leading-relaxed text-[#151916]">{explainMutation.data.summary}</p>
        </section>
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
                      <h2 className="text-base font-semibold leading-snug text-[#151916]">
                        {appItem.material}: {appItem.application}
                      </h2>
                      <p className="mt-1 text-xs font-medium text-[#696f68]">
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

                  <div className="space-y-1 border-t border-[#ede8df] pt-3">
                    <p className="text-xs font-medium text-[#696f68]">Required properties</p>
                    <p className="text-xs leading-relaxed font-medium text-[#151916]">
                      {appItem.required_properties.map((prop) => formatCodeLabel(prop)).join(' · ')}
                    </p>
                  </div>

                  {detailCount > 0 && (
                    <div className="pt-1">
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => toggleDetails(appItem.id)}
                        className="inline-flex min-h-8 items-center gap-1.5 text-xs font-medium text-[#144a37] hover:underline cursor-pointer"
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
                        <div className="rv-panel-reveal mt-3 space-y-3 border-l-2 border-[#d8d0c3] pl-3.5 text-xs text-[#454b46]">
                          <div>
                            <span className="font-semibold text-[#151916]">
                              Processing requirements
                            </span>
                            <ul className="mt-1 list-disc space-y-0.5 pl-4">
                              {appItem.processing_requirements.map((reqText, idx) => (
                                <li key={idx}>{reqText}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <span className="font-semibold text-[#151916]">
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

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#ede8df] pt-3 text-xs">
                  <span className="font-mono text-[11px] font-medium text-[#144a37]">
                    Sources:{' '}
                    {appItem.source_ids.length > 0 ? appItem.source_ids.join(', ') : 'Pending'}
                  </span>
                  {appItem.source_date && (
                    <span className="font-mono text-[11px] text-[#696f68] tabular-nums">
                      Dated {appItem.source_date}
                    </span>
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
