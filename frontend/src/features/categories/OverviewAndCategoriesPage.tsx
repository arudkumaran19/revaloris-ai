import { useMutation, useQuery } from '@tanstack/react-query'
import { type FormEvent, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
import type { ReportResourceType } from '../../lib/types'
import { useAuth } from '../auth/authContextStore'
import { fetchMaterialCategories, fetchMyBusinesses } from '../businesses/businessApi'
import { submitModerationReport } from '../moderation/moderationApi'
import { fetchDashboardAnalytics, fetchImpactAnalytics } from './analyticsApi'

export function OverviewPage() {
  const { accessToken, profile } = useAuth()
  const [resourceType, setResourceType] = useState<ReportResourceType>('MATERIAL_PASSPORT')
  const [resourceId, setResourceId] = useState('')
  const [reportReason, setReportReason] = useState('')
  const [reportDetails, setReportDetails] = useState('')
  const [reportBanner, setReportBanner] = useState<string | null>(null)

  const businessesQuery = useQuery({
    queryKey: ['businesses', 'me', accessToken],
    queryFn: () => fetchMyBusinesses(accessToken!),
    enabled: Boolean(accessToken),
  })

  const dashboardQuery = useQuery({
    queryKey: ['analytics', 'dashboard', accessToken],
    queryFn: () => fetchDashboardAnalytics(accessToken!),
    enabled: Boolean(accessToken),
  })

  const impactQuery = useQuery({
    queryKey: ['analytics', 'impact', accessToken],
    queryFn: () => fetchImpactAnalytics(accessToken!),
    enabled: Boolean(accessToken),
  })

  const reportMutation = useMutation({
    mutationFn: () =>
      submitModerationReport(accessToken!, {
        resource_type: resourceType,
        resource_id: resourceId.trim(),
        reason: reportReason.trim(),
        details: reportDetails.trim() || null,
      }),
    onSuccess: (res) => {
      setReportBanner(`Submitted report ${res.report_id} (${res.status}) for platform moderation review.`)
      setResourceId('')
      setReportReason('')
      setReportDetails('')
    },
  })

  function handleReportSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setReportBanner(null)
    reportMutation.mutate()
  }

  return (
    <div className="space-y-6">
      <header className="rounded-xl border border-[#d4ddd6] bg-white p-6">
        <h1 className="text-2xl font-bold tracking-tight text-[#132a22]">
          Welcome, {profile?.full_name ?? 'Member'}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#4a6258]">
          REVALORIS separates AI extraction drafts, supplier declarations, laboratory measurements,
          deterministic compatibility scores, and verified circular exchanges into distinct lifecycle
          states.
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            to="/onboarding"
            className="rounded-md bg-[#185a3f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#114430]"
          >
            Manage business onboarding
          </Link>
          <Link
            to="/categories"
            className="rounded-md border border-[#c3d0c6] bg-white px-4 py-2 text-sm font-semibold text-[#132a22] hover:bg-[#f3f5f1]"
          >
            Browse material taxonomy
          </Link>
        </div>
      </header>

      <section className="rounded-xl border border-[#d4ddd6] bg-white p-6 space-y-3">
        <h2 className="text-base font-semibold text-[#132a22]">Verification trust labels</h2>
        <p className="text-sm text-[#4a6258]">
          Every listing attribute, application recommendation, and match across REVALORIS uses one of
          these exact evidence states:
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <TrustBadge variant="AI_EXTRACTED" />
          <TrustBadge variant="SUPPLIER_DECLARED" />
          <TrustBadge variant="EVIDENCE_ATTACHED" />
          <TrustBadge variant="LAB_VERIFIED" />
          <TrustBadge variant="PROVISIONAL" />
          <TrustBadge variant="ESTIMATE" />
          <TrustBadge variant="EXCHANGE_RECORDED" />
          <TrustBadge variant="IMPACT_SUPPORTED" />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="dashboard-analytics-heading"
          className="rounded-xl border border-[#d4ddd6] bg-white p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="dashboard-analytics-heading" className="text-base font-semibold text-[#132a22]">
                Operational metrics
              </h2>
              <p className="text-xs text-[#4a6258]">
                Role-scoped pipeline totals; estimated savings exclude uncompleted enquiries.
              </p>
            </div>
            <TrustBadge variant={dashboardQuery.data?.savings_status ?? 'ESTIMATE'} />
          </div>

          {dashboardQuery.isLoading && <LoadingState label="Loading operational metrics..." />}
          {dashboardQuery.isError && <ErrorAlert error={dashboardQuery.error} />}
          {dashboardQuery.data && (
            <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              <div className="rounded-lg border border-[#e6ece7] bg-[#f8faf7] p-3">
                <dt className="text-xs text-[#4a6258]">Listings</dt>
                <dd className="mt-1 text-lg font-bold text-[#132a22]">
                  {dashboardQuery.data.listings_count}
                </dd>
              </div>
              <div className="rounded-lg border border-[#e6ece7] bg-[#f8faf7] p-3">
                <dt className="text-xs text-[#4a6258]">Requirements</dt>
                <dd className="mt-1 text-lg font-bold text-[#132a22]">
                  {dashboardQuery.data.active_requirements}
                </dd>
              </div>
              <div className="rounded-lg border border-[#e6ece7] bg-[#f8faf7] p-3">
                <dt className="text-xs text-[#4a6258]">Eligible &amp; Provisional</dt>
                <dd className="mt-1 text-lg font-bold text-[#132a22]">
                  {dashboardQuery.data.potential_matches}
                </dd>
              </div>
              <div className="rounded-lg border border-[#e6ece7] bg-[#f8faf7] p-3">
                <dt className="text-xs text-[#4a6258]">Open Enquiries</dt>
                <dd className="mt-1 text-lg font-bold text-[#132a22]">
                  {dashboardQuery.data.open_enquiries}
                </dd>
              </div>
              <div className="rounded-lg border border-[#e6ece7] bg-[#f8faf7] p-3">
                <dt className="text-xs text-[#4a6258]">Completed Exchanges</dt>
                <dd className="mt-1 text-lg font-bold text-[#132a22]">
                  {dashboardQuery.data.completed_exchanges}
                </dd>
              </div>
              <div className="rounded-lg border border-[#e6ece7] bg-[#f8faf7] p-3">
                <dt className="text-xs text-[#4a6258]">Est. Savings (LKR)</dt>
                <dd className="mt-1 text-lg font-bold text-[#185a3f]">
                  {Number(dashboardQuery.data.estimated_savings).toLocaleString()}
                </dd>
              </div>
            </dl>
          )}
        </section>

        <section
          aria-labelledby="impact-analytics-heading"
          className="rounded-xl border border-[#d4ddd6] bg-white p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="impact-analytics-heading" className="text-base font-semibold text-[#132a22]">
                Circular volume separation
              </h2>
              <p className="text-xs text-[#4a6258]">
                Distinguishes registered supply, matches, completed exchanges, and baseline-supported
                diversion.
              </p>
            </div>
            <TrustBadge variant="EXCHANGE_RECORDED" />
          </div>

          {impactQuery.isLoading && <LoadingState label="Loading circular impact totals..." />}
          {impactQuery.isError && <ErrorAlert error={impactQuery.error} />}
          {impactQuery.data && (
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg border border-[#e6ece7] bg-[#f8faf7] p-3">
                <dt className="text-xs text-[#4a6258]">Registered Supply</dt>
                <dd className="mt-1 text-lg font-bold text-[#132a22]">
                  {Number(impactQuery.data.registered_quantity).toLocaleString()}
                </dd>
              </div>
              <div className="rounded-lg border border-[#e6ece7] bg-[#f8faf7] p-3">
                <dt className="text-xs text-[#4a6258]">Matched Volume</dt>
                <dd className="mt-1 text-lg font-bold text-[#132a22]">
                  {Number(impactQuery.data.matched_quantity).toLocaleString()}
                </dd>
              </div>
              <div className="rounded-lg border border-[#e6ece7] bg-[#f8faf7] p-3">
                <dt className="text-xs text-[#4a6258]">Completed Exchanges</dt>
                <dd className="mt-1 text-lg font-bold text-[#132a22]">
                  {Number(impactQuery.data.completed_exchange_quantity).toLocaleString()}
                </dd>
              </div>
              <div className="rounded-lg border border-[#e6ece7] bg-[#f8faf7] p-3">
                <dt className="text-xs text-[#4a6258]">Supported Diversion</dt>
                <dd className="mt-1 text-lg font-bold text-[#185a3f]">
                  {Number(impactQuery.data.supported_diversion_quantity).toLocaleString()}
                </dd>
              </div>
            </dl>
          )}
        </section>
      </div>

      <section className="rounded-xl border border-[#d4ddd6] bg-white p-6 space-y-4">
        <h2 className="text-base font-semibold text-[#132a22]">Active memberships &amp; status</h2>
        {businessesQuery.isLoading && <LoadingState label="Checking your business status..." />}
        {businessesQuery.isError && <ErrorAlert error={businessesQuery.error} />}
        {businessesQuery.data && businessesQuery.data.businesses.length === 0 && (
          <EmptyState
            title="Complete business onboarding first"
            description="Register your supplier, buyer, or laboratory organisation to unlock draft creation and marketplace verification."
            action={
              <Link
                to="/onboarding"
                className="inline-block rounded-md bg-[#185a3f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#114430]"
              >
                Go to onboarding
              </Link>
            }
          />
        )}
        {businessesQuery.data && businessesQuery.data.businesses.length > 0 && (
          <div className="divide-y divide-[#e6ece7]">
            {businessesQuery.data.businesses.map((biz) => (
              <div
                key={biz.business_id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div>
                  <p className="text-sm font-semibold text-[#132a22]">{biz.legal_name}</p>
                  <p className="text-xs text-[#4a6258]">
                    {biz.business_roles.join(', ')} · {biz.district}
                  </p>
                </div>
                <TrustBadge variant={biz.verification_status} />
              </div>
            ))}
          </div>
        )}
      </section>

      <section
        aria-labelledby="report-concern-heading"
        className="rounded-xl border border-[#d4ddd6] bg-white p-6 space-y-4"
      >
        <div>
          <h2 id="report-concern-heading" className="text-base font-semibold text-[#132a22]">
            Report suspicious listing, business, or requirement
          </h2>
          <p className="mt-1 text-xs text-[#4a6258]">
            Submitted reports enter <code className="rounded bg-[#ebf0ec] px-1 font-mono text-[11px]">OPEN</code> status for platform administrator triage and audit logging (<code className="rounded bg-[#ebf0ec] px-1 font-mono text-[11px]">POST /api/v1/reports</code>).
          </p>
        </div>

        {reportBanner && (
          <div
            role="status"
            className="rv-panel-reveal rounded-md border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-950"
          >
            {reportBanner}
          </div>
        )}
        {reportMutation.isError && <ErrorAlert error={reportMutation.error} />}

        <form onSubmit={handleReportSubmit} className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="rep-type" className="block text-xs font-medium text-[#132a22]">
              Resource type
            </label>
            <select
              id="rep-type"
              value={resourceType}
              onChange={(e) => setResourceType(e.target.value as ReportResourceType)}
              className="mt-1 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            >
              <option value="MATERIAL_PASSPORT">MATERIAL_PASSPORT</option>
              <option value="BUSINESS">BUSINESS</option>
              <option value="BUYER_REQUIREMENT">BUYER_REQUIREMENT</option>
            </select>
          </div>
          <div>
            <label htmlFor="rep-id" className="block text-xs font-medium text-[#132a22]">
              Resource UUID
            </label>
            <input
              id="rep-id"
              type="text"
              required
              spellCheck={false}
              value={resourceId}
              onChange={(e) => setResourceId(e.target.value)}
              placeholder="UUID of reported item…"
              className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 font-mono text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="rep-reason" className="block text-xs font-medium text-[#132a22]">
              Reason
            </label>
            <input
              id="rep-reason"
              type="text"
              required
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Misleading certification claim or restricted hazardous stream"
              className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="rep-details" className="block text-xs font-medium text-[#132a22]">
              Supporting details (optional)
            </label>
            <input
              id="rep-details"
              type="text"
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={reportMutation.isPending}
              className="rv-btn rounded-md border border-[#c3d0c6] bg-white px-4 py-2 text-xs font-semibold text-[#132a22] hover:bg-[#f3f5f1] disabled:opacity-55"
            >
              {reportMutation.isPending ? 'Submitting report…' : 'Submit moderation report'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

export function CategoriesPage() {
  const { accessToken } = useAuth()
  const [search, setSearch] = useState('')

  const categoriesQuery = useQuery({
    queryKey: ['categories', accessToken],
    queryFn: () => fetchMaterialCategories(accessToken!),
    enabled: Boolean(accessToken),
  })

  const filtered = useMemo(() => {
    const items = categoriesQuery.data?.categories ?? []
    const q = search.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (cat) => cat.code.toLowerCase().includes(q) || cat.label.toLowerCase().includes(q),
    )
  }, [categoriesQuery.data, search])

  return (
    <div className="space-y-5">
      <header className="rounded-xl border border-[#d4ddd6] bg-white p-6">
        <h1 className="text-2xl font-bold tracking-tight text-[#132a22]">
          Active material categories
        </h1>
        <p className="mt-1.5 text-sm text-[#4a6258]">
          Canonical extensible categories excluding hazardous, medical, and restricted materials.
        </p>
        <div className="mt-4 max-w-sm">
          <label htmlFor="category-filter" className="sr-only">
            Filter categories
          </label>
          <input
            id="category-filter"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by code or label..."
            className="w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
          />
        </div>
      </header>

      {categoriesQuery.isLoading && <LoadingState label="Loading active taxonomy..." />}
      {categoriesQuery.isError && (
        <ErrorAlert error={categoriesQuery.error} onRetry={() => void categoriesQuery.refetch()} />
      )}
      {categoriesQuery.data && filtered.length === 0 && (
        <EmptyState
          title="No matching categories found"
          description="Clear the search query to inspect all registered circular material categories."
        />
      )}
      {filtered.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-[#d4ddd6] bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-[#d4ddd6] bg-[#f7f9f6] text-xs font-semibold text-[#4a6258]">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Category code
                </th>
                <th scope="col" className="px-4 py-3">
                  Display label
                </th>
                <th scope="col" className="px-4 py-3">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ebf0ec]">
              {filtered.map((category) => (
                <tr key={category.id}>
                  <td className="px-4 py-3 font-mono text-xs text-[#132a22]">{category.code}</td>
                  <td className="px-4 py-3 font-medium text-[#132a22]">{category.label}</td>
                  <td className="px-4 py-3">
                    <TrustBadge
                      variant={category.is_active ? 'ACTIVE' : 'SUSPENDED'}
                      customLabel={category.is_active ? 'Active' : 'Inactive'}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
