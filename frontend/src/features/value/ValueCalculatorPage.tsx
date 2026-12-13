import { useMutation } from '@tanstack/react-query'
import { Calculator, Sparkles } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { CompositorBar } from '../../components/EnterprisePrimitives'
import { ErrorAlert } from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { formatCodeLabel, formatMoney } from '../../lib/formatters'
import type { QuantityUnit } from '../../lib/types'
import { useAuth } from '../auth/authContextStore'
import { calculateCircularValue, explainCircularValue } from './valueApi'

const UNITS: QuantityUnit[] = ['KG', 'TONNE', 'LITER', 'CUBIC_METER', 'UNIT']

const VALUE_SCENARIOS = [
  {
    label: 'Rice husk fuel',
    conv: '45',
    mat: '12',
    trans: '6',
    proc: '8',
    test: '2',
    hand: '1.5',
    stor: '1',
    yieldRatio: '0.85',
    unit: 'KG' as QuantityUnit,
  },
  {
    label: 'Wood pellet conversion',
    conv: '52000',
    mat: '18500',
    trans: '5400',
    proc: '7200',
    test: '1500',
    hand: '1200',
    stor: '900',
    yieldRatio: '0.92',
    unit: 'TONNE' as QuantityUnit,
  },
  {
    label: 'Coir media blend',
    conv: '28',
    mat: '9',
    trans: '4',
    proc: '5',
    test: '1.5',
    hand: '1',
    stor: '0.8',
    yieldRatio: '0.88',
    unit: 'KG' as QuantityUnit,
  },
]

