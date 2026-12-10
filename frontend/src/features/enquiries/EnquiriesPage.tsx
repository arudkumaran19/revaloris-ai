import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { type FormEvent, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { PageHeader } from '../../components/ui/PageHeader'
import { StatusBanner } from '../../components/ui/StatusBanner'
import { TabBar } from '../../components/ui/TabBar'
import { useToast } from '../../components/ui/toastStore'
import { formatCodeLabel } from '../../lib/formatters'
import type { EnquiryStatus, ExchangeCompletionResult, QuantityUnit } from '../../lib/types'
import { useAuth } from '../auth/authContextStore'
import {
  completeExchange,
  createEnquiry,
  fetchMyEnquiries,
  recordExchangeAgreement,
  requestSample,
  updateEnquiryStatus,
  updateSampleStatus,
} from './enquiriesApi'

type EnquiriesTab = 'pipeline' | 'tools'
type PipelineFilter = 'ALL' | 'OPEN' | 'COMPLETED' | 'CLOSED'

const UNITS: QuantityUnit[] = ['KG', 'TONNE', 'LITER', 'CUBIC_METER', 'UNIT']

interface ExchangeConfirmPayload {
  enquiryId: string
  qty: number
  unit: QuantityUnit
}

export function EnquiriesPage() {
  const { accessToken, profile } = useAuth()
  const { pushToast } = useToast()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const initialMatchId = searchParams.get('matchId') ?? ''
  const activeMemberships = (profile?.memberships ?? []).filter((m) => m.status === 'ACTIVE')
  const mySupplierBusinessIds = new Set(
    activeMemberships.filter((m) => m.role === 'SUPPLIER').map((m) => m.business_id),
  )
  const myBuyerBusinessIds = new Set(
    activeMemberships.filter((m) => m.role === 'BUYER').map((m) => m.business_id),
  )

  const [activeTab, setActiveTab] = useState<EnquiriesTab>(initialMatchId ? 'tools' : 'pipeline')
  const [pipelineFilter, setPipelineFilter] = useState<PipelineFilter>('ALL')
  const [matchId, setMatchId] = useState(initialMatchId)
  const [requestedQuantity, setRequestedQuantity] = useState('500')
  const [quantityUnit, setQuantityUnit] = useState<QuantityUnit>('KG')
  const [proposedPrice, setProposedPrice] = useState('12.5')
  const [currency, setCurrency] = useState('LKR')

  const [sampleIdInput, setSampleIdInput] = useState('')
  const [sampleRefInput, setSampleRefInput] = useState('')
  const [completionDate, setCompletionDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [baselineRoute, setBaselineRoute] = useState('Open burning / landfill disposal')
  const [lastCompletion, setLastCompletion] = useState<ExchangeCompletionResult | null>(null)
  const [actionBanner, setActionBanner] = useState<string | null>(null)
  const [pendingExchange, setPendingExchange] = useState<ExchangeConfirmPayload | null>(null)

  const enquiriesQuery = useQuery({
    queryKey: ['enquiries', accessToken],
    queryFn: () => fetchMyEnquiries(accessToken!),
    enabled: Boolean(accessToken),
    retry: false,
  })

  const createMutation = useMutation({
    mutationFn: () =>
      createEnquiry(accessToken!, {
        match_id: matchId.trim(),
        requested_quantity: Number(requestedQuantity),
        quantity_unit: quantityUnit,
        proposed_price: proposedPrice.trim() ? Number(proposedPrice) : null,
        currency: currency.trim().toUpperCase(),
      }),
    onSuccess: async (res) => {
      const msg = `Created enquiry ${res.enquiry_id} (${res.status}).`
      setActionBanner(msg)
      pushToast({ tone: 'success', title: 'Enquiry submitted', description: msg })
      setMatchId('')
      await queryClient.invalidateQueries({ queryKey: ['enquiries'] })
      setActiveTab('pipeline')
    },
    onError: (err) => {
      pushToast({
        tone: 'error',
        title: 'Unable to submit enquiry',
        description: err instanceof Error ? err.message : undefined,
      })
    },
  })

  const statusMutation = useMutation({
    mutationFn: ({ enquiryId, status }: { enquiryId: string; status: EnquiryStatus }) =>
      updateEnquiryStatus(accessToken!, enquiryId, { status }),
    onSuccess: async (updated) => {
      const msg = `Enquiry ${updated.enquiry_id} updated to ${updated.status}.`
      setActionBanner(msg)
      pushToast({ tone: 'success', title: 'Enquiry transitioned', description: msg })
      await queryClient.invalidateQueries({ queryKey: ['enquiries'] })
    },
  })

  const requestSampleMutation = useMutation({
    mutationFn: (enquiryId: string) => requestSample(accessToken!, enquiryId, sampleRefInput),
    onSuccess: async (sample) => {
      setSampleIdInput(sample.sample_id)
      const msg = `Sample requested: ${sample.sample_reference} (status: ${sample.status}).`
      setActionBanner(msg)
      pushToast({ tone: 'success', title: 'Sample request recorded', description: msg })
      await queryClient.invalidateQueries({ queryKey: ['enquiries'] })
    },
  })

  const sampleStatusMutation = useMutation({
    mutationFn: ({ sampleId, status }: { sampleId: string; status: 'DISPATCHED' | 'RECEIVED' }) =>
      updateSampleStatus(accessToken!, sampleId, status),
    onSuccess: async (sample) => {
      const msg = `Sample ${sample.sample_reference} transitioned to ${sample.status}.`
      setActionBanner(msg)
      pushToast({ tone: 'success', title: 'Sample chain updated', description: msg })
      await queryClient.invalidateQueries({ queryKey: ['enquiries'] })
    },
  })

  const agreementMutation = useMutation({
    mutationFn: ({
      enquiryId,
      qty,
      unit,
      price,
      curr,
    }: {
      enquiryId: string
      qty: number
      unit: QuantityUnit
      price: number | null
      curr: string
    }) =>
      recordExchangeAgreement(accessToken!, enquiryId, {
        confirmed_quantity: qty,
        quantity_unit: unit,
        agreed_price: price,
        currency: curr,
      }),
    onSuccess: async (ex) => {
      const msg = `Commercial agreement recorded (exchange ${ex.exchange_id}, ${ex.status}).`
      setActionBanner(msg)
      pushToast({ tone: 'success', title: 'Agreement recorded', description: msg })
      await queryClient.invalidateQueries({ queryKey: ['enquiries'] })
    },
  })

  const completeMutation = useMutation({
    mutationFn: ({ enquiryId, qty, unit }: ExchangeConfirmPayload) =>
      completeExchange(accessToken!, enquiryId, {
        confirmed_quantity: qty,
        quantity_unit: unit,
        completion_date: completionDate,
        baseline_disposal_route: baselineRoute.trim() || null,
      }),
    onSuccess: async (res) => {
      setPendingExchange(null)
      setLastCompletion(res)
      const msg = `Exchange ${res.exchange.exchange_id} completed with ${res.impact_record.verification_status} impact record.`
      setActionBanner(msg)
      pushToast({ tone: 'success', title: 'Exchange attested', description: msg })
      await queryClient.invalidateQueries({ queryKey: ['enquiries'] })
      await queryClient.invalidateQueries({ queryKey: ['analytics'] })
    },
    onError: () => {
      setPendingExchange(null)
    },
  })

  function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setActionBanner(null)
    createMutation.mutate()
  }

  const filteredEnquiries = useMemo(() => {
    const items = enquiriesQuery.data?.items ?? []
    if (pipelineFilter === 'ALL') return items
    if (pipelineFilter === 'COMPLETED') {
      return items.filter((item) => item.status === 'COMPLETED')
    }
    if (pipelineFilter === 'CLOSED') {
      return items.filter((item) => item.status === 'REJECTED' || item.status === 'CANCELLED')
    }
    return items.filter(
      (item) =>
        item.status !== 'COMPLETED' && item.status !== 'REJECTED' && item.status !== 'CANCELLED',
    )
  }, [enquiriesQuery.data, pipelineFilter])

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'Overview', to: '/' }, { label: 'Enquiries & Exchanges' }]}
        title="Enquiries, samples &amp; completed exchanges"
        description="Progress matches from buyer enquiry through sample tracking, agreement terms, and attested exchange completion."
        actions={
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
            onClick={() => setActiveTab('tools')}
          >
            New enquiry / sample tools
          </Button>
        }
      />

      {/* Tabs */}
      <TabBar
        ariaLabel="Enquiries workspace views"
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          {
            id: 'pipeline',
            label: 'Active enquiries',
            count: enquiriesQuery.data?.items.length ?? 0,
          },
          { id: 'tools', label: 'Create enquiry & sample dispatch' },
        ]}
      />

      {actionBanner && (
        <div className="rv-panel-reveal">
          <StatusBanner tone="success">{actionBanner}</StatusBanner>
        </div>
      )}

      {lastCompletion && (
        <section className="rv-card rv-panel-reveal border-[#c2dacd] bg-[#f7fbf9] p-5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#151916]">Latest recorded exchange</h2>
            <TrustBadge variant="EXCHANGE_RECORDED" />
          </div>
          <p className="text-xs text-[#454b46] tabular-nums">
            Confirmed quantity:{' '}
            <span className="font-semibold text-[#151916]">
              {lastCompletion.impact_record.material_quantity}{' '}
              {lastCompletion.impact_record.quantity_unit}
            </span>{' '}
            · Verification status: {lastCompletion.impact_record.verification_status}
          </p>
        </section>
      )}

      {activeTab === 'tools' ? (
        <div className="rv-panel-reveal grid gap-6 lg:grid-cols-12">
          <section className="rv-card min-w-0 p-6 space-y-4 lg:col-span-6">
            <div className="border-b border-[#ede8df] pb-3">
              <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[#151916]">
                Create buyer enquiry
              </h2>
            </div>
            {createMutation.isError && <ErrorAlert error={createMutation.error} />}
            <form onSubmit={handleCreateSubmit} className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="enq-match-id" className="block text-xs font-medium text-[#151916]">
                  Authorised Match ID (ELIGIBLE or PROVISIONAL)
                </label>
                <input
                  id="enq-match-id"
                  type="text"
                  required
                  spellCheck={false}
                  value={matchId}
                  onChange={(e) => setMatchId(e.target.value)}
                  placeholder="Paste match_id from Buyer Matching…"
                  className="rv-input mt-1 font-mono sm:text-xs"
                />
              </div>
              <div>
                <label htmlFor="enq-qty" className="block text-xs font-medium text-[#151916]">
                  Requested quantity
                </label>
                <input
                  id="enq-qty"
                  type="number"
                  required
                  min="0.01"
                  step="any"
                  value={requestedQuantity}
                  onChange={(e) => setRequestedQuantity(e.target.value)}
                  className="rv-input mt-1 tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="enq-unit" className="block text-xs font-medium text-[#151916]">
                  Unit
                </label>
                <select
                  id="enq-unit"
                  value={quantityUnit}
                  onChange={(e) => setQuantityUnit(e.target.value as QuantityUnit)}
                  className="rv-input mt-1"
                >
                  {UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="enq-price" className="block text-xs font-medium text-[#151916]">
                  Proposed unit price (optional)
                </label>
                <input
                  id="enq-price"
                  type="number"
                  min="0"
                  step="any"
                  value={proposedPrice}
                  onChange={(e) => setProposedPrice(e.target.value)}
                  className="rv-input mt-1 tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="enq-curr" className="block text-xs font-medium text-[#151916]">
                  Currency (3-letter)
                </label>
                <input
                  id="enq-curr"
                  type="text"
                  required
                  maxLength={3}
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                  className="rv-input mt-1 uppercase"
                />
              </div>
              <div className="sm:col-span-2 flex justify-end pt-1">
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={createMutation.isPending}
                  loadingText="Submitting enquiry…"
                >
                  Submit enquiry
                </Button>
              </div>
            </form>
          </section>

          <section className="rv-card min-w-0 p-6 space-y-4 lg:col-span-6">
            <div className="border-b border-[#ede8df] pb-3">
              <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[#151916]">
                Sample dispatch / receipt &amp; completion settings
              </h2>
            </div>
            {sampleStatusMutation.isError && <ErrorAlert error={sampleStatusMutation.error} />}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="sample-id" className="block text-xs font-medium text-[#151916]">
                  Sample ID (for dispatch / receipt transition)
                </label>
                <input
                  id="sample-id"
                  type="text"
                  value={sampleIdInput}
                  onChange={(e) => setSampleIdInput(e.target.value)}
                  placeholder="Auto-filled when you request a sample…"
                  className="rv-input mt-1 font-mono sm:text-xs"
                />
              </div>
              <div>
                <label htmlFor="sample-ref" className="block text-xs font-medium text-[#151916]">
                  Optional custom sample ref
                </label>
                <input
                  id="sample-ref"
                  type="text"
                  value={sampleRefInput}
                  onChange={(e) => setSampleRefInput(e.target.value)}
                  placeholder="SMP-2026-001"
                  className="rv-input mt-1"
                />
              </div>
              <div>
                <label htmlFor="comp-date" className="block text-xs font-medium text-[#151916]">
                  Completion date
                </label>
                <input
                  id="comp-date"
                  type="date"
                  value={completionDate}
                  onChange={(e) => setCompletionDate(e.target.value)}
                  className="rv-input mt-1"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="comp-baseline" className="block text-xs font-medium text-[#151916]">
                  Stated baseline disposal route (recorded verbatim)
                </label>
                <input
                  id="comp-baseline"
                  type="text"
                  value={baselineRoute}
                  onChange={(e) => setBaselineRoute(e.target.value)}
                  className="rv-input mt-1"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                variant="outline"
                size="sm"
                disabled={!sampleIdInput.trim() || sampleStatusMutation.isPending}
                onClick={() =>
                  sampleStatusMutation.mutate({
                    sampleId: sampleIdInput.trim(),
                    status: 'DISPATCHED',
                  })
                }
              >
                Supplier: mark dispatched
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={!sampleIdInput.trim() || sampleStatusMutation.isPending}
                onClick={() =>
                  sampleStatusMutation.mutate({
                    sampleId: sampleIdInput.trim(),
                    status: 'RECEIVED',
                  })
                }
              >
                Buyer: mark received
              </Button>
            </div>
          </section>
        </div>
      ) : (
        <section className="rv-panel-reveal space-y-4">
          {(statusMutation.isError ||
            requestSampleMutation.isError ||
            agreementMutation.isError ||
            completeMutation.isError) && (
            <ErrorAlert
              error={
                statusMutation.error ??
                requestSampleMutation.error ??
                agreementMutation.error ??
                completeMutation.error
              }
            />
          )}
          {enquiriesQuery.isLoading && (
            <LoadingState variant="cards" label="Loading organisation enquiries…" />
          )}
          {enquiriesQuery.isError && (
            <ErrorAlert error={enquiriesQuery.error} onRetry={() => void enquiriesQuery.refetch()} />
          )}
          {enquiriesQuery.data && enquiriesQuery.data.items.length === 0 && (
            <EmptyState
              title="No enquiries recorded yet"
              description="Create an enquiry from an authorised match to initiate sample evaluation and commercial exchange tracking."
              action={
                <Button variant="primary" size="sm" onClick={() => setActiveTab('tools')}>
                  Create enquiry
                </Button>
              }
            />
          )}
          {enquiriesQuery.data && enquiriesQuery.data.items.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2dcd1] pb-4">
                <div
                  role="group"
                  aria-label="Filter enquiries by stage"
                  className="inline-flex flex-wrap gap-1 rounded-[4px] bg-[#efeae0] p-1"
                >
                  {(
                    [
                      { id: 'ALL', label: 'All enquiries' },
                      { id: 'OPEN', label: 'In progress' },
                      { id: 'COMPLETED', label: 'Completed' },
                      { id: 'CLOSED', label: 'Closed' },
                    ] as const
                  ).map((option) => {
                    const active = pipelineFilter === option.id
                    return (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setPipelineFilter(option.id)}
                        className={`min-h-8 shrink-0 whitespace-nowrap rounded-[3px] px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-white text-[#151916] border border-[#d8d0c3]'
                            : 'border border-transparent text-[#454b46] hover:text-[#151916]'
                        }`}
                      >
                        {option.label}
                      </button>
                    )
                  })}
                </div>
                <span className="font-mono text-xs text-[#696f68] tabular-nums">
                  Showing {filteredEnquiries.length} of {enquiriesQuery.data.items.length}
                </span>
              </div>

              <StatusBanner tone="neutral" role="note">
                Enquiries and sample requests do not constitute completed exchanges or verified
                diversion totals until exchange completion is explicitly attested.
              </StatusBanner>

              {filteredEnquiries.length === 0 ? (
                <EmptyState
                  title="No enquiries match this stage filter"
                  description="Switch to All enquiries to inspect every record in your organisation pipeline."
                />
              ) : (
                <div
                  className={`grid gap-4 ${
                    filteredEnquiries.length > 1 ? 'md:grid-cols-2' : 'max-w-2xl'
                  }`}
                >
                  {filteredEnquiries.map((enq) => {
                const isSupplierParty = mySupplierBusinessIds.has(enq.supplier_business_id)
                const isBuyerParty = myBuyerBusinessIds.has(enq.buyer_business_id)
                const isParticipatingParty = isSupplierParty || isBuyerParty
                const badgeVariant =
                  enq.status === 'COMPLETED'
                    ? 'EXCHANGE_RECORDED'
                    : enq.status === 'REJECTED' || enq.status === 'CANCELLED'
                      ? 'SUSPENDED'
                      : 'ACTIVE'
                return (
                  <article key={enq.enquiry_id} className="rv-card p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] text-[#696f68] break-all">
                          {enq.enquiry_id}
                        </span>
                        <h3 className="mt-0.5 text-base font-semibold text-[#151916] tabular-nums">
                          {enq.requested_quantity} {enq.quantity_unit} ·{' '}
                          {enq.proposed_price !== null
                            ? `${enq.proposed_price} ${enq.currency}`
                            : enq.currency}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#696f68]">
                          {[
                            isSupplierParty ? 'Supplier party' : null,
                            isBuyerParty ? 'Buyer party' : null,
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'Read-only participant'}
                        </p>
                      </div>
                      <TrustBadge variant={badgeVariant} customLabel={formatCodeLabel(enq.status)} />
                    </div>

                    <div className="flex flex-wrap gap-2 border-t border-[#ede8df] pt-3">
                      {enq.status === 'SUBMITTED' && isSupplierParty && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              statusMutation.mutate({
                                enquiryId: enq.enquiry_id,
                                status: 'RECEIVED',
                              })
                            }
                          >
                            Mark as received
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              statusMutation.mutate({
                                enquiryId: enq.enquiry_id,
                                status: 'UNDER_DISCUSSION',
                              })
                            }
                          >
                            Start discussion
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              statusMutation.mutate({
                                enquiryId: enq.enquiry_id,
                                status: 'REJECTED',
                              })
                            }
                          >
                            Reject
                          </Button>
                        </>
                      )}
                      {enq.status === 'SUBMITTED' && isBuyerParty && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            statusMutation.mutate({
                              enquiryId: enq.enquiry_id,
                              status: 'CANCELLED',
                            })
                          }
                        >
                          Cancel enquiry
                        </Button>
                      )}
                      {(enq.status === 'RECEIVED' || enq.status === 'UNDER_DISCUSSION') &&
                        isBuyerParty && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => requestSampleMutation.mutate(enq.enquiry_id)}
                          >
                            Request sample
                          </Button>
                        )}
                      {(enq.status === 'SAMPLE_REQUESTED' || enq.status === 'SAMPLE_RECEIVED') &&
                        isBuyerParty && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              statusMutation.mutate({
                                enquiryId: enq.enquiry_id,
                                status: 'TECHNICAL_REVIEW',
                              })
                            }
                          >
                            Move to technical review
                          </Button>
                        )}
                      {(enq.status === 'SAMPLE_REQUESTED' ||
                        enq.status === 'SAMPLE_RECEIVED' ||
                        enq.status === 'TECHNICAL_REVIEW') &&
                        isBuyerParty && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                statusMutation.mutate({
                                  enquiryId: enq.enquiry_id,
                                  status: 'ACCEPTED',
                                })
                              }
                            >
                              Accept terms
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                statusMutation.mutate({
                                  enquiryId: enq.enquiry_id,
                                  status: 'REJECTED',
                                })
                              }
                            >
                              Reject
                            </Button>
                          </>
                        )}
                      {(enq.status === 'ACCEPTED' || enq.status === 'TECHNICAL_REVIEW') &&
                        isParticipatingParty && (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() =>
                              agreementMutation.mutate({
                                enquiryId: enq.enquiry_id,
                                qty: Number(enq.requested_quantity),
                                unit: enq.quantity_unit,
                                price:
                                  enq.proposed_price !== null ? Number(enq.proposed_price) : null,
                                curr: enq.currency,
                              })
                            }
                          >
                            Record agreement
                          </Button>
                        )}
                      {enq.status === 'AGREEMENT_REACHED' && isParticipatingParty && (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() =>
                            setPendingExchange({
                              enquiryId: enq.enquiry_id,
                              qty: Number(enq.requested_quantity),
                              unit: enq.quantity_unit,
                            })
                          }
                        >
                          Attest completed exchange
                        </Button>
                      )}
                    </div>
                  </article>
                )
              })}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingExchange)}
        title="Attest completed circular exchange?"
        description={
          pendingExchange
            ? `Recording completion on ${completionDate} will create an immutable EXCHANGE_RECORDED impact ledger entry for ${pendingExchange.qty} ${pendingExchange.unit}.`
            : ''
        }
        confirmLabel="Attest completed exchange"
        isPending={completeMutation.isPending}
        onConfirm={() => {
          if (pendingExchange) {
            completeMutation.mutate(pendingExchange)
          }
        }}
        onCancel={() => setPendingExchange(null)}
      />
    </div>
  )
}
