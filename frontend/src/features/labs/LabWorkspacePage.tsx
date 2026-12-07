import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, FlaskConical } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
import { Button } from '../../components/ui/Button'
import { MaterialImage } from '../../components/ui/MaterialImage'
import { PageHeader } from '../../components/ui/PageHeader'
import { useToast } from '../../components/ui/toastStore'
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

type LabTab = 'queue' | 'requests_scope'

const ATTR_UNITS: AttributeUnit[] = [
  'PERCENT',
  'MJ_PER_KG',
  'MM',
  'PH',
  'PPM',
  'KG',
  'TONNE',
  'DAYS',
  'TEXT',
]

export function LabWorkspacePage() {
  const { accessToken, profile } = useAuth()
  const { pushToast } = useToast()
  const queryClient = useQueryClient()
  const hasLabRole = profile?.memberships.some((m) => m.role === 'LABORATORY') ?? false

  const [activeTab, setActiveTab] = useState<LabTab>(hasLabRole ? 'queue' : 'requests_scope')
  const [accreditationRef, setAccreditationRef] = useState('')
  const [scopeAttr, setScopeAttr] = useState('moisture_content')
  const [scopeMethods, setScopeMethods] = useState('ISO 18134-1, Oven Drying')
  const [scopeCategories, setScopeCategories] = useState(
    'AGRICULTURAL_BYPRODUCT, WOOD_PROCESSING_RESIDUE',
  )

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
      const msg = `Submitted lab profile ${res.lab_id} (${res.verification_status}).`
      setBanner(msg)
      pushToast({ tone: 'success', title: 'Lab scope submitted', description: msg })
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
      const msg = `Created verification request ${res.verification_request_id} (${res.status}).`
      setBanner(msg)
      pushToast({ tone: 'success', title: 'Verification requested', description: msg })
      setReqPassportId('')
    },
  })

  const sampleAckMutation = useMutation({
    mutationFn: (id: string) => acknowledgeLabSampleReceived(accessToken!, id),
    onSuccess: async (res) => {
      const msg = `Verification request ${res.verification_request_id} updated to ${res.status}.`
      setBanner(msg)
      pushToast({ tone: 'success', title: 'Sample acknowledged', description: msg })
      await queryClient.invalidateQueries({ queryKey: ['lab', 'requests'] })
    },
  })

  const startTestMutation = useMutation({
    mutationFn: (id: string) => startLabTesting(accessToken!, id),
    onSuccess: async (res) => {
      const msg = `Verification request ${res.verification_request_id} updated to ${res.status}.`
      setBanner(msg)
      pushToast({ tone: 'success', title: 'Testing initiated', description: msg })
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
      const msg = `Submitted ${res.results.length} lab-verified result(s) for request ${res.verification_request_id} (${res.status}).`
      setBanner(msg)
      pushToast({ tone: 'success', title: 'Lab measurements recorded', description: msg })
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
      <PageHeader
        breadcrumbs={[{ label: 'Overview', to: '/' }, { label: 'Laboratory Workspace' }]}
        title="Laboratory accreditation &amp; verification results"
        description="Lab measurements are append-only, method-attributed records that never silently promote prior AI drafts or supplier declarations."
        badge={<TrustBadge variant="LAB_VERIFIED" />}
      />

      {/* Analytical QC Reference Header */}
      <figure className="rv-card overflow-hidden grid md:grid-cols-12">
        <div className="md:col-span-4">
          <MaterialImage
            title="Accredited Laboratory Testing"
            overrideSrc="/images/lab-testing.jpg"
            overrideAlt="HPLC analytical instrumentation inside a quality-testing laboratory"
            aspectClass="h-full min-h-[160px] aspect-[16/10] md:aspect-auto"
          />
        </div>
        <figcaption className="p-5 md:col-span-8 flex flex-col justify-center space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#164e36]">
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
            <span>Chain-of-custody verification protocol</span>
          </div>
          <p className="text-sm leading-relaxed text-[#43534c]">
            Each verification request tracks custody from{' '}
            <span className="font-mono text-xs font-medium text-[#14221d]">ASSIGNED</span> →{' '}
            <span className="font-mono text-xs font-medium text-[#14221d]">SAMPLE_RECEIVED</span> →{' '}
            <span className="font-mono text-xs font-medium text-[#14221d]">TESTING_IN_PROGRESS</span>{' '}
            → <span className="font-mono text-xs font-medium text-[#164e36]">RESULTS_SUBMITTED</span>
            , keeping prior declarations visible alongside verified test methods.
          </p>
          <p className="text-[11px] text-[#5f7068]">Photo: Martin Schaier · CC BY 4.0</p>
        </figcaption>
      </figure>

      {hasLabRole && (
        <div
          role="tablist"
          aria-label="Laboratory workspace sections"
          className="inline-flex flex-wrap gap-1 rounded-lg border border-[#e3e7e3] bg-white p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'queue'}
            onClick={() => setActiveTab('queue')}
            className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'queue'
                ? 'bg-[#164e36] text-white'
                : 'text-[#43534c] hover:bg-[#f1f4f1] hover:text-[#14221d]'
            }`}
          >
            Assigned queue &amp; submit results
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'requests_scope'}
            onClick={() => setActiveTab('requests_scope')}
            className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'requests_scope'
                ? 'bg-[#164e36] text-white'
                : 'text-[#43534c] hover:bg-[#f1f4f1] hover:text-[#14221d]'
            }`}
          >
            Lab scope &amp; request verification
          </button>
        </div>
      )}

      {banner && (
        <div
          role="status"
          className="rv-panel-reveal flex items-center gap-2 rounded-xl border border-[#b8dac6] bg-[#ecf6f0] p-4 text-xs font-medium text-[#145338]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#164e36]" aria-hidden="true" />
          <span>{banner}</span>
        </div>
      )}

      {(!hasLabRole || activeTab === 'requests_scope') && (
        <div className="rv-panel-reveal grid gap-6 lg:grid-cols-12">
          <section className="rv-card p-6 space-y-4 lg:col-span-6">
            <h2 className="text-base font-semibold text-[#14221d]">
              Register testing laboratory scope
            </h2>
            {profileMutation.isError && <ErrorAlert error={profileMutation.error} />}
            <form onSubmit={handleProfileSubmit} className="space-y-3">
              <div>
                <label htmlFor="lab-accred" className="block text-xs font-medium text-[#14221d]">
                  Accreditation reference (e.g. SLAB-ISO-17025)
                </label>
                <input
                  id="lab-accred"
                  type="text"
                  value={accreditationRef}
                  onChange={(e) => setAccreditationRef(e.target.value)}
                  className="rv-input mt-1"
                />
              </div>
              <div>
                <label htmlFor="lab-attr" className="block text-xs font-medium text-[#14221d]">
                  Tested attribute name
                </label>
                <input
                  id="lab-attr"
                  type="text"
                  required
                  value={scopeAttr}
                  onChange={(e) => setScopeAttr(e.target.value)}
                  className="rv-input mt-1"
                />
              </div>
              <div>
                <label htmlFor="lab-methods" className="block text-xs font-medium text-[#14221d]">
                  Approved methods (comma-separated)
                </label>
                <input
                  id="lab-methods"
                  type="text"
                  required
                  value={scopeMethods}
                  onChange={(e) => setScopeMethods(e.target.value)}
                  className="rv-input mt-1"
                />
              </div>
              <div>
                <label htmlFor="lab-cats" className="block text-xs font-medium text-[#14221d]">
                  Supported category codes (comma-separated)
                </label>
                <input
                  id="lab-cats"
                  type="text"
                  required
                  value={scopeCategories}
                  onChange={(e) => setScopeCategories(e.target.value)}
                  className="rv-input mt-1 font-mono sm:text-xs"
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={profileMutation.isPending}
                loadingText="Registering scope…"
              >
                Submit lab profile
              </Button>
            </form>
          </section>

          <section className="rv-card p-6 space-y-4 lg:col-span-6">
            <h2 className="text-base font-semibold text-[#14221d]">Request material verification</h2>
            {createReqMutation.isError && <ErrorAlert error={createReqMutation.error} />}
            <form onSubmit={handleReqSubmit} className="space-y-3">
              <div>
                <label htmlFor="vr-passport" className="block text-xs font-medium text-[#14221d]">
                  Material passport ID
                </label>
                <input
                  id="vr-passport"
                  type="text"
                  required
                  value={reqPassportId}
                  onChange={(e) => setReqPassportId(e.target.value)}
                  placeholder="ID of published/owned passport…"
                  className="rv-input mt-1 font-mono sm:text-xs"
                />
              </div>
              <div>
                <label htmlFor="vr-lab" className="block text-xs font-medium text-[#14221d]">
                  Approved Lab ID (optional; leave blank for admin assignment)
                </label>
                <input
                  id="vr-lab"
                  type="text"
                  value={reqLabId}
                  onChange={(e) => setReqLabId(e.target.value)}
                  className="rv-input mt-1 font-mono sm:text-xs"
                />
              </div>
              <div>
                <label htmlFor="vr-tests" className="block text-xs font-medium text-[#14221d]">
                  Requested test attributes (comma-separated)
                </label>
                <input
                  id="vr-tests"
                  type="text"
                  required
                  value={reqTests}
                  onChange={(e) => setReqTests(e.target.value)}
                  className="rv-input mt-1"
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={createReqMutation.isPending}
                loadingText="Creating request…"
              >
                Create verification request
              </Button>
            </form>
          </section>
        </div>
      )}

      {hasLabRole && activeTab === 'queue' && (
        <section className="rv-panel-reveal space-y-5">
          <h2 className="text-base font-semibold text-[#14221d]">Assigned laboratory requests</h2>
          {(sampleAckMutation.isError || startTestMutation.isError) && (
            <ErrorAlert error={sampleAckMutation.error ?? startTestMutation.error} />
          )}
          {labRequestsQuery.isLoading && (
            <LoadingState variant="cards" label="Loading assigned lab queue…" />
          )}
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
                <article key={req.verification_request_id} className="rv-card p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-[11px] text-[#5f7068] break-all">
                        {req.verification_request_id}
                      </span>
                      <p className="mt-0.5 text-sm font-semibold text-[#14221d]">
                        Tests: {req.requested_tests.join(', ')}
                      </p>
                    </div>
                    <TrustBadge
                      variant={req.status === 'RESULTS_SUBMITTED' ? 'LAB_VERIFIED' : 'ACTIVE'}
                      customLabel={req.status}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2 border-t border-[#eef1ee] pt-3">
                    {req.status === 'ASSIGNED' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => sampleAckMutation.mutate(req.verification_request_id)}
                      >
                        Acknowledge sample receipt
                      </Button>
                    )}
                    {req.status === 'SAMPLE_RECEIVED' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => startTestMutation.mutate(req.verification_request_id)}
                      >
                        Start testing
                      </Button>
                    )}
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setActiveRequestId(req.verification_request_id)}
                    >
                      Load into result form
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}

          <form onSubmit={handleResultSubmit} className="rv-card p-6 space-y-4">
            <h3 className="text-base font-semibold text-[#14221d]">
              Submit laboratory measurement result
            </h3>
            {submitResultsMutation.isError && <ErrorAlert error={submitResultsMutation.error} />}
            <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label htmlFor="res-req-id" className="block text-xs font-medium text-[#14221d]">
                  Verification request ID
                </label>
                <input
                  id="res-req-id"
                  type="text"
                  required
                  value={activeRequestId}
                  onChange={(e) => setActiveRequestId(e.target.value)}
                  className="rv-input mt-1 font-mono sm:text-xs"
                />
              </div>
              <div>
                <label htmlFor="res-attr" className="block text-xs font-medium text-[#14221d]">
                  Attribute name
                </label>
                <input
                  id="res-attr"
                  type="text"
                  required
                  value={resultAttr}
                  onChange={(e) => setResultAttr(e.target.value)}
                  className="rv-input mt-1"
                />
              </div>
              <div>
                <label htmlFor="res-val" className="block text-xs font-medium text-[#14221d]">
                  Measured numeric value
                </label>
                <input
                  id="res-val"
                  type="number"
                  required
                  step="any"
                  value={resultValue}
                  onChange={(e) => setResultValue(e.target.value)}
                  className="rv-input mt-1 tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="res-unit" className="block text-xs font-medium text-[#14221d]">
                  Unit
                </label>
                <select
                  id="res-unit"
                  value={resultUnit}
                  onChange={(e) => setResultUnit(e.target.value as AttributeUnit)}
                  className="rv-input mt-1"
                >
                  {ATTR_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="res-method" className="block text-xs font-medium text-[#14221d]">
                  Test method
                </label>
                <input
                  id="res-method"
                  type="text"
                  required
                  value={resultMethod}
                  onChange={(e) => setResultMethod(e.target.value)}
                  className="rv-input mt-1"
                />
              </div>
              <div>
                <label htmlFor="res-date" className="block text-xs font-medium text-[#14221d]">
                  Test date
                </label>
                <input
                  id="res-date"
                  type="date"
                  required
                  value={testDate}
                  onChange={(e) => setTestDate(e.target.value)}
                  className="rv-input mt-1"
                />
              </div>
            </div>
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={submitResultsMutation.isPending}
              loadingText="Recording result…"
            >
              Submit lab result
            </Button>
          </form>
        </section>
      )}
    </div>
  )
}