export function ValueCalculatorPage() {
  const { accessToken } = useAuth()

  const [conventionalCost, setConventionalCost] = useState('45')
  const [materialCost, setMaterialCost] = useState('12')
  const [transportCost, setTransportCost] = useState('6')
  const [processingCost, setProcessingCost] = useState('8')
  const [testingCost, setTestingCost] = useState('2')
  const [handlingCost, setHandlingCost] = useState('1.5')
  const [storageCost, setStorageCost] = useState('1')
  const [usableYieldRatio, setUsableYieldRatio] = useState('0.85')
  const [unit, setUnit] = useState<QuantityUnit>('KG')
  const [currency, setCurrency] = useState('LKR')

  const calcMutation = useMutation({
    mutationFn: () =>
      calculateCircularValue(accessToken!, {
        conventional_cost_per_unit: Number(conventionalCost),
        material_cost: Number(materialCost),
        transport_cost: Number(transportCost),
        processing_cost: Number(processingCost),
        testing_cost: Number(testingCost),
        handling_cost: Number(handlingCost),
        storage_cost: Number(storageCost),
        usable_yield_ratio: Number(usableYieldRatio),
        unit,
        currency: currency.trim().toUpperCase(),
      }),
  })

  const explainMutation = useMutation({
    mutationFn: () =>
      explainCircularValue(accessToken!, {
        conventional_cost_per_unit: Number(conventionalCost),
        material_cost: Number(materialCost),
        transport_cost: Number(transportCost),
        processing_cost: Number(processingCost),
        testing_cost: Number(testingCost),
        handling_cost: Number(handlingCost),
        storage_cost: Number(storageCost),
        usable_yield_ratio: Number(usableYieldRatio),
        unit,
        currency: currency.trim().toUpperCase(),
      }),
  })

  function applyScenario(s: (typeof VALUE_SCENARIOS)[number]) {
    setConventionalCost(s.conv)
    setMaterialCost(s.mat)
    setTransportCost(s.trans)
    setProcessingCost(s.proc)
    setTestingCost(s.test)
    setHandlingCost(s.hand)
    setStorageCost(s.stor)
    setUsableYieldRatio(s.yieldRatio)
    setUnit(s.unit)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    calcMutation.mutate()
  }

  const res = calcMutation.data ?? explainMutation.data?.calculation

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'Overview', to: '/' }, { label: 'Value Calculator' }]}
        title="Circular value estimate calculator"
        description="Compare yield-adjusted alternative material cost per functional unit against your baseline assumptions."
        badge={<TrustBadge variant="ESTIMATE" />}
      />

      <div className="flex flex-wrap items-center gap-2 border-b border-[#e2dcd1] pb-4">
        <span className="text-xs font-medium text-[#696f68]">Sample scenarios:</span>
        {VALUE_SCENARIOS.map((scenario) => (
          <button
            key={scenario.label}
            type="button"
            onClick={() => applyScenario(scenario)}
            className="rounded-[4px] border border-[#cbc3b5] bg-[#f4f0e8] px-3 py-1.5 text-xs font-medium text-[#151916] transition-colors hover:border-[#151916] hover:bg-white cursor-pointer"
          >
            {scenario.label}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <form onSubmit={handleSubmit} className="rv-card min-w-0 p-6 space-y-5 lg:col-span-6">
          <div>
            <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[#151916]">
              Cost &amp; yield inputs
            </h2>
            <p className="mt-0.5 text-xs text-[#696f68]">
              User-provided commercial assumptions per input unit and usable yield ratio.
            </p>
          </div>
          {calcMutation.isError && <ErrorAlert error={calcMutation.error} />}

          <fieldset className="space-y-3 border-t border-[#ede8df] pt-4">
            <legend className="text-xs font-semibold text-[#151916]">
              Baseline benchmark &amp; functional yield
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="val-conv" className="block text-xs font-medium text-[#151916]">
                  Conventional cost / functional unit
                </label>
                <input
                  id="val-conv"
                  type="number"
                  required
                  min="0"
                  step="any"
                  value={conventionalCost}
                  onChange={(e) => setConventionalCost(e.target.value)}
                  className="rv-input mt-1 tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="val-yield" className="block text-xs font-medium text-[#151916]">
                  Usable yield ratio (0 &lt; Y &le; 1)
                </label>
                <input
                  id="val-yield"
                  type="number"
                  required
                  min="0.01"
                  max="1"
                  step="0.01"
                  value={usableYieldRatio}
                  onChange={(e) => setUsableYieldRatio(e.target.value)}
                  className="rv-input mt-1 tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="val-unit" className="block text-xs font-medium text-[#151916]">
                  Functional unit
                </label>
                <select
                  id="val-unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as QuantityUnit)}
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
                <label htmlFor="val-curr" className="block text-xs font-medium text-[#151916]">
                  Currency (3-letter)
                </label>
                <input
                  id="val-curr"
                  type="text"
                  required
                  maxLength={3}
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                  className="rv-input mt-1 uppercase"
                />
              </div>
            </div>
          </fieldset>

          <fieldset className="space-y-3 border-t border-[#ede8df] pt-4">
            <legend className="text-xs font-semibold text-[#151916]">
              Alternative material &amp; qualification costs
            </legend>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="val-mat" className="block text-xs font-medium text-[#151916]">
                  Purchase / input unit
                </label>
                <input
                  id="val-mat"
                  type="number"
                  required
                  min="0"
                  step="any"
                  value={materialCost}
                  onChange={(e) => setMaterialCost(e.target.value)}
                  className="rv-input mt-1 tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="val-proc" className="block text-xs font-medium text-[#151916]">
                  Processing / unit
                </label>
                <input
                  id="val-proc"
                  type="number"
                  required
                  min="0"
                  step="any"
                  value={processingCost}
                  onChange={(e) => setProcessingCost(e.target.value)}
                  className="rv-input mt-1 tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="val-test" className="block text-xs font-medium text-[#151916]">
                  Lab testing / unit
                </label>
                <input
                  id="val-test"
                  type="number"
                  required
                  min="0"
                  step="any"
                  value={testingCost}
                  onChange={(e) => setTestingCost(e.target.value)}
                  className="rv-input mt-1 tabular-nums"
                />
              </div>
            </div>
          </fieldset>

          <fieldset className="space-y-3 border-t border-[#ede8df] pt-4">
            <legend className="text-xs font-semibold text-[#151916]">
              Logistics &amp; site handling
            </legend>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="val-trans" className="block text-xs font-medium text-[#151916]">
                  Transport / unit
                </label>
                <input
                  id="val-trans"
                  type="number"
                  required
                  min="0"
                  step="any"
                  value={transportCost}
                  onChange={(e) => setTransportCost(e.target.value)}
                  className="rv-input mt-1 tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="val-hand" className="block text-xs font-medium text-[#151916]">
                  Handling / unit
                </label>
                <input
                  id="val-hand"
                  type="number"
                  required
                  min="0"
                  step="any"
                  value={handlingCost}
                  onChange={(e) => setHandlingCost(e.target.value)}
                  className="rv-input mt-1 tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="val-stor" className="block text-xs font-medium text-[#151916]">
                  Storage / unit
                </label>
                <input
                  id="val-stor"
                  type="number"
                  required
                  min="0"
                  step="any"
                  value={storageCost}
                  onChange={(e) => setStorageCost(e.target.value)}
                  className="rv-input mt-1 tabular-nums"
                />
              </div>
            </div>
          </fieldset>

          <div className="flex flex-wrap justify-end gap-2 border-t border-[#ede8df] pt-4">
            <Button
              type="button"
              variant="secondary"
              size="md"
              leftIcon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
              isLoading={explainMutation.isPending}
              loadingText="Analyzing…"
              disabled={!accessToken}
              onClick={() => explainMutation.mutate()}
            >
              Analyze sensitivity (AI)
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              leftIcon={<Calculator className="h-4 w-4" aria-hidden="true" />}
              isLoading={calcMutation.isPending}
              loadingText="Calculating…"
            >
              Calculate estimate
            </Button>
          </div>
        </form>

        <section className="rv-card min-w-0 p-6 space-y-5 lg:col-span-6 lg:sticky lg:top-20">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#ede8df] pb-4">
            <div>
              <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[#151916]">
                Estimated economic breakdown
              </h2>
              <p className="mt-0.5 text-xs text-[#696f68]">
                Calculated outputs based solely on entered assumptions (not audited savings).
              </p>
            </div>
            <TrustBadge variant="ESTIMATE" />
          </div>

          {!res ? (
            <div className="space-y-4 text-xs leading-relaxed text-[#454b46]">
              <p>
                Select a sample scenario or adjust your cost and yield inputs, then run the
                calculator to inspect yield-normalised unit economics.
              </p>
              <dl className="divide-y divide-[#ede8df] border-t border-[#ede8df] text-xs">
                <div className="py-3">
                  <dt className="font-semibold text-[#151916]">Yield-normalised formula</dt>
                  <dd className="mt-1 font-mono text-[11px] text-[#454b46]">
                    (Material + Transport + Processing + Testing + Handling + Storage) / Yield
                  </dd>
                </div>
                <div className="pt-3">
                  <dt className="font-semibold text-[#151916]">Reporting boundary</dt>
                  <dd className="mt-1 text-[#696f68]">
                    Estimates remain separate from attested exchange totals and never imply verified
                    carbon savings.
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <div className="rv-panel-reveal space-y-5">
              <div className="border-l-2 border-[#144a37] pl-4">
                <p className="text-xs font-medium text-[#696f68]">
                  Estimated net savings per functional {res.unit}
                </p>
                <p className="mt-1 font-display text-3xl font-semibold tracking-[-0.025em] text-[#144a37] tabular-nums break-words">
                  {formatMoney(res.estimated_savings_per_functional_unit, res.currency)}
                </p>
                <p className="mt-1.5 text-xs text-[#454b46]">
                  Break-even material price / input {res.unit}:{' '}
                  <span className="font-semibold text-[#151916] tabular-nums">
                    {formatMoney(res.break_even_material_price, res.currency)}
                  </span>
                </p>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-[#ede8df] pt-4">
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-[#696f68]">
                    Alternative cost / functional {res.unit}
                  </dt>
                  <dd className="mt-1 text-xl font-semibold text-[#151916] tabular-nums break-words">
                    {formatMoney(res.alternative_cost_per_functional_unit, res.currency)}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-[#696f68]">
                    Conventional cost / functional {res.unit}
                  </dt>
                  <dd className="mt-1 text-xl font-semibold text-[#151916] tabular-nums break-words">
                    {formatMoney(res.conventional_cost_per_functional_unit, res.currency)}
                  </dd>
                </div>
              </dl>

              {(() => {
                const conv = Number(res.conventional_cost_per_functional_unit) || 0
                const alt = Number(res.alternative_cost_per_functional_unit) || 0
                const maxVal = Math.max(conv, alt, 1)
                return (
                  <div className="space-y-3 border-t border-[#ede8df] pt-4">
                    <CompositorBar
                      label="Conventional input cost"
                      value={conv}
                      max={maxVal}
                      displayValue={formatMoney(
                        res.conventional_cost_per_functional_unit,
                        res.currency,
                      )}
                      tone="warning"
                    />
                    <CompositorBar
                      label="Alternative cost (yield-normalised)"
                      value={alt}
                      max={maxVal}
                      displayValue={formatMoney(
                        res.alternative_cost_per_functional_unit,
                        res.currency,
                      )}
                    />
                  </div>
                )
              })()}

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-[#ede8df] pt-4 text-xs">
                <div className="min-w-0">
                  <dt className="text-[#696f68]">Total alternative input unit cost</dt>
                  <dd className="mt-0.5 font-semibold text-[#151916] tabular-nums">
                    {formatMoney(
                      res.calculation_breakdown.total_alternative_cost_per_input_unit,
                      res.currency,
                    )}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[#696f68]">Yield ratio</dt>
                  <dd className="mt-0.5 font-semibold text-[#151916] tabular-nums">
                    {res.calculation_breakdown.usable_yield_ratio.value}
                  </dd>
                </div>
              </dl>

              {res.calculation_breakdown.break_even_note && (
                <p className="rounded-[6px] border border-[#e7cca1] bg-[#faf3e6] px-3.5 py-2.5 text-xs leading-relaxed text-[#8c5412] break-words">
                  {res.calculation_breakdown.break_even_note}
                </p>
              )}

              {explainMutation.isError && <ErrorAlert error={explainMutation.error} />}

              {explainMutation.data && (
                <div className="rounded-[6px] border border-[#c8ddd1] bg-[#f7faf8] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#144a37]">
                      Sensitivity analysis
                    </span>
                    <span className="font-mono text-[11px] text-[#454b46]">
                      Primary driver: {formatCodeLabel(explainMutation.data.primary_cost_driver)}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#151916]">
                    {explainMutation.data.explanation}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {explainMutation.data.sensitivities.map((s) => (
                      <div
                        key={s.scenario_name}
                        className="rounded-[4px] border border-[#e2dcd1] bg-white px-3 py-2 text-xs"
                      >
                        <p className="text-[11px] font-medium text-[#696f68]">
                          {formatCodeLabel(s.scenario_name)}
                        </p>
                        <p className="mt-0.5 font-semibold text-[#151916] tabular-nums">
                          {formatMoney(s.estimated_savings_per_functional_unit, res.currency)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {res.missing_assumptions.length > 0 && (
                <div className="border-t border-[#ede8df] pt-3">
                  <p className="text-xs font-semibold text-[#151916]">Assumptions &amp; caveats</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-[#696f68]">
                    {res.missing_assumptions.map((note, idx) => (
                      <li key={idx}>{note}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
