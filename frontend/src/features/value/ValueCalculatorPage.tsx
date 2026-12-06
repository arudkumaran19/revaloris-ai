import { useMutation } from '@tanstack/react-query'
import { Calculator } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { ErrorAlert } from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
import type { QuantityUnit } from '../../lib/types'
import { useAuth } from '../auth/authContextStore'
import { calculateCircularValue } from './valueApi'

const UNITS: QuantityUnit[] = ['KG', 'TONNE', 'LITER', 'CUBIC_METER', 'UNIT']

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

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    calcMutation.mutate()
  }

  const res = calcMutation.data

  return (
    <div className="space-y-6">
      <header className="rounded-xl border border-[#d4ddd6] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-[#132a22]">
            Circular value estimate calculator
          </h1>
          <TrustBadge variant="ESTIMATE" />
        </div>
        <p className="mt-1.5 text-sm text-[#4a6258]">
          Deterministic functional-unit economic comparison (
          <code className="rounded bg-[#ebf0ec] px-1 py-0.5 font-mono text-xs text-[#132a22]">
            C_a = (C_m + C_t + C_p + C_q + C_h + C_s) / Y
          </code>
          ). Inputs are user-supplied estimates and are not independently verified.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[#d4ddd6] bg-white p-6 space-y-4 lg:col-span-6"
        >
          <h2 className="text-base font-semibold text-[#132a22]">Cost &amp; yield inputs</h2>
          {calcMutation.isError && <ErrorAlert error={calcMutation.error} />}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="val-conv" className="block text-xs font-medium text-[#132a22]">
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
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="val-mat" className="block text-xs font-medium text-[#132a22]">
                Material purchase cost / input unit
              </label>
              <input
                id="val-mat"
                type="number"
                required
                min="0"
                step="any"
                value={materialCost}
                onChange={(e) => setMaterialCost(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="val-trans" className="block text-xs font-medium text-[#132a22]">
                Transport cost / input unit
              </label>
              <input
                id="val-trans"
                type="number"
                required
                min="0"
                step="any"
                value={transportCost}
                onChange={(e) => setTransportCost(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="val-proc" className="block text-xs font-medium text-[#132a22]">
                Processing cost / input unit
              </label>
              <input
                id="val-proc"
                type="number"
                required
                min="0"
                step="any"
                value={processingCost}
                onChange={(e) => setProcessingCost(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="val-test" className="block text-xs font-medium text-[#132a22]">
                Testing cost / input unit
              </label>
              <input
                id="val-test"
                type="number"
                required
                min="0"
                step="any"
                value={testingCost}
                onChange={(e) => setTestingCost(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="val-hand" className="block text-xs font-medium text-[#132a22]">
                Handling cost / input unit
              </label>
              <input
                id="val-hand"
                type="number"
                required
                min="0"
                step="any"
                value={handlingCost}
                onChange={(e) => setHandlingCost(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="val-stor" className="block text-xs font-medium text-[#132a22]">
                Storage cost / input unit
              </label>
              <input
                id="val-stor"
                type="number"
                required
                min="0"
                step="any"
                value={storageCost}
                onChange={(e) => setStorageCost(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="val-yield" className="block text-xs font-medium text-[#132a22]">
                Usable yield ratio (0 &lt; Y &lt;= 1)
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
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="val-unit" className="block text-xs font-medium text-[#132a22]">
                Shared quantity unit
              </label>
              <select
                id="val-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value as QuantityUnit)}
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
              <label htmlFor="val-curr" className="block text-xs font-medium text-[#132a22]">
                Currency (3-letter)
              </label>
              <input
                id="val-curr"
                type="text"
                required
                maxLength={3}
                value={currency}
                onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm uppercase"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={calcMutation.isPending}
            className="rv-btn inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#185a3f] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#114430] disabled:opacity-55"
          >
            <Calculator className="h-4 w-4" aria-hidden="true" />
            <span>{calcMutation.isPending ? 'Calculating…' : 'Calculate functional value'}</span>
          </button>
        </form>

        <section className="rounded-xl border border-[#d4ddd6] bg-white p-6 space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#132a22]">Estimate output</h2>
            <TrustBadge variant="ESTIMATE" />
          </div>

          {!res ? (
            <p className="text-sm text-[#4a6258]">
              Submit the inputs on the left to calculate yield-adjusted functional unit cost and
              break-even material price.
            </p>
          ) : (
            <div className="rv-panel-reveal space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-[#e0e8e2] bg-[#f8faf8] p-4">
                  <p className="text-xs text-[#4a6258]">Alternative cost / functional {res.unit}</p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-[#132a22]">
                    {res.alternative_cost_per_functional_unit} {res.currency}
                  </p>
                </div>
                <div className="rounded-lg border border-[#e0e8e2] bg-[#f8faf8] p-4">
                  <p className="text-xs text-[#4a6258]">Estimated net savings / functional {res.unit}</p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-[#185a3f]">
                    {res.estimated_savings_per_functional_unit} {res.currency}
                  </p>
                </div>
                <div className="rounded-lg border border-[#e0e8e2] bg-[#f8faf8] p-4">
                  <p className="text-xs text-[#4a6258]">Conventional cost / functional {res.unit}</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-[#132a22]">
                    {res.conventional_cost_per_functional_unit} {res.currency}
                  </p>
                </div>
                <div className="rounded-lg border border-[#e0e8e2] bg-[#f8faf8] p-4">
                  <p className="text-xs text-[#4a6258]">Break-even material price / input {res.unit}</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-[#132a22]">
                    {res.break_even_material_price} {res.currency}
                  </p>
                </div>
              </div>

              {res.calculation_breakdown.break_even_note && (
                <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                  {res.calculation_breakdown.break_even_note}
                </div>
              )}

              {res.missing_assumptions.length > 0 && (
                <div className="border-t border-[#ebf0ec] pt-3">
                  <p className="text-xs font-semibold text-[#132a22]">Assumptions &amp; caveats</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-[#4a6258]">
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
