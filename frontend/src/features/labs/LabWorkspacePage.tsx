import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, FlaskConical } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
import type { AttributeUnit } from '../../lib/types'
import { useAuth } from '../auth/authContextStore'
import {
  acknowledgeLabSampleReceived,
  createVerificationRequest,
  fetchLabRequests,
  registerLabProfile,
  startLabTesting,
  submitLabResults,
} from './labsApi'

const ATTR_UNITS: AttributeUnit[] = ['PERCENT', 'MJ_PER_KG', 'MM', 'PH', 'PPM', 'KG', 'TONNE', 'DAYS', 'TEXT']

export function LabWorkspacePage() {
  const { accessToken, profile } = useAuth()
  const queryClient = useQueryClient()
  const hasLabRole = profile?.memberships.some((m) => m.role === 'LABORATORY') ?? false

  const [accreditationRef, setAccreditationRef] = useState('')
  const [scopeAttr, setScopeAttr] = useState('moisture_content')
  const [scopeMethods, setScopeMethods] = useState('ISO 18134-1, Oven Drying')
  const [scopeCategories, setScopeCategories] = useState('AGRICULTURAL_BYPRODUCT, WOOD_PROCESSING_RESIDUE')

  const [reqPassportId, setReqPassportId] = useState('')
  const [reqLabId, setReqLabId] = useState('')
  const [reqTests, setReqTests] = useState('moisture_content')

  const [activeRequestId, setActiveRequestId] = useState('')
  const [resultAttr, setResultAttr] = useState('moisture_content')
  const [resultValue, setResultValue] = useState('11.4')
  const [resultUnit, setResultUnit] = useState<AttributeUnit>('PERCENT')
  const [resultMethod, setResultMethod] = useState('ISO 18134-1')
  const [testDate, setTestDate] = useState('2026-12-06')
  const [banner, setBanner] = useState<string | null>(null)

  const labRequestsQuery = useQuery({
    queryKey: ['lab', 'requests', accessToken],
    queryFn: () => fetchLabRequests(accessToken!),
    enabled: Boolean(accessToken && hasLabRole),
    retry: false,
  })

  const profileMutation = useMutation({
    mutationFn: () =>
      registerLabProfile(accessToken!, {
        accreditation_reference: accreditationRef.trim() || null,
        approved_scope: [
          {
            attribute_name: scopeAttr.trim(),
            methods: scopeMethods
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
            category_codes: scopeCategories
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
          },
        ],
      }),
    onSuccess: (res) => {
      setBanner(`Submitted lab profile ${res.lab_id} (${res.verification_status}).`)
    },
  })

  const createReqMutation = useMutation({
    mutationFn: () =>
      createVerificationRequest(accessToken!, {
        passport_id: reqPassportId.trim(),
        lab_id: reqLabId.trim() || null,
        requested_tests: reqTests
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      }),
    onSuccess: (res) => {
      setBanner(`Created verification request ${res.verification_request_id} (${res.status}).`)
      setReqPassportId('')
    },
  })

  const sampleAckMutation = useMutation({
    mutationFn: (id: string) => acknowledgeLabSampleReceived(accessToken!, id),
    onSuccess: async (res) => {
      setBanner(`Verification request ${res.verification_request_id} updated to ${res.status}.`)
      await queryClient.invalidateQueries({ queryKey: ['lab', 'requests'] })
    },
  })

  const startTestMutation = useMutation({
    mutationFn: (id: string) => startLabTesting(accessToken!, id),
    onSuccess: async (res) => {
      setBanner(`Verification request ${res.verification_request_id} updated to ${res.status}.`)
      await queryClient.invalidateQueries({ queryKey: ['lab', 'requests'] })
    },
  })

  const submitResultsMutation = useMutation({
    mutationFn: () =>
      submitLabResults(accessToken!, activeRequestId.trim(), {
        results: [
          {
            attribute_name: resultAttr.trim(),
            result_value: Number(resultValue),
            unit: resultUnit,
            method: resultMethod.trim(),
            test_date: testDate,
          },
        ],
      }),
    onSuccess: async (res) => {
      setBanner(
        `Submitted ${res.results.length} lab-verified result(s) for request ${res.verification_request_id} (${res.status}).`,
      )
      await queryClient.invalidateQueries({ queryKey: ['lab', 'requests'] })
    },
  })

  function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    profileMutation.mutate()
  }

  function handleReqSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    createReqMutation.mutate()
  }

  function handleResultSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    submitResultsMutation.mutate()
  }

  return (
    <div className="space-y-6">
      <header className="rounded-xl border border-[#d4ddd6] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-[#145338]" aria-hidden="true" />
            <h1 className="text-2xl font-bold tracking-tight text-[#132a22]">
              Laboratory accreditation &amp; verification results
            </h1>
          </div>
          <TrustBadge variant="LAB_VERIFIED" />
        </div>
        <p className="mt-1.5 text-sm text-[#4a6258]">
          Lab measurements are append-only, method-attributed records that never silently promote
          prior AI drafts or supplier declarations.
        </p>
      </header>

      {banner && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-950"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{banner}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-[#d4ddd6] bg-white p-6 space-y-4 lg:col-span-6">
          <h2 className="text-base font-semibold text-[#132a22]">
            Register testing laboratory scope
          </h2>
          {profileMutation.isError && <ErrorAlert error={profileMutation.error} />}
          <form onSubmit={handleProfileSubmit} className="space-y-3">
            <div>
              <label htmlFor="lab-accred" className="block text-xs font-medium text-[#132a22]">
                Accreditation reference (e.g. SLAB-ISO-17025)
              </label>
              <input
                id="lab-accred"
                type="text"
                value={accreditationRef}
                onChange={(e) => setAccreditationRef(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="lab-attr" className="block text-xs font-medium text-[#132a22]">
                Tested attribute name
              </label>
              <input
                id="lab-attr"
                type="text"
                required
                value={scopeAttr}
                onChange={(e) => setScopeAttr(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="lab-methods" className="block text-xs font-medium text-[#132a22]">
                Approved methods (comma-separated)
              </label>
              <input
                id="lab-methods"
                type="text"
                required
                value={scopeMethods}
                onChange={(e) => setScopeMethods(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="lab-cats" className="block text-xs font-medium text-[#132a22]">
                Supported category codes (comma-separated)
              </label>
              <input
                id="lab-cats"
                type="text"
                required
                value={scopeCategories}
                onChange={(e) => setScopeCategories(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={profileMutation.isPending}
              className="rounded-md bg-[#185a3f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#114430] disabled:opacity-55"
            >
              {profileMutation.isPending ? 'Registering scope...' : 'Submit lab profile'}
            </button>
          </form>
        </section>

        <section className="rounded-xl border border-[#d4ddd6] bg-white p-6 space-y-4 lg:col-span-6">
          <h2 className="text-base font-semibold text-[#132a22]">Request material verification</h2>
          {createReqMutation.isError && <ErrorAlert error={createReqMutation.error} />}
          <form onSubmit={handleReqSubmit} className="space-y-3">
            <div>
              <label htmlFor="vr-passport" className="block text-xs font-medium text-[#132a22]">
                Material passport UUID
              </label>
              <input
                id="vr-passport"
                type="text"
                required
                value={reqPassportId}
                onChange={(e) => setReqPassportId(e.target.value)}
                placeholder="UUID of published/owned passport"
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label htmlFor="vr-lab" className="block text-xs font-medium text-[#132a22]">
                Approved Lab UUID (optional; leave blank for admin assignment)
              </label>
              <input
                id="vr-lab"
                type="text"
                value={reqLabId}
                onChange={(e) => setReqLabId(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label htmlFor="vr-tests" className="block text-xs font-medium text-[#132a22]">
                Requested test attributes (comma-separated)
              </label>
              <input
                id="vr-tests"
                type="text"
                required
                value={reqTests}
                onChange={(e) => setReqTests(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={createReqMutation.isPending}
              className="rounded-md bg-[#185a3f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#114430] disabled:opacity-55"
            >
              {createReqMutation.isPending ? 'Creating request...' : 'Create verification request'}
            </button>
          </form>
        </section>
      </div>

      {hasLabRole && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-[#132a22]">Assigned laboratory requests</h2>
          {(sampleAckMutation.isError || startTestMutation.isError) && (
            <ErrorAlert error={sampleAckMutation.error ?? startTestMutation.error} />
          )}
          {labRequestsQuery.isLoading && <LoadingState label="Loading assigned lab queue..." />}
          {labRequestsQuery.isError && (
            <ErrorAlert
              error={labRequestsQuery.error}
              onRetry={() => void labRequestsQuery.refetch()}
            />
          )}
          {labRequestsQuery.data && labRequestsQuery.data.items.length === 0 && (
            <EmptyState
              title="No verification requests assigned"
              description="Once a request is assigned to your approved laboratory profile, acknowledge sample receipt and submit verified measurements here."
            />
          )}
          {labRequestsQuery.data && labRequestsQuery.data.items.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2">
              {labRequestsQuery.data.items.map((req) => (
                <article
                  key={req.verification_request_id}
                  className="rounded-xl border border-[#d4ddd6] bg-white p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs text-[#4a6258]">
                        {req.verification_request_id}
                      </span>
                      <p className="text-sm font-semibold text-[#132a22]">
                        Tests: {req.requested_tests.join(', ')}
                      </p>
                    </div>
                    <TrustBadge
                      variant={req.status === 'RESULTS_SUBMITTED' ? 'LAB_VERIFIED' : 'ACTIVE'}
                      customLabel={req.status}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2 border-t border-[#ebf0ec] pt-3">
                    {req.status === 'ASSIGNED' && (
                      <button
                        type="button"
                        onClick={() => sampleAckMutation.mutate(req.verification_request_id)}
                        className="rounded-md border border-[#c3d0c6] px-3 py-1.5 text-xs font-semibold hover:bg-[#f3f5f1]"
                      >
                        Acknowledge sample receipt
                      </button>
                    )}
                    {req.status === 'SAMPLE_RECEIVED' && (
                      <button
                        type="button"
                        onClick={() => startTestMutation.mutate(req.verification_request_id)}
                        className="rounded-md border border-[#c3d0c6] px-3 py-1.5 text-xs font-semibold hover:bg-[#f3f5f1]"
                      >
                        Start testing
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveRequestId(req.verification_request_id)}
                      className="rounded-md bg-[#185a3f] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#114430]"
                    >
                      Load into result form
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          <form
            onSubmit={handleResultSubmit}
            className="rounded-xl border border-[#d4ddd6] bg-white p-6 space-y-4"
          >
            <h3 className="text-base font-semibold text-[#132a22]">
              Submit laboratory measurement result
            </h3>
            {submitResultsMutation.isError && <ErrorAlert error={submitResultsMutation.error} />}
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="res-req-id" className="block text-xs font-medium text-[#132a22]">
                  Verification request UUID
                </label>
                <input
                  id="res-req-id"
                  type="text"
                  required
                  value={activeRequestId}
                  onChange={(e) => setActiveRequestId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label htmlFor="res-attr" className="block text-xs font-medium text-[#132a22]">
                  Attribute name
                </label>
                <input
                  id="res-attr"
                  type="text"
                  required
                  value={resultAttr}
                  onChange={(e) => setResultAttr(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="res-val" className="block text-xs font-medium text-[#132a22]">
                  Measured numeric value
                </label>
                <input
                  id="res-val"
                  type="number"
                  required
                  step="any"
                  value={resultValue}
                  onChange={(e) => setResultValue(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="res-unit" className="block text-xs font-medium text-[#132a22]">
                  Unit
                </label>
                <select
                  id="res-unit"
                  value={resultUnit}
                  onChange={(e) => setResultUnit(e.target.value as AttributeUnit)}
                  className="mt-1 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
                >
                  {ATTR_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="res-method" className="block text-xs font-medium text-[#132a22]">
                  Test method
                </label>
                <input
                  id="res-method"
                  type="text"
                  required
                  value={resultMethod}
                  onChange={(e) => setResultMethod(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="res-date" className="block text-xs font-medium text-[#132a22]">
                  Test date
                </label>
                <input
                  id="res-date"
                  type="date"
                  required
                  value={testDate}
                  onChange={(e) => setTestDate(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitResultsMutation.isPending}
              className="rounded-md bg-[#145338] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0f3f2a] disabled:opacity-55"
            >
              {submitResultsMutation.isPending ? 'Recording result...' : 'Submit lab result'}
            </button>
          </form>
        </section>
      )}
    </div>
  )
}
