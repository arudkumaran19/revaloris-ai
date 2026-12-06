import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Handshake, PackageCheck } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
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

const UNITS: QuantityUnit[] = ['KG', 'TONNE', 'LITER', 'CUBIC_METER', 'UNIT']

export function EnquiriesPage() {
  const { accessToken, profile } = useAuth()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const myBusinessIds = new Set(profile?.memberships.map((m) => m.business_id) ?? [])

  const [matchId, setMatchId] = useState(() => searchParams.get('matchId') ?? '')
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
      setActionBanner(`Created enquiry ${res.enquiry_id} (${res.status}).`)
      setMatchId('')
      await queryClient.invalidateQueries({ queryKey: ['enquiries'] })
    },
  })

  const statusMutation = useMutation({
    mutationFn: ({ enquiryId, status }: { enquiryId: string; status: EnquiryStatus }) =>
      updateEnquiryStatus(accessToken!, enquiryId, { status }),
    onSuccess: async (updated) => {
      setActionBanner(`Enquiry ${updated.enquiry_id} updated to ${updated.status}.`)
      await queryClient.invalidateQueries({ queryKey: ['enquiries'] })
    },
  })

  const requestSampleMutation = useMutation({
    mutationFn: (enquiryId: string) => requestSample(accessToken!, enquiryId, sampleRefInput),
    onSuccess: async (sample) => {
      setSampleIdInput(sample.sample_id)
      setActionBanner(
        `Sample requested: ${sample.sample_reference} (sample_id: ${sample.sample_id}, status: ${sample.status}).`,
      )
      await queryClient.invalidateQueries({ queryKey: ['enquiries'] })
    },
  })

  const sampleStatusMutation = useMutation({
    mutationFn: ({ sampleId, status }: { sampleId: string; status: 'DISPATCHED' | 'RECEIVED' }) =>
      updateSampleStatus(accessToken!, sampleId, status),
    onSuccess: async (sample) => {
      setActionBanner(`Sample ${sample.sample_reference} transitioned to ${sample.status}.`)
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
      setActionBanner(`Commercial agreement recorded (exchange ${ex.exchange_id}, ${ex.status}).`)
      await queryClient.invalidateQueries({ queryKey: ['enquiries'] })
    },
  })

  const completeMutation = useMutation({
    mutationFn: ({
      enquiryId,
      qty,
      unit,
    }: {
      enquiryId: string
      qty: number
      unit: QuantityUnit
    }) =>
      completeExchange(accessToken!, enquiryId, {
        confirmed_quantity: qty,
        quantity_unit: unit,
        completion_date: completionDate,
        baseline_disposal_route: baselineRoute.trim() || null,
      }),
    onSuccess: async (res) => {
      setLastCompletion(res)
      setActionBanner(
        `Exchange ${res.exchange.exchange_id} completed with ${res.impact_record.verification_status} impact record.`,
      )
      await queryClient.invalidateQueries({ queryKey: ['enquiries'] })
    },
  })

  function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setActionBanner(null)
    createMutation.mutate()
  }

  return (
    <div className="space-y-6">
      <header className="rounded-xl border border-[#d4ddd6] bg-white p-6">
        <h1 className="text-2xl font-bold tracking-tight text-[#132a22]">
          Enquiries, samples &amp; completed exchanges
        </h1>
        <p className="mt-1.5 text-sm text-[#4a6258]">
          Progress qualified buyer-supplier matches through enquiry submission, traceable sample
          handling, agreement recording, and attested exchange completion (
          <code className="rounded bg-[#ebf0ec] px-1 py-0.5 font-mono text-xs text-[#132a22]">
            EXCHANGE_RECORDED
          </code>
          ).
        </p>
      </header>

      {actionBanner && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-950"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionBanner}</span>
        </div>
      )}

      {lastCompletion && (
        <section className="rv-panel-reveal rounded-xl border border-emerald-300 bg-emerald-50/70 p-5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-emerald-950">Latest recorded exchange</h2>
            <TrustBadge variant="EXCHANGE_RECORDED" />
          </div>
          <p className="text-sm text-emerald-900 tabular-nums">
            Confirmed quantity: {lastCompletion.impact_record.material_quantity}{' '}
            {lastCompletion.impact_record.quantity_unit} · Status:{' '}
            {lastCompletion.impact_record.verification_status}
          </p>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-[#d4ddd6] bg-white p-6 space-y-4 lg:col-span-6">
          <div className="flex items-center gap-2">
            <Handshake className="h-4 w-4 text-[#185a3f]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#132a22]">Create buyer enquiry</h2>
          </div>
          {createMutation.isError && <ErrorAlert error={createMutation.error} />}
          <form onSubmit={handleCreateSubmit} className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="enq-match-id" className="block text-xs font-medium text-[#132a22]">
                Authorised Match UUID (ELIGIBLE or PROVISIONAL)
              </label>
              <input
                id="enq-match-id"
                type="text"
                required
                spellCheck={false}
                value={matchId}
                onChange={(e) => setMatchId(e.target.value)}
                placeholder="Paste match_id from Requirements & Matching"
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label htmlFor="enq-qty" className="block text-xs font-medium text-[#132a22]">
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
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="enq-unit" className="block text-xs font-medium text-[#132a22]">
                Unit
              </label>
              <select
                id="enq-unit"
                value={quantityUnit}
                onChange={(e) => setQuantityUnit(e.target.value as QuantityUnit)}
                className="mt-1 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="enq-price" className="block text-xs font-medium text-[#132a22]">
                Proposed unit price (optional)
              </label>
              <input
                id="enq-price"
                type="number"
                min="0"
                step="any"
                value={proposedPrice}
                onChange={(e) => setProposedPrice(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="enq-curr" className="block text-xs font-medium text-[#132a22]">
                Currency (3-letter)
              </label>
              <input
                id="enq-curr"
                type="text"
                required
                maxLength={3}
                value={currency}
                onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm uppercase"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="rounded-md bg-[#185a3f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#114430] disabled:opacity-55"
              >
                {createMutation.isPending ? 'Submitting enquiry...' : 'Submit enquiry'}
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-xl border border-[#d4ddd6] bg-white p-6 space-y-4 lg:col-span-6">
          <div className="flex items-center gap-2">
            <PackageCheck className="h-4 w-4 text-[#185a3f]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#132a22]">
              Sample dispatch / receipt &amp; completion settings
            </h2>
          </div>
          {sampleStatusMutation.isError && <ErrorAlert error={sampleStatusMutation.error} />}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="sample-id" className="block text-xs font-medium text-[#132a22]">
                Sample UUID (for dispatch / receipt transition)
              </label>
              <input
                id="sample-id"
                type="text"
                value={sampleIdInput}
                onChange={(e) => setSampleIdInput(e.target.value)}
                placeholder="Auto-filled when you request a sample below"
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label htmlFor="sample-ref" className="block text-xs font-medium text-[#132a22]">
                Optional custom sample ref
              </label>
              <input
                id="sample-ref"
                type="text"
                value={sampleRefInput}
                onChange={(e) => setSampleRefInput(e.target.value)}
                placeholder="SMP-2026-001"
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="comp-date" className="block text-xs font-medium text-[#132a22]">
                Completion date
              </label>
              <input
                id="comp-date"
                type="date"
                value={completionDate}
                onChange={(e) => setCompletionDate(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="comp-baseline" className="block text-xs font-medium text-[#132a22]">
                Stated baseline disposal route (recorded verbatim)
              </label>
              <input
                id="comp-baseline"
                type="text"
                value={baselineRoute}
                onChange={(e) => setBaselineRoute(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!sampleIdInput.trim() || sampleStatusMutation.isPending}
              onClick={() =>
                sampleStatusMutation.mutate({
                  sampleId: sampleIdInput.trim(),
                  status: 'DISPATCHED',
                })
              }
              className="rounded-md border border-[#c3d0c6] bg-white px-3 py-1.5 text-xs font-semibold text-[#132a22] hover:bg-[#f3f5f1] disabled:opacity-50"
            >
              Supplier: mark sample DISPATCHED
            </button>
            <button
              type="button"
              disabled={!sampleIdInput.trim() || sampleStatusMutation.isPending}
              onClick={() =>
                sampleStatusMutation.mutate({
                  sampleId: sampleIdInput.trim(),
                  status: 'RECEIVED',
                })
              }
              className="rounded-md bg-[#185a3f] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#114430] disabled:opacity-50"
            >
              Buyer: mark sample RECEIVED
            </button>
          </div>
        </section>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#132a22]">Active organisation enquiries</h2>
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
        {enquiriesQuery.isLoading && <LoadingState label="Loading organisation enquiries..." />}
        {enquiriesQuery.isError && (
          <ErrorAlert error={enquiriesQuery.error} onRetry={() => void enquiriesQuery.refetch()} />
        )}
        {enquiriesQuery.data && enquiriesQuery.data.items.length === 0 && (
          <EmptyState
            title="No enquiries recorded yet"
            description="Create an enquiry from an authorised match above to initiate B2B sample evaluation and agreement workflows."
          />
        )}
        {enquiriesQuery.data && enquiriesQuery.data.items.length > 0 && (
          <div className="space-y-4">
            {enquiriesQuery.data.items.map((enq) => {
              const isSupplierParty = myBusinessIds.has(enq.supplier_business_id)
              const isBuyerParty = myBusinessIds.has(enq.buyer_business_id)
              return (
                <article
                  key={enq.enquiry_id}
                  className="rounded-xl border border-[#d4ddd6] bg-white p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs text-[#4a6258]">{enq.enquiry_id}</span>
                      <h3 className="text-base font-semibold text-[#132a22] tabular-nums">
                        {enq.requested_quantity} {enq.quantity_unit} ·{' '}
                        {enq.proposed_price !== null
                          ? `${enq.proposed_price} ${enq.currency}`
                          : enq.currency}
                      </h3>
                      <p className="text-xs text-[#4a6258]">
                        {isSupplierParty ? 'Supplier side' : ''}{' '}
                        {isBuyerParty ? 'Buyer side' : ''}
                      </p>
                    </div>
                    <TrustBadge
                      variant={enq.status === 'COMPLETED' ? 'EXCHANGE_RECORDED' : 'ACTIVE'}
                      customLabel={enq.status}
                    />
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-[#ebf0ec] pt-3">
                    {enq.status === 'SUBMITTED' && (
                      <button
                        type="button"
                        onClick={() =>
                          statusMutation.mutate({ enquiryId: enq.enquiry_id, status: 'RECEIVED' })
                        }
                        className="rounded-md border border-[#c3d0c6] px-3 py-1.5 text-xs font-semibold hover:bg-[#f3f5f1]"
                      >
                        Mark RECEIVED
                      </button>
                    )}
                    {(enq.status === 'RECEIVED' || enq.status === 'UNDER_DISCUSSION') && (
                      <button
                        type="button"
                        onClick={() => requestSampleMutation.mutate(enq.enquiry_id)}
                        className="rounded-md border border-[#c3d0c6] px-3 py-1.5 text-xs font-semibold hover:bg-[#f3f5f1]"
                      >
                        Request sample
                      </button>
                    )}
                    {(enq.status === 'SAMPLE_REQUESTED' ||
                      enq.status === 'SAMPLE_RECEIVED' ||
                      enq.status === 'TECHNICAL_REVIEW') && (
                      <button
                        type="button"
                        onClick={() =>
                          statusMutation.mutate({ enquiryId: enq.enquiry_id, status: 'ACCEPTED' })
                        }
                        className="rounded-md border border-[#c3d0c6] px-3 py-1.5 text-xs font-semibold hover:bg-[#f3f5f1]"
                      >
                        Accept terms
                      </button>
                    )}
                    {(enq.status === 'ACCEPTED' || enq.status === 'TECHNICAL_REVIEW') && (
                      <button
                        type="button"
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
                        className="rounded-md bg-[#185a3f] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#114430]"
                      >
                        Record agreement
                      </button>
                    )}
                    {enq.status === 'AGREEMENT_REACHED' && (
                      <button
                        type="button"
                        onClick={() =>
                          completeMutation.mutate({
                            enquiryId: enq.enquiry_id,
                            qty: Number(enq.requested_quantity),
                            unit: enq.quantity_unit,
                          })
                        }
                        className="rounded-md bg-[#185a3f] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#114430]"
                      >
                        Attest completed exchange
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
