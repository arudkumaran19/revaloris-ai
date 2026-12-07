import { useQuery } from '@tanstack/react-query'
import { BookOpenCheck, Search } from 'lucide-react'
import { useState } from 'react'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
import { MaterialImage } from '../../components/ui/MaterialImage'
import { PageHeader } from '../../components/ui/PageHeader'
import { useAuth } from '../auth/authContextStore'
import { fetchMaterialCategories } from '../businesses/businessApi'
import { fetchApplications } from './applicationsApi'

export function ApplicationsPage() {
  const { accessToken, profile } = useAuth()
  const isAdmin = profile?.platform_role === 'ADMIN'

  const [categoryCode, setCategoryCode] = useState('')
  const [materialQuery, setMaterialQuery] = useState('')
  const [includeUnverified, setIncludeUnverified] = useState(false)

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

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'Overview', to: '/' }, { label: 'Application Discovery' }]}
        title="Curated application knowledge"
        description="Industrial application profiles strictly backed by verified literature references. Pending unverified drafts are withheld from marketplace discovery."
        badge={
          appsQuery.data && (
            <span className="rounded-md border border-[#e3e7e3] bg-[#fafbf9] px-2.5 py-0.5 text-xs font-semibold text-[#14221d] tabular-nums">
              {appsQuery.data.grounded_count} grounded profiles
            </span>
          )
        }
      />

      <div className="rv-card p-5">
        <div className="grid gap-4 sm:grid-cols-3">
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

      {appsQuery.isLoading && <LoadingState label="Searching curated application profiles..." />}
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

      {appsQuery.data && appsQuery.data.applications.length === 0 && (
        <EmptyState
          title="No source-verified application profiles found"
          description="Try broadening your category or material filter."
        />
      )}

      {appsQuery.data && appsQuery.data.applications.length > 0 && (
        <div className="grid gap-5 md:grid-cols-2">
          {appsQuery.data.applications.map((appItem) => (
            <article
              key={appItem.id}
              className="group rv-card rv-interactive-card overflow-hidden flex flex-col"
            >
              <MaterialImage
                title={appItem.material}
                categoryCode={appItem.category_code}
                aspectClass="aspect-[16/7]"
              />
              <div className="flex flex-1 flex-col justify-between p-5 space-y-4">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] text-[#5f7068]">{appItem.id}</span>
                      <h2 className="mt-0.5 text-base font-semibold text-[#14221d]">
                        {appItem.material} — {appItem.application}
                      </h2>
                      <p className="font-mono text-[11px] text-[#5f7068]">
                        {appItem.category_code}
                      </p>
                    </div>
                    <TrustBadge
                      variant={
                        appItem.validation_status === 'PENDING_SOURCE_VERIFICATION'
                          ? 'PENDING_VERIFICATION'
                          : 'LAB_VERIFIED'
                      }
                      customLabel={appItem.validation_status.replaceAll('_', ' ')}
                    />
                  </div>

                  <div className="space-y-2.5 text-xs text-[#43534c]">
                    <div className="rounded-lg border border-[#eef1ee] bg-[#fafbf9] px-3 py-2">
                      <span className="font-semibold text-[#14221d]">Required properties:</span>{' '}
                      {appItem.required_properties.join(', ')}
                    </div>
                    <div>
                      <span className="font-semibold text-[#14221d]">Processing requirements:</span>
                      <ul className="mt-1 list-disc pl-5 space-y-0.5">
                        {appItem.processing_requirements.map((reqText, idx) => (
                          <li key={idx}>{reqText}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <span className="font-semibold text-[#14221d]">Technical limitations:</span>
                      <ul className="mt-1 list-disc pl-5 space-y-0.5">
                        {appItem.limitations.map((lim, idx) => (
                          <li key={idx}>{lim}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eef1ee] pt-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#164e36]">
                    <BookOpenCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Sources:{' '}
                      {appItem.source_ids.length > 0 ? appItem.source_ids.join(', ') : 'Pending'}
                    </span>
                  </span>
                  {appItem.source_date && (
                    <span className="text-[#5f7068] tabular-nums">Dated {appItem.source_date}</span>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
