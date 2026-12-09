import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowRight, Building2, ChevronDown, Flag, Search } from 'lucide-react'
import { type FormEvent, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CircularScoreRing,
  CompositorBar,
  MetricCard,
} from '../../components/EnterprisePrimitives'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
import { Button } from '../../components/ui/Button'
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable'
import { PageHeader } from '../../components/ui/PageHeader'
import { useToast } from '../../components/ui/toastStore'
import type { MaterialCategory, ReportResourceType } from '../../lib/types'
import { useAuth } from '../auth/authContextStore'
import { fetchMaterialCategories, fetchMyBusinesses } from '../businesses/businessApi'
import { submitModerationReport } from '../moderation/moderationApi'
import { fetchDashboardAnalytics, fetchImpactAnalytics } from './analyticsApi'

export function OverviewPage() {
  const { accessToken, profile } = useAuth()
  const { pushToast } = useToast()
  const roles = new Set(profile?.memberships.map((m) => m.role) ?? [])
  const isAdmin = profile?.platform_role === 'ADMIN'
  const hasSupplier = roles.has('SUPPLIER')
  const hasBuyer = roles.has('BUYER')
  const hasLab = roles.has('LABORATORY')

  const [reportOpen, setReportOpen] = useState(false)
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
      const msg = `Submitted report ${res.report_id} (${res.status}) for platform moderation review.`
      setReportBanner(msg)
      pushToast({ tone: 'success', title: 'Moderation report logged', description: msg })
      setResourceId('')
      setReportReason('')
      setReportDetails('')
    },
    onError: (err) => {
      pushToast({
        tone: 'error',
        title: 'Unable to submit moderation report',
        description: err instanceof Error ? err.message : undefined,
      })
    },
  })

  function handleReportSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setReportBanner(null)
    reportMutation.mutate()
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operational overview"
        description="Pipeline totals, circular volume separation, and organisation status."
        actions={
          <>
            <Link
              to="/materials"
              className="rv-btn inline-flex min-h-10 items-center justify-center rounded-md bg-[#164e36] px-4 py-2 text-sm font-medium text-white hover:bg-[#0f3b28]"
            >
              Browse marketplace
            </Link>
            <Link
              to="/onboarding"
              className="rv-btn inline-flex min-h-10 items-center justify-center rounded-md border border-[#c7d1ca] bg-white px-4 py-2 text-sm font-medium text-[#14221d] hover:bg-[#f1f4f1]"
            >
              Manage organisations
            </Link>
          </>
        }
      />

      {/* Operational KPI Summary */}
      <section aria-labelledby="dashboard-analytics-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="dashboard-analytics-heading" className="text-lg font-semibold text-[#14221d]">
              Operational summary
            </h2>
            <p className="text-xs text-[#5f7068]">
              Confirmed pipeline totals. Savings estimates exclude open enquiries.
            </p>
          </div>
          <TrustBadge variant={dashboardQuery.data?.savings_status ?? 'ESTIMATE'} />
        </div>

        {dashboardQuery.isLoading && (
          <LoadingState variant="metrics" label="Loading operational metrics…" />
        )}
        {dashboardQuery.isError && (
          <ErrorAlert
            error={dashboardQuery.error}
            onRetry={() => void dashboardQuery.refetch()}
          />
        )}
        {dashboardQuery.data && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Active Listings"
              value={dashboardQuery.data.listings_count}
              hint={
                hasBuyer || isAdmin
                  ? `${dashboardQuery.data.active_requirements} active requirements`
                  : 'Published & draft material streams'
              }
              tone="accent"
            />
            <MetricCard
              label="Match Opportunities"
              value={dashboardQuery.data.potential_matches}
              hint="Eligible & provisional candidates"
            />
            <MetricCard
              label="Open Enquiries"
              value={dashboardQuery.data.open_enquiries}
              hint={
                dashboardQuery.data.open_enquiries > 0
                  ? 'Awaiting commercial action'
                  : 'No open enquiries'
              }
              tone={dashboardQuery.data.open_enquiries > 0 ? 'warning' : 'default'}
            />
            <MetricCard
              label="Completed Exchanges"
              value={dashboardQuery.data.completed_exchanges}
              hint={`Est. savings ${Number(dashboardQuery.data.estimated_savings).toLocaleString()} LKR`}
              tone="accent"
            />
          </div>
        )}
      </section>

      {/* Circular Volume & Impact Separation */}
      <section aria-labelledby="impact-analytics-heading" className="rv-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="impact-analytics-heading" className="text-lg font-semibold text-[#14221d]">
              Circular volume &amp; impact separation
            </h2>
            <p className="text-xs text-[#5f7068]">
              Separates listed supply, matches, completed exchanges, and attested diversion.
            </p>
          </div>
          <TrustBadge variant="EXCHANGE_RECORDED" />
        </div>

        {impactQuery.isLoading && <LoadingState label="Loading circular impact totals…" />}
        {impactQuery.isError && <ErrorAlert error={impactQuery.error} />}
        {impactQuery.data &&
          (() => {
            const reg = Number(impactQuery.data.registered_quantity) || 0
            const matched = Number(impactQuery.data.matched_quantity) || 0
            const completed = Number(impactQuery.data.completed_exchange_quantity) || 0
            const supported = Number(impactQuery.data.supported_diversion_quantity) || 0
            const maxVol = Math.max(reg, matched, completed, supported, 1)
            const exchangeRate = reg > 0 ? Math.min(100, Math.round((completed / reg) * 100)) : 0
            return (
              <div className="grid items-center gap-6 lg:grid-cols-12">
                <div className="flex items-center gap-4 rounded-xl border border-[#e3e7e3] bg-[#fafbf9] p-4 lg:col-span-5">
                  <CircularScoreRing score={exchangeRate} label="Rate" size={84} />
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-medium text-[#5f7068]">Completed exchange volume</p>
                    <p className="text-xl font-semibold text-[#14221d] tabular-nums">
                      {completed.toLocaleString()} units
                    </p>
                    <p className="text-xs text-[#43534c]">
                      Baseline-supported diversion:{' '}
                      <span className="font-semibold text-[#164e36] tabular-nums">
                        {supported.toLocaleString()}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="space-y-3 lg:col-span-7">
                  <CompositorBar
                    label="Registered Supply"
                    value={reg}
                    max={maxVol}
                    displayValue={reg.toLocaleString()}
                  />
                  <CompositorBar
                    label="Matched Volume"
                    value={matched}
                    max={maxVol}
                    displayValue={matched.toLocaleString()}
                    tone="warning"
                  />
                  <CompositorBar
                    label="Completed Exchanges"
                    value={completed}
                    max={maxVol}
                    displayValue={completed.toLocaleString()}
                  />
                  <CompositorBar
                    label="Baseline-Supported Diversion"
                    value={supported}
                    max={maxVol}
                    displayValue={supported.toLocaleString()}
                  />
                </div>
              </div>
            )
          })()}
      </section>

      {/* Two-Column Split: Memberships & Workspace Shortcuts */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rv-card p-6 space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#164e36]" aria-hidden="true" />
              <h2 className="text-lg font-semibold text-[#14221d]">
                Active memberships &amp; status
              </h2>
            </div>
            <Link to="/onboarding" className="text-xs font-medium text-[#164e36] hover:underline">
              Manage
            </Link>
          </div>
          {businessesQuery.isLoading && <LoadingState label="Checking organisation status…" />}
          {businessesQuery.isError && <ErrorAlert error={businessesQuery.error} />}
          {businessesQuery.data && businessesQuery.data.businesses.length === 0 && (
            <EmptyState
              title="Complete business onboarding first"
              description="Register your organisation to create drafts and participate in verification."
              action={
                <Link
                  to="/onboarding"
                  className="rv-btn inline-flex min-h-9 items-center rounded-md bg-[#164e36] px-4 py-2 text-xs font-medium text-white hover:bg-[#0f3b28]"
                >
                  Go to onboarding
                </Link>
              }
            />
          )}
          {businessesQuery.data && businessesQuery.data.businesses.length > 0 && (
            <div className="divide-y divide-[#eef1ee]">
              {businessesQuery.data.businesses.map((biz) => (
                <div
                  key={biz.business_id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#14221d]">{biz.legal_name}</p>
                    <p className="text-xs text-[#5f7068]">
                      {biz.business_roles.join(', ')} · {biz.district}
                    </p>
                  </div>
                  <TrustBadge
                    variant={biz.verification_status}
                    customLabel={biz.verification_status === 'ACTIVE' ? 'Verified entity' : undefined}
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rv-card p-6 space-y-3 lg:col-span-5">
          <h2 className="text-lg font-semibold text-[#14221d]">Next steps</h2>
          <p className="text-xs leading-relaxed text-[#5f7068]">
            Continue active workflows across catalog, matching, lab testing, and trade tracking.
          </p>
          <div className="divide-y divide-[#eef1ee]">
            <Link
              to="/materials"
              className="group flex items-center justify-between gap-2 py-2.5 text-sm font-medium text-[#14221d] hover:text-[#164e36]"
            >
              <span>
                {hasSupplier && !hasBuyer
                  ? 'Manage material passports & AI drafts'
                  : 'Browse catalog & material passports'}
              </span>
              <ArrowRight
                className="h-4 w-4 text-[#5f7068] transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
            {(hasBuyer || isAdmin) && (
              <Link
                to="/requirements"
                className="group flex items-center justify-between gap-2 py-2.5 text-sm font-medium text-[#14221d] hover:text-[#164e36]"
              >
                <span>Evaluate buyer requirements &amp; matches</span>
                <ArrowRight
                  className="h-4 w-4 text-[#5f7068] transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            )}
            {(hasLab || hasSupplier || isAdmin) && (
              <Link
                to="/labs"
                className="group flex items-center justify-between gap-2 py-2.5 text-sm font-medium text-[#14221d] hover:text-[#164e36]"
              >
                <span>
                  {hasLab ? 'Review assigned lab verification queue' : 'Request laboratory testing'}
                </span>
                <ArrowRight
                  className="h-4 w-4 text-[#5f7068] transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            )}
            {(hasSupplier || hasBuyer || isAdmin) && (
              <Link
                to="/enquiries"
                className="group flex items-center justify-between gap-2 py-2.5 text-sm font-medium text-[#14221d] hover:text-[#164e36]"
              >
                <span>Track samples &amp; completed exchanges</span>
                <ArrowRight
                  className="h-4 w-4 text-[#5f7068] transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            )}
            <Link
              to="/value"
              className="group flex items-center justify-between gap-2 py-2.5 text-sm font-medium text-[#14221d] hover:text-[#164e36]"
            >
              <span>Model circular unit economics</span>
              <ArrowRight
                className="h-4 w-4 text-[#5f7068] transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </section>
      </div>

      {/* Collapsible Moderation Report Disclosure */}
      <section aria-labelledby="report-concern-heading" className="rv-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <Flag className="mt-0.5 h-4 w-4 shrink-0 text-[#8c5008]" aria-hidden="true" />
            <div>
              <h2 id="report-concern-heading" className="text-lg font-semibold text-[#14221d]">
                Report a listing or compliance issue
              </h2>
              <p className="mt-0.5 text-xs text-[#5f7068]">
                Flag misleading claims or restricted streams for moderation review.
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            aria-expanded={reportOpen}
            rightIcon={
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-150 ${
                  reportOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            }
            onClick={() => setReportOpen((prev) => !prev)}
          >
            {reportOpen ? 'Hide report form' : 'Report a concern'}
          </Button>
        </div>

        {reportBanner && (
          <div
            role="status"
            className="mt-4 rounded-lg border border-[#b8dac6] bg-[#ecf6f0] p-3 text-xs text-[#145338]"
          >
            {reportBanner}
          </div>
        )}

        {reportOpen && (
          <div className="rv-panel-reveal mt-5 border-t border-[#eef1ee] pt-5 space-y-4">
            {reportMutation.isError && <ErrorAlert error={reportMutation.error} />}
            <form onSubmit={handleReportSubmit} className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="rep-type" className="block text-xs font-medium text-[#14221d]">
                  Resource type
                </label>
                <select
                  id="rep-type"
                  value={resourceType}
                  onChange={(e) => setResourceType(e.target.value as ReportResourceType)}
                  className="rv-input mt-1"
                >
                  <option value="MATERIAL_PASSPORT">Material listing</option>
                  <option value="BUSINESS">Organisation</option>
                  <option value="BUYER_REQUIREMENT">Buyer requirement</option>
                </select>
              </div>
              <div>
                <label htmlFor="rep-id" className="block text-xs font-medium text-[#14221d]">
                  Reference ID
                </label>
                <input
                  id="rep-id"
                  type="text"
                  required
                  spellCheck={false}
                  value={resourceId}
                  onChange={(e) => setResourceId(e.target.value)}
                  placeholder="Listing or organisation ID…"
                  className="rv-input mt-1 font-mono sm:text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="rep-reason" className="block text-xs font-medium text-[#14221d]">
                  Reason
                </label>
                <input
                  id="rep-reason"
                  type="text"
                  required
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="Misleading certification claim or restricted hazardous stream…"
                  className="rv-input mt-1"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="rep-details" className="block text-xs font-medium text-[#14221d]">
                  Supporting details (optional)
                </label>
                <input
                  id="rep-details"
                  type="text"
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  className="rv-input mt-1"
                />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={reportMutation.isPending}
                  loadingText="Submitting…"
                >
                  Submit moderation report
                </Button>
              </div>
            </form>
          </div>
        )}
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

  const columns: DataTableColumn<MaterialCategory>[] = [
    {
      key: 'code',
      header: 'Category code',
      render: (cat) => (
        <span className="font-mono font-medium text-[#14221d] whitespace-nowrap">{cat.code}</span>
      ),
    },
    {
      key: 'label',
      header: 'Display label',
      render: (cat) => <span className="text-sm font-medium text-[#14221d]">{cat.label}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (cat) => (
        <TrustBadge
          variant={cat.is_active ? 'ACTIVE' : 'SUSPENDED'}
          customLabel={cat.is_active ? 'Active' : 'Inactive'}
        />
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'Overview', to: '/' }, { label: 'Material Taxonomy' }]}
        title="Active material categories"
        description="Canonical extensible categories excluding hazardous, medical, and restricted materials."
        actions={
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5f7068]"
              aria-hidden="true"
            />
            <label htmlFor="category-filter" className="sr-only">
              Filter categories
            </label>
            <input
              id="category-filter"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code or label…"
              className="rv-input pl-9"
            />
          </div>
        }
      />

      {categoriesQuery.isLoading && <LoadingState variant="table" label="Loading active taxonomy…" />}
      {categoriesQuery.isError && (
        <ErrorAlert
          error={categoriesQuery.error}
          onRetry={() => void categoriesQuery.refetch()}
        />
      )}
      {categoriesQuery.data && (
        <div className="space-y-3">
          <p className="text-xs font-medium text-[#5f7068] tabular-nums">
            Showing {filtered.length} of {categoriesQuery.data.categories.length} registered
            categories
          </p>
          <DataTable
            columns={columns}
            rows={filtered}
            getRowKey={(cat) => cat.id}
            caption="Active material taxonomy categories"
            emptyState={
              <EmptyState
                title="No matching categories found"
                description="Clear the search query to inspect all registered circular material categories."
              />
            }
          />
        </div>
      )}
    </div>
  )
}
