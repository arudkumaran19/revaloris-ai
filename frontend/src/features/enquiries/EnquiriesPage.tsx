import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Handshake, PackageCheck, Plus } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { PageHeader } from '../../components/ui/PageHeader'
import { useToast } from '../../components/ui/toastStore'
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
  const myBusinessIds = new Set(profile?.memberships.map((m) => m.business_id) ?? [])

  const [activeTab, setActiveTab] = useState<EnquiriesTab>(initialMatchId ? 'tools' : 'pipeline')
  const [matchId, setMatchId] = useState(initialMatchId)
  const [requestedQuantity, setRequestedQuantity] = useState('500')
  const [quantityUnit, setQuantityUnit] = useState<QuantityUnit>('KG')
  const [proposedPrice, setProposedPrice] = useState('12.5')
  const [currency, setCurrency] = useState('LKR')

  const [sampleIdInput, setSampleIdInput] = useState('')
  const [sampleRefInput, setSampleRefInput] = useState('')
  const [completionDate, setCompletionDate] = useState('2026-12-06')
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

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'Overview', to: '/' }, { label: 'Enquiries & Exchanges' }]}
        title="Enquiries, samples &amp; completed exchanges"
        description="Progress qualified buyer-supplier matches through enquiry submission, traceable sample handling, agreement recording, and attested exchange completion."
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
      <div
        role="tablist"
        aria-label="Enquiries workspace views"
        className="inline-flex flex-wrap gap-1 rounded-lg border border-[#e3e7e3] bg-white p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'pipeline'}
          onClick={() => setActiveTab('pipeline')}
          className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
            activeTab === 'pipeline'
              ? 'bg-[#164e36] text-white'
              : 'text-[#43534c] hover:bg-[#f1f4f1] hover:text-[#14221d]'
          }`}
        >
          Active enquiries ({enquiriesQuery.data?.items.length ?? 0})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'tools'}
          onClick={() => setActiveTab('tools')}
          className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
            activeTab === 'tools'
              ? 'bg-[#164e36] text-white'
              : 'text-[#43534c] hover:bg-[#f1f4f1] hover:text-[#14221d]'
          }`}
        >
          Create enquiry &amp; sample dispatch
        </button>
      </div>

      {actionBanner && (
        <div
          role="status"
          className="rv-panel-reveal flex items-center gap-2 rounded-xl border border-[#b8dac6] bg-[#ecf6f0] p-4 text-xs font-medium text-[#145338]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#164e36]" aria-hidden="true" />
          <span>{actionBanner}</span>
        </div>
      )}

      {lastCompletion && (
        <section className="rv-card rv-panel-reveal border-[#b8dac6] bg-[#f7fbf9] p-5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#14221d]">Latest recorded exchange</h2>
            <TrustBadge variant="EXCHANGE_RECORDED" />
          </div>
          <p className="text-xs text-[#43534c] tabular-nums">
            Confirmed quantity:{' '}
            <span className="font-semibold text-[#14221d]">
              {lastCompletion.impact_record.material_quantity}{' '}
              {lastCompletion.impact_record.quantity_unit}
            </span>{' '}
            · Verification status: {lastCompletion.impact_record.verification_status}
          </p>
        </section>
      )}

      {activeTab === 'tools' ? (
        <div className="rv-panel-reveal grid gap-6 lg:grid-cols-12">
          <section className="rv-card p-6 space-y-4 lg:col-span-6">
            <div className="flex items-center gap-2">
              <Handshake className="h-4 w-4 text-[#164e36]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[#14221d]">Create buyer enquiry</h2>
            </div>
            {createMutation.isError && <ErrorAlert error={createMutation.error} />}
            <form onSubmit={handleCreateSubmit} className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="enq-match-id" className="block text-xs font-medium text-[#14221d]">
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
                <label htmlFor="enq-qty" className="block text-xs font-medium text-[#14221d]">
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
                <label htmlFor="enq-unit" className="block text-xs font-medium text-[#14221d]">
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
                <label htmlFor="enq-price" className="block text-xs font-medium text-[#14221d]">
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
                <label htmlFor="enq-curr" className="block text-xs font-medium text-[#14221d]">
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

          <section className="rv-card p-6 space-y-4 lg:col-span-6">
            <div className="flex items-center gap-2">
              <PackageCheck className="h-4 w-4 text-[#164e36]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[#14221d]">
                Sample dispatch / receipt &amp; completion settings
              </h2>
            </div>
            {sampleStatusMutation.isError && <ErrorAlert error={sampleStatusMutation.error} />}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="sample-id" className="block text-xs font-medium text-[#14221d]">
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
                <label htmlFor="sample-ref" className="block text-xs font-medium text-[#14221d]">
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
                <label htmlFor="comp-date" className="block text-xs font-medium text-[#14221d]">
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
                <label htmlFor="comp-baseline" className="block text-xs font-medium text-[#14221d]">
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
                Supplier: mark DISPATCHED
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
                Buyer: mark RECEIVED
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
            <div className="grid gap-4 md:grid-cols-2">
              {enquiriesQuery.data.items.map((enq) => {
                const isSupplierParty = myBusinessIds.has(enq.supplier_business_id)
                const isBuyerParty = myBusinessIds.has(enq.buyer_business_id)
                return (
                  <article key={enq.enquiry_id} className="rv-card p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] text-[#5f7068] break-all">
                          {enq.enquiry_id}
                        </span>
                        <h3 className="mt-0.5 text-base font-semibold text-[#14221d] tabular-nums">
                          {enq.requested_quantity} {enq.quantity_unit} ·{' '}
                          {enq.proposed_price !== null
                            ? `${enq.proposed_price} ${enq.currency}`
                            : enq.currency}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#5f7068]">
                          {isSupplierParty ? 'Supplier party' : ''}{' '}
                          {isBuyerParty ? 'Buyer party' : ''}
                        </p>
                      </div>
                      <TrustBadge
                        variant={enq.status === 'COMPLETED' ? 'EXCHANGE_RECORDED' : 'ACTIVE'}
                        customLabel={enq.status}
                      />
                    </div>

                    <div className="flex flex-wrap gap-2 border-t border-[#eef1ee] pt-3">
                      {enq.status === 'SUBMITTED' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            statusMutation.mutate({ enquiryId: enq.enquiry_id, status: 'RECEIVED' })
                          }
                        >
                          Mark RECEIVED
                        </Button>
                      )}
                      {(enq.status === 'RECEIVED' || enq.status === 'UNDER_DISCUSSION') && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => requestSampleMutation.mutate(enq.enquiry_id)}
                        >
                          Request sample
                        </Button>
                      )}
                      {(enq.status === 'SAMPLE_REQUESTED' ||
                        enq.status === 'SAMPLE_RECEIVED' ||
                        enq.status === 'TECHNICAL_REVIEW') && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            statusMutation.mutate({ enquiryId: enq.enquiry_id, status: 'ACCEPTED' })
                          }
                        >
                          Accept terms
                        </Button>
                      )}
                      {(enq.status === 'ACCEPTED' || enq.status === 'TECHNICAL_REVIEW') && (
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
                      {enq.status === 'AGREEMENT_REACHED' && (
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
