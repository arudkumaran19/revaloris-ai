import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bot, GitCompare, Handshake } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { CircularScoreRing, CompositorBar } from '../../components/EnterprisePrimitives'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
import type {
  AvailabilityFrequency,
  MatchRecord,
  QuantityUnit,
  RequirementStatus,
} from '../../lib/types'
import { useAuth } from '../auth/authContextStore'
import { fetchMaterialCategories } from '../businesses/businessApi'
import {
  calculateRequirementMatches,
  createRequirement,
  explainMatch,
  fetchMyRequirements,
} from './requirementsApi'

const UNITS: QuantityUnit[] = ['KG', 'TONNE', 'LITER', 'CUBIC_METER', 'UNIT']
const FREQUENCIES: AvailabilityFrequency[] = [
  'ONE_OFF',
  'DAILY',
  'WEEKLY',
  'MONTHLY',
  'SEASONAL',
  'CONTINUOUS',
]

export function RequirementsPage() {
  const { accessToken } = useAuth()
  const queryClient = useQueryClient()

  const [categoryCode, setCategoryCode] = useState('AGRICULTURAL_BYPRODUCT')
  const [intendedApplication, setIntendedApplication] = useState('')
  const [requiredQuantity, setRequiredQuantity] = useState('500')
  const [quantityUnit, setQuantityUnit] = useState<QuantityUnit>('KG')
  const [frequency, setFrequency] = useState<AvailabilityFrequency>('WEEKLY')
  const [maxMoisture, setMaxMoisture] = useState('15')
  const [conventionalCost, setConventionalCost] = useState('')
  const [budgetPerUnit, setBudgetPerUnit] = useState('')
  const [currency, setCurrency] = useState('LKR')
  const [preferredDistrict, setPreferredDistrict] = useState('')
  const [reqStatus, setReqStatus] = useState<RequirementStatus>('ACTIVE')

  const [selectedReqId, setSelectedReqId] = useState<string | null>(null)
  const [matchResults, setMatchResults] = useState<MatchRecord[]>([])
  const [explainingMatchId, setExplainingMatchId] = useState<string | null>(null)

  const categoriesQuery = useQuery({
    queryKey: ['categories', accessToken],
    queryFn: () => fetchMaterialCategories(accessToken!),
    enabled: Boolean(accessToken),
  })

  const requirementsQuery = useQuery({
    queryKey: ['requirements', accessToken],
    queryFn: () => fetchMyRequirements(accessToken!),
    enabled: Boolean(accessToken),
    retry: false,
  })

  const createMutation = useMutation({
    mutationFn: () => {
      const specs: Record<string, unknown> = {}
      if (maxMoisture.trim()) {
        specs.max_moisture_percent = Number(maxMoisture)
      }
      return createRequirement(accessToken!, {
        category_code: categoryCode,
        intended_application: intendedApplication.trim(),
        required_quantity: Number(requiredQuantity),
        quantity_unit: quantityUnit,
        availability_frequency: frequency,
        specifications: specs,
        conventional_unit_cost: conventionalCost.trim() ? Number(conventionalCost) : null,
        budget_per_unit: budgetPerUnit.trim() ? Number(budgetPerUnit) : null,
        currency: currency.trim().toUpperCase(),
        preferred_district: preferredDistrict.trim() || null,
        status: reqStatus,
      })
    },
    onSuccess: async () => {
      setIntendedApplication('')
      await queryClient.invalidateQueries({ queryKey: ['requirements'] })
    },
  })

  const matchMutation = useMutation({
    mutationFn: (requirementId: string) => calculateRequirementMatches(accessToken!, requirementId),
    onSuccess: (data) => {
      setSelectedReqId(data.requirement_id)
      setMatchResults(data.matches)
    },
  })

  const explainMutation = useMutation({
    mutationFn: async (matchId: string) => {
      setExplainingMatchId(matchId)
      return explainMatch(accessToken!, matchId)
    },
    onSuccess: (updatedMatch) => {
      setMatchResults((prev) =>
        prev.map((m) => (m.match_id === updatedMatch.match_id ? updatedMatch : m)),
      )
      setExplainingMatchId(null)
    },
    onError: () => {
      setExplainingMatchId(null)
    },
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    createMutation.mutate()
  }

  return (
    <div className="space-y-6">
      <header className="rounded-xl border border-[#d4ddd6] bg-white p-6">
        <h1 className="text-2xl font-bold tracking-tight text-[#132a22]">
          Buyer requirements &amp; deterministic matching
        </h1>
        <p className="mt-1.5 text-sm text-[#4a6258]">
          Compatibility scores (0.30P + 0.25Q + 0.15V + 0.10L + 0.15E + 0.05S) and safety gates
          run deterministically in Python. AI explanations summarize results without modifying scores
          or eligibility.
        </p>
      </header>

      <section className="rounded-xl border border-[#d4ddd6] bg-white p-6 space-y-4">
        <h2 className="text-lg font-semibold text-[#132a22]">Create buyer requirement</h2>
        {createMutation.isError && <ErrorAlert error={createMutation.error} />}

        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="req-cat" className="block text-sm font-medium text-[#132a22]">
              Required category
            </label>
            <select
              id="req-cat"
              value={categoryCode}
              onChange={(e) => setCategoryCode(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            >
              {(categoriesQuery.data?.categories ?? []).length > 0 ? (
                categoriesQuery.data!.categories.map((cat) => (
                  <option key={cat.code} value={cat.code}>
                    {cat.label}
                  </option>
                ))
              ) : (
                <option value="AGRICULTURAL_BYPRODUCT">AGRICULTURAL_BYPRODUCT</option>
              )}
            </select>
          </div>

          <div>
            <label htmlFor="req-app" className="block text-sm font-medium text-[#132a22]">
              Intended industrial application
            </label>
            <input
              id="req-app"
              type="text"
              required
              minLength={2}
              value={intendedApplication}
              onChange={(e) => setIntendedApplication(e.target.value)}
              placeholder="Biomass boiler feedstock"
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="req-qty" className="block text-sm font-medium text-[#132a22]">
                Quantity
              </label>
              <input
                id="req-qty"
                type="number"
                required
                min="0.01"
                step="any"
                value={requiredQuantity}
                onChange={(e) => setRequiredQuantity(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-2.5 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="req-unit" className="block text-sm font-medium text-[#132a22]">
                Unit
              </label>
              <select
                id="req-unit"
                value={quantityUnit}
                onChange={(e) => setQuantityUnit(e.target.value as QuantityUnit)}
                className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-2 py-2 text-sm"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="req-freq" className="block text-sm font-medium text-[#132a22]">
                Frequency
              </label>
              <select
                id="req-freq"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as AvailabilityFrequency)}
                className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-2 py-2 text-sm"
              >
                {FREQUENCIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="req-moisture" className="block text-sm font-medium text-[#132a22]">
                Max moisture %
              </label>
              <input
                id="req-moisture"
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={maxMoisture}
                onChange={(e) => setMaxMoisture(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="req-district" className="block text-sm font-medium text-[#132a22]">
                Preferred district
              </label>
              <input
                id="req-district"
                type="text"
                value={preferredDistrict}
                onChange={(e) => setPreferredDistrict(e.target.value)}
                placeholder="Kurunegala"
                className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="req-conv" className="block text-sm font-medium text-[#132a22]">
                Conventional cost
              </label>
              <input
                id="req-conv"
                type="number"
                min="0"
                step="any"
                value={conventionalCost}
                onChange={(e) => setConventionalCost(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-2.5 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="req-budget" className="block text-sm font-medium text-[#132a22]">
                Budget / unit
              </label>
              <input
                id="req-budget"
                type="number"
                min="0"
                step="any"
                value={budgetPerUnit}
                onChange={(e) => setBudgetPerUnit(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-2.5 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="req-curr" className="block text-sm font-medium text-[#132a22]">
                Currency
              </label>
              <input
                id="req-curr"
                type="text"
                maxLength={3}
                value={currency}
                onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-2.5 py-2 text-sm uppercase"
              />
            </div>
          </div>

          <div>
            <label htmlFor="req-status" className="block text-sm font-medium text-[#132a22]">
              Initial status
            </label>
            <select
              id="req-status"
              value={reqStatus}
              onChange={(e) => setReqStatus(e.target.value as RequirementStatus)}
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            >
              <option value="ACTIVE">ACTIVE (requires verified ACTIVE buyer business)</option>
              <option value="DRAFT">DRAFT (allowed while business is pending)</option>
            </select>
          </div>

          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-md bg-[#185a3f] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#114430] disabled:opacity-55"
            >
              {createMutation.isPending ? 'Saving requirement...' : 'Save requirement'}
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#132a22]">Your buyer requirements</h2>
        {matchMutation.isError && <ErrorAlert error={matchMutation.error} />}
        {requirementsQuery.isLoading && <LoadingState label="Loading requirements..." />}
        {requirementsQuery.isError && (
          <ErrorAlert
            error={requirementsQuery.error}
            onRetry={() => void requirementsQuery.refetch()}
          />
        )}
        {requirementsQuery.data && requirementsQuery.data.items.length === 0 && (
          <EmptyState
            title="No buyer requirements saved yet"
            description="Create a buyer requirement above to calculate deterministic candidate material matches."
          />
        )}
        {requirementsQuery.data && requirementsQuery.data.items.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            {requirementsQuery.data.items.map((req) => (
              <article
                key={req.requirement_id}
                className="rounded-xl border border-[#d4ddd6] bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-[#132a22]">
                      {req.intended_application}
                    </h3>
                    <p className="text-xs text-[#4a6258]">
                      {req.category_code} · {req.required_quantity} {req.quantity_unit}
                    </p>
                  </div>
                  <TrustBadge
                    variant={req.status === 'ACTIVE' ? 'ACTIVE' : 'PENDING_VERIFICATION'}
                    customLabel={req.status}
                  />
                </div>
                <div className="flex justify-end border-t border-[#ebf0ec] pt-3">
                  <button
                    type="button"
                    disabled={matchMutation.isPending}
                    onClick={() => matchMutation.mutate(req.requirement_id)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#185a3f] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#114430] disabled:opacity-55"
                  >
                    <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Calculate deterministic matches</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {selectedReqId && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-[#132a22]">
            Candidate matches ({matchResults.length})
          </h2>
          {explainMutation.isError && <ErrorAlert error={explainMutation.error} />}
          {matchResults.length === 0 ? (
            <EmptyState
              title="No eligible or provisional matches found"
              description="No published supplier listings passed mandatory compatibility gates for this requirement."
            />
          ) : (
            <div className="space-y-4">
              {matchResults.map((match) => (
                <article
                  key={match.match_id}
                  className="rv-interactive-card rounded-xl border border-[#d4ddd6] bg-white p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <CircularScoreRing
                        value={Number(match.score)}
                        size={74}
                        strokeWidth={7}
                        label={`${Math.round(Number(match.score))}%`}
                        sublabel="score"
                        accentHex={match.eligibility === 'ELIGIBLE' ? '#185a3f' : '#b7791f'}
                      />
                      <div className="space-y-1">
                        <div className="text-xs font-medium text-[#4a6258] tabular-nums">
                          Deterministic compatibility:{' '}
                          <span className="font-semibold text-[#132a22]">
                            {Number(match.score).toFixed(2)} / 100
                          </span>
                        </div>
                        <TrustBadge variant={match.eligibility} />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {match.eligibility !== 'INELIGIBLE' && (
                        <Link
                          to={`/enquiries?matchId=${encodeURIComponent(match.match_id)}`}
                          className="rv-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#185a3f] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#114430]"
                        >
                          <Handshake className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Create enquiry</span>
                        </Link>
                      )}
                      <button
                        type="button"
                        disabled={explainingMatchId === match.match_id}
                        onClick={() => explainMutation.mutate(match.match_id)}
                        className="rv-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#36498f] bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-900 hover:bg-indigo-100 disabled:opacity-55"
                      >
                        <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {explainingMatchId === match.match_id
                            ? 'Generating AI explanation…'
                            : 'Explain match with AI'}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-3 border-t border-[#ebf0ec] pt-3 sm:grid-cols-2 lg:grid-cols-3">
                    {Object.entries(match.breakdown).map(([dim, val]) => {
                      const weights: Record<string, number> = {
                        process_compatibility: 30,
                        quality_compatibility: 25,
                        quantity_compatibility: 15,
                        logistics: 10,
                        economics: 15,
                        supply_consistency: 5,
                      }
                      const maxDim = weights[dim] ?? 30
                      const numericVal = Number(val)
                      return (
                        <CompositorBar
                          key={dim}
                          label={`${dim.replaceAll('_', ' ')} (${maxDim}%)`}
                          valueText={numericVal.toFixed(1)}
                          ratio={numericVal / maxDim}
                          barColorClass={
                            match.eligibility === 'ELIGIBLE' ? 'bg-[#185a3f]' : 'bg-[#d98829]'
                          }
                        />
                      )
                    })}
                  </div>

                  {match.missing_information.length > 0 && (
                    <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                      <span className="font-semibold">Missing evidence / info:</span>{' '}
                      {match.missing_information.join(', ')}
                    </div>
                  )}

                  {match.explanation && (
                    <div className="rv-panel-reveal rounded-md border border-indigo-200 bg-indigo-50/70 p-3 text-sm text-indigo-950">
                      <p className="mb-1 text-xs font-semibold">AI explanation (read-only)</p>
                      <p>{match.explanation}</p>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
