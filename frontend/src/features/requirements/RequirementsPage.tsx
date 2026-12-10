import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bot, GitCompare, Handshake, Plus } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { CircularScoreRing, CompositorBar } from '../../components/EnterprisePrimitives'
import {
  AccessRestrictedNotice,
  EmptyState,
  ErrorAlert,
  LoadingState,
} from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { StatusBanner } from '../../components/ui/StatusBanner'
import { useToast } from '../../components/ui/toastStore'
import { ApiClientError } from '../../lib/api'
import { formatCodeLabel } from '../../lib/formatters'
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
  const { accessToken, profile } = useAuth()
  const { pushToast } = useToast()
  const queryClient = useQueryClient()
  const hasBuyerAccess =
    profile?.platform_role === 'ADMIN' ||
    (profile?.memberships.some((m) => m.role === 'BUYER' && m.status === 'ACTIVE') ?? false)

  const [showCreateForm, setShowCreateForm] = useState(false)
  const [categoryCode, setCategoryCode] = useState('AGRICULTURAL_BYPRODUCT')
  const [intendedApplication, setIntendedApplication] = useState('')
  const [requiredQuantity, setRequiredQuantity] = useState('500')
  const [quantityUnit, setQuantityUnit] = useState<QuantityUnit>('KG')
  const [frequency, setFrequency] = useState<AvailabilityFrequency>('WEEKLY')
  const [maxMoisture, setMaxMoisture] = useState('15')
  const [requireLabMoisture, setRequireLabMoisture] = useState(false)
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
        specs.required_attributes = [
          {
            name: 'moisture_content',
            max: Number(maxMoisture),
            unit: 'PERCENT',
            critical: true,
            ...(requireLabMoisture ? { required_verification_status: 'LAB_VERIFIED' } : {}),
          },
        ]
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
      setShowCreateForm(false)
      pushToast({ tone: 'success', title: 'Buyer requirement saved' })
      await queryClient.invalidateQueries({ queryKey: ['requirements'] })
    },
  })

  const matchMutation = useMutation({
    mutationFn: (requirementId: string) => calculateRequirementMatches(accessToken!, requirementId),
    onSuccess: (data) => {
      setSelectedReqId(data.requirement_id)
      setMatchResults(data.matches)
      pushToast({
        tone: 'info',
        title: `Calculated ${data.matches.length} candidate match(es)`,
      })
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

  const isForbidden =
    !hasBuyerAccess ||
    (requirementsQuery.error instanceof ApiClientError && requirementsQuery.error.status === 403)

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'Overview', to: '/' }, { label: 'Buyer Matching' }]}
        title="Buyer requirements &amp; matching"
        description="Requirements clear mandatory safety gates first, then rank deterministically by fit, quality, volume, distance, cost, and supply consistency."
        actions={
          !isForbidden ? (
            <Button
              variant={showCreateForm ? 'outline' : 'primary'}
              size="sm"
              leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
              aria-expanded={showCreateForm}
              onClick={() => setShowCreateForm((prev) => !prev)}
            >
              {showCreateForm ? 'Close form' : 'New requirement'}
            </Button>
          ) : undefined
        }
      />

      {showCreateForm && (
        <section className="rv-card rv-panel-reveal p-6 space-y-4">
          <div className="border-b border-[#ede8df] pb-3">
            <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[#151916]">
              Create buyer requirement
            </h2>
          </div>
          {createMutation.isError && <ErrorAlert error={createMutation.error} />}

          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="req-cat" className="block text-xs font-medium text-[#151916]">
                Required category
              </label>
              <select
                id="req-cat"
                value={categoryCode}
                onChange={(e) => setCategoryCode(e.target.value)}
                className="rv-input mt-1"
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
              <label htmlFor="req-app" className="block text-xs font-medium text-[#151916]">
                Intended industrial application
              </label>
              <input
                id="req-app"
                type="text"
                required
                minLength={2}
                value={intendedApplication}
                onChange={(e) => setIntendedApplication(e.target.value)}
                placeholder="Biomass boiler feedstock…"
                className="rv-input mt-1"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="req-qty" className="block text-xs font-medium text-[#151916]">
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
                  className="rv-input mt-1 tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="req-unit" className="block text-xs font-medium text-[#151916]">
                  Unit
                </label>
                <select
                  id="req-unit"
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
                <label htmlFor="req-freq" className="block text-xs font-medium text-[#151916]">
                  Frequency
                </label>
                <select
                  id="req-freq"
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as AvailabilityFrequency)}
                  className="rv-input mt-1"
                >
                  {FREQUENCIES.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="req-moisture" className="block text-xs font-medium text-[#151916]">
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
                  className="rv-input mt-1 tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="req-district" className="block text-xs font-medium text-[#151916]">
                  Preferred district
                </label>
                <input
                  id="req-district"
                  type="text"
                  value={preferredDistrict}
                  onChange={(e) => setPreferredDistrict(e.target.value)}
                  placeholder="Kurunegala…"
                  className="rv-input mt-1"
                />
              </div>
              <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs text-[#454b46] cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireLabMoisture}
                  onChange={(e) => setRequireLabMoisture(e.target.checked)}
                  className="h-4 w-4 accent-[#144a37]"
                />
                <span>Require laboratory-verified moisture result (hard verification gate)</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="req-conv" className="block text-xs font-medium text-[#151916]">
                  Conventional cost
                </label>
                <input
                  id="req-conv"
                  type="number"
                  min="0"
                  step="any"
                  value={conventionalCost}
                  onChange={(e) => setConventionalCost(e.target.value)}
                  className="rv-input mt-1 tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="req-budget" className="block text-xs font-medium text-[#151916]">
                  Budget / unit
                </label>
                <input
                  id="req-budget"
                  type="number"
                  min="0"
                  step="any"
                  value={budgetPerUnit}
                  onChange={(e) => setBudgetPerUnit(e.target.value)}
                  className="rv-input mt-1 tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="req-curr" className="block text-xs font-medium text-[#151916]">
                  Currency
                </label>
                <input
                  id="req-curr"
                  type="text"
                  maxLength={3}
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                  className="rv-input mt-1 uppercase"
                />
              </div>
            </div>

            <div>
              <label htmlFor="req-status" className="block text-xs font-medium text-[#151916]">
                Initial status
              </label>
              <select
                id="req-status"
                value={reqStatus}
                onChange={(e) => setReqStatus(e.target.value as RequirementStatus)}
                className="rv-input mt-1"
              >
                <option value="ACTIVE">Active (requires verified buyer organisation)</option>
                <option value="DRAFT">Draft (saved privately while pending review)</option>
              </select>
            </div>

            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button variant="outline" size="md" onClick={() => setShowCreateForm(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={createMutation.isPending}
                loadingText="Saving requirement…"
              >
                Save requirement
              </Button>
            </div>
          </form>
        </section>
      )}

      {isForbidden ? (
        <AccessRestrictedNotice
          title="Buyer membership required for requirements &amp; matching"
          description="Creating requirements and calculating candidate matches are restricted to approved Buyer or Hybrid organisations. Your current account does not hold an active Buyer membership."
          actions={
            <>
              <Link
                to="/onboarding"
                className="rv-btn inline-flex min-h-9 items-center rounded-[4px] bg-[#144a37] px-4 py-2 text-xs font-medium text-white hover:bg-[#0d3627]"
              >
                Manage organisations
              </Link>
              <Link
                to="/materials"
                className="rv-btn inline-flex min-h-9 items-center rounded-[4px] border border-[#cbc3b5] bg-white px-4 py-2 text-xs font-medium text-[#151916] hover:bg-[#efeae0]"
              >
                Browse material catalog
              </Link>
            </>
          }
        />
      ) : (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-[#e2dcd1] pb-3">
            <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#151916]">
              Your buyer requirements
            </h2>
            {requirementsQuery.data && (
              <span className="font-mono text-xs text-[#696f68] tabular-nums">
                {requirementsQuery.data.items.length} saved
              </span>
            )}
          </div>
          {matchMutation.isError && <ErrorAlert error={matchMutation.error} />}
          {requirementsQuery.isLoading && (
            <LoadingState variant="cards" label="Loading requirements…" />
          )}
          {requirementsQuery.isError && (
            <ErrorAlert
              error={requirementsQuery.error}
              onRetry={() => void requirementsQuery.refetch()}
            />
          )}
          {requirementsQuery.data && requirementsQuery.data.items.length === 0 && (
            <EmptyState
              title="No buyer requirements saved yet"
              description="Create a buyer requirement to calculate ranked compatibility matches."
              action={
                <Button variant="primary" size="sm" onClick={() => setShowCreateForm(true)}>
                  New requirement
                </Button>
              }
            />
          )}
          {requirementsQuery.data && requirementsQuery.data.items.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2">
              {requirementsQuery.data.items.map((req) => {
                const requiredAttrs = Array.isArray(req.specifications?.required_attributes)
                  ? (req.specifications.required_attributes as Array<{
                      name?: string
                      max?: number
                      min?: number
                      unit?: string
                    }>)
                  : []
                const moistureSpec = requiredAttrs.find((a) => a.name === 'moisture_content')
                return (
                  <article key={req.requirement_id} className="rv-card p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-[#151916]">
                          {req.intended_application}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#696f68]">
                          <span>{formatCodeLabel(req.category_code)}</span> ·{' '}
                          <span className="tabular-nums">
                            {req.required_quantity} {req.quantity_unit}
                          </span>
                          {req.preferred_district ? ` · ${req.preferred_district}` : ''}
                        </p>
                      </div>
                      <TrustBadge
                        variant={req.status === 'ACTIVE' ? 'ACTIVE' : 'PENDING_VERIFICATION'}
                        customLabel={formatCodeLabel(req.status)}
                      />
                    </div>
                    {(req.budget_per_unit !== null || moistureSpec?.max !== undefined) && (
                      <div className="flex flex-wrap gap-3 text-xs text-[#454b46]">
                        {req.budget_per_unit !== null && (
                          <span className="tabular-nums">
                            Budget: {req.budget_per_unit} {req.currency} / {req.quantity_unit}
                          </span>
                        )}
                        {moistureSpec?.max !== undefined && (
                          <span className="tabular-nums">
                            Max moisture: {moistureSpec.max}%
                          </span>
                        )}
                      </div>
                    )}
                    <div className="flex justify-end border-t border-[#ede8df] pt-3">
                      <Button
                        variant="primary"
                        size="sm"
                        leftIcon={<GitCompare className="h-3.5 w-3.5" aria-hidden="true" />}
                        disabled={matchMutation.isPending}
                        onClick={() => matchMutation.mutate(req.requirement_id)}
                      >
                        Calculate matches
                      </Button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      )}

      {selectedReqId && (
        <section className="rv-panel-reveal space-y-4">
          <div className="space-y-3">
            <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#151916] tabular-nums">
              Candidate matches ({matchResults.length})
            </h2>
            <StatusBanner tone="neutral" role="note">
              Mandatory safety and verification gates always override weighted compatibility scores.
              A match is not a completed exchange.
            </StatusBanner>
          </div>
          {explainMutation.isError && <ErrorAlert error={explainMutation.error} />}
          {matchResults.length === 0 ? (
            <EmptyState
              title="No eligible or provisional matches found"
              description="No published supplier listings passed mandatory compatibility gates for this requirement."
            />
          ) : (
            <div className="space-y-4">
              {matchResults.map((match) => (
                <article key={match.match_id} className="rv-card rv-interactive-card p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <CircularScoreRing
                        score={Number(match.score)}
                        label="Score"
                        size={72}
                        isProvisional={match.eligibility !== 'ELIGIBLE'}
                      />
                      <div className="min-w-0 space-y-1.5">
                        <div className="text-xs font-medium text-[#696f68] tabular-nums">
                          Deterministic compatibility:{' '}
                          <span className="font-semibold text-[#151916]">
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
                          className="rv-btn inline-flex min-h-9 items-center gap-1.5 rounded-[4px] bg-[#144a37] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0d3627]"
                        >
                          <Handshake className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Create enquiry</span>
                        </Link>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<Bot className="h-3.5 w-3.5" aria-hidden="true" />}
                        isLoading={explainingMatchId === match.match_id}
                        loadingText="Generating explanation…"
                        onClick={() => explainMutation.mutate(match.match_id)}
                      >
                        Explain match with AI
                      </Button>
                    </div>
                  </div>

                  <div className="grid gap-3 border-t border-[#ede8df] pt-3 sm:grid-cols-2 lg:grid-cols-3">
                    {Object.entries(match.breakdown).map(([dim, val]) => {
                      const weights: Record<string, number> = {
                        process_compatibility: 30,
                        quality_compatibility: 25,
                        quantity_compatibility: 15,
                        logistics: 10,
                        economics: 15,
                        supply_consistency: 5,
                      }
                      const weightPct = weights[dim] ?? 10
                      const numericVal = Number(val)
                      const prettyDim = dim.replaceAll('_', ' ')
                      const formattedLabel =
                        prettyDim.charAt(0).toUpperCase() + prettyDim.slice(1)
                      return (
                        <CompositorBar
                          key={dim}
                          label={`${formattedLabel} (${weightPct}% weight)`}
                          value={numericVal}
                          max={100}
                          displayValue={`${numericVal.toFixed(1)} / 100`}
                          tone={match.eligibility === 'ELIGIBLE' ? 'primary' : 'warning'}
                        />
                      )
                    })}
                  </div>

                  {match.missing_information.length > 0 && (
                    <StatusBanner tone="warning" role="note">
                      <span className="font-semibold">Missing evidence / info:</span>{' '}
                      {match.missing_information.join(', ')}
                    </StatusBanner>
                  )}

                  {match.explanation && (
                    <div className="rv-panel-reveal border-l-2 border-[#144a37] pl-3.5 text-xs leading-relaxed text-[#454b46]">
                      <p className="mb-1 font-medium text-[#151916]">AI explanation (read-only)</p>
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
