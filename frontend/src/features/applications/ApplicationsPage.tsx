import { useQuery } from '@tanstack/react-query'
import { BookOpenCheck } from 'lucide-react'
import { useState } from 'react'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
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
      <header className="rounded-xl border border-[#d4ddd6] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#132a22]">
              Curated application knowledge
            </h1>
            <p className="mt-1.5 text-sm text-[#4a6258]">
              Industrial application profiles strictly backed by verified literature references.
              Pending unverified drafts are withheld from marketplace discovery.
            </p>
          </div>
          {appsQuery.data && (
            <span className="rounded-md border border-[#d4ddd6] bg-[#f8faf8] px-3 py-1 text-xs font-semibold text-[#132a22] tabular-nums">
              {appsQuery.data.grounded_count} grounded profiles
            </span>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="app-cat" className="block text-xs font-medium text-[#132a22]">
              Filter by category
            </label>
            <select
              id="app-cat"
              value={categoryCode}
              onChange={(e) => setCategoryCode(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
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
            <label htmlFor="app-mat" className="block text-xs font-medium text-[#132a22]">
              Material keyword
            </label>
            <input
              id="app-mat"
              type="search"
              value={materialQuery}
              onChange={(e) => setMaterialQuery(e.target.value)}
              placeholder="e.g., rice husk, sawdust, coir"
              className="mt-1 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            />
          </div>

          {isAdmin && (
            <div className="flex items-end pb-1">
              <label className="inline-flex items-center gap-2 text-sm text-[#132a22]">
                <input
                  type="checkbox"
                  checked={includeUnverified}
                  onChange={(e) => setIncludeUnverified(e.target.checked)}
                  className="h-4 w-4 accent-[#185a3f]"
                />
                <span>Include unverified admin drafts</span>
              </label>
            </div>
          )}
        </div>
      </header>

      {appsQuery.isLoading && <LoadingState label="Searching curated application profiles..." />}
      {appsQuery.isError && (
        <ErrorAlert error={appsQuery.error} onRetry={() => void appsQuery.refetch()} />
      )}

      {appsQuery.data?.notice && (
        <div
          role="status"
          className="rounded-lg border border-amber-300 bg-amber-50 px-5 py-3 text-sm text-amber-950"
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
        <div className="grid gap-4 md:grid-cols-2">
          {appsQuery.data.applications.map((appItem) => (
            <article
              key={appItem.id}
              className="rounded-xl border border-[#d4ddd6] bg-white p-5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs text-[#4a6258]">{appItem.id}</span>
                  <h2 className="text-base font-semibold text-[#132a22]">
                    {appItem.material} — {appItem.application}
                  </h2>
                  <p className="text-xs text-[#4a6258]">{appItem.category_code}</p>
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

              <div className="space-y-2 text-xs text-[#324b42]">
                <div>
                  <span className="font-semibold text-[#132a22]">Required properties:</span>{' '}
                  {appItem.required_properties.join(', ')}
                </div>
                <div>
                  <span className="font-semibold text-[#132a22]">Processing requirements:</span>
                  <ul className="mt-1 list-disc pl-5 space-y-0.5">
                    {appItem.processing_requirements.map((reqText, idx) => (
                      <li key={idx}>{reqText}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <span className="font-semibold text-[#132a22]">Technical limitations:</span>
                  <ul className="mt-1 list-disc pl-5 space-y-0.5">
                    {appItem.limitations.map((lim, idx) => (
                      <li key={idx}>{lim}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#ebf0ec] pt-3 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#185a3f]">
                  <BookOpenCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Sources:{' '}
                    {appItem.source_ids.length > 0 ? appItem.source_ids.join(', ') : 'Pending'}
                  </span>
                </span>
                {appItem.source_date && (
                  <span className="text-[#4a6258]">Dated {appItem.source_date}</span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
