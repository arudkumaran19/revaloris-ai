import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { StepProgress } from '../../components/EnterprisePrimitives'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { StatusBanner } from '../../components/ui/StatusBanner'
import { TabBar } from '../../components/ui/TabBar'
import { useToast } from '../../components/ui/toastStore'
import { formatCodeLabel } from '../../lib/formatters'
import type { AttributeUnit, VerificationRequestStatus } from '../../lib/types'
import { useAuth } from '../auth/authContextStore'
import { uploadMaterialEvidence } from '../materials/materialsApi'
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

function buildCustodySteps(status: VerificationRequestStatus | undefined) {
  const rankMap: Record<VerificationRequestStatus, number> = {
    REQUESTED: 0,
    ASSIGNED: 1,
    SAMPLE_RECEIVED: 2,
    IN_TESTING: 3,
    RESULTS_SUBMITTED: 4,
    CANCELLED: 0,
  }
  const rank = status ? (rankMap[status] ?? 0) : 0
  const labels = ['Assigned', 'Sample received', 'Testing in progress', 'Results submitted']
  return labels.map((label, idx) => {
    const stepNum = idx + 1
    let state: 'done' | 'active' | 'pending' = 'pending'
    if (rank > stepNum || (rank === 4 && stepNum === 4)) {
      state = 'done'
    } else if (rank === stepNum) {
      state = 'active'
    }
    return { label, state }
  })
}

export function LabWorkspacePage() {
  const { accessToken, profile } = useAuth()
  const { pushToast } = useToast()
  const queryClient = useQueryClient()
  const hasLabRole =
    profile?.memberships.some((m) => m.role === 'LABORATORY' && m.status === 'ACTIVE') ?? false

  const [activeTab, setActiveTab] = useState<LabTab>(hasLabRole ? 'queue' : 'requests_scope')
  const [accreditationRef, setAccreditationRef] = useState('')
  const [scopeAttr, setScopeAttr] = useState('moisture_content')
  const [scopeMethods, setScopeMethods] = useState('ISO 18134-1, Oven Drying')
  const [scopeCategories, setScopeCategories] = useState(
    'AGRICULTURAL_BYPRODUCT, WOOD_PROCESSING_RESIDUE',
  )

  const [reqPassportId, setReqPassportId] = useState('')
  const [reqLabId, setReqLabId] = useState('')
  const [reqEnquiryId, setReqEnquiryId] = useState('')
  const [reqTests, setReqTests] = useState('moisture_content')

  const [activeRequestId, setActiveRequestId] = useState('')
  const [resultAttr, setResultAttr] = useState('moisture_content')
  const [resultValue, setResultValue] = useState('11.4')
  const [resultText, setResultText] = useState('')
  const [resultUnit, setResultUnit] = useState<AttributeUnit>('PERCENT')
  const [resultMethod, setResultMethod] = useState('ISO 18134-1')
  const [testDate, setTestDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [certFile, setCertFile] = useState<File | null>(null)
  const [certIssuer, setCertIssuer] = useState('')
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
        enquiry_id: reqEnquiryId.trim() || null,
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
      setReqEnquiryId('')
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
            result_value: resultUnit === 'TEXT' ? null : Number(resultValue),
            result_text: resultUnit === 'TEXT' ? resultText.trim() : null,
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

  const uploadCertMutation = useMutation({
    mutationFn: (passportId: string) =>
      uploadMaterialEvidence(accessToken!, passportId, {
        file: certFile!,
        evidence_type: 'LAB_CERTIFICATE',
        issuer: certIssuer.trim() || null,
      }),
    onSuccess: (res) => {
      const msg = `Attached lab certificate (${Math.max(1, Math.round(res.file_size_bytes / 1024))} KB) to passport.`
      setBanner(msg)
      pushToast({ tone: 'success', title: 'Lab certificate uploaded', description: msg })
      setCertFile(null)
      setCertIssuer('')
    },
  })

  const focusedRequest =
    labRequestsQuery.data?.items?.find((r) => r.verification_request_id === activeRequestId) ??
    labRequestsQuery.data?.items?.[0]
  const custodySteps = buildCustodySteps(focusedRequest?.status)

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
        description="Method-attributed measurements append alongside supplier notes without altering prior declarations."
        badge={<TrustBadge variant="LAB_VERIFIED" />}
      />

      {/* Compact chain-of-custody workflow rail */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StepProgress steps={custodySteps} />

        {hasLabRole && (
          <TabBar
            ariaLabel="Laboratory workspace sections"
            activeTab={activeTab}
            onChange={setActiveTab}
            tabs={[
              {
                id: 'queue',
                label: 'Assigned queue & submit results',
                count: labRequestsQuery.data?.items.length,
              },
              { id: 'requests_scope', label: 'Lab scope & request verification' },
            ]}
          />
        )}
      </div>

      {banner && (
        <div className="rv-panel-reveal">
          <StatusBanner tone="success">{banner}</StatusBanner>
        </div>
      )}

      {hasLabRole && activeTab === 'queue' && focusedRequest && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[#e2dcd1] bg-[#f4f0e8] px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-semibold text-[#151916]">Chain of custody</span>
            <span className="font-mono text-[#454b46]">
              Passport {focusedRequest.passport_id}
            </span>
            <span className="text-[#696f68] tabular-nums">
              {focusedRequest.requested_tests.length} requested test
              {focusedRequest.requested_tests.length === 1 ? '' : 's'}
            </span>
          </div>
          <TrustBadge
            variant={focusedRequest.status === 'RESULTS_SUBMITTED' ? 'LAB_VERIFIED' : 'ACTIVE'}
            customLabel={formatCodeLabel(focusedRequest.status)}
          />
        </div>
      )}

      {(!hasLabRole || activeTab === 'requests_scope') && (
        <div className="rv-panel-reveal grid gap-6 lg:grid-cols-12">
          <section className="rv-card min-w-0 p-6 space-y-4 lg:col-span-6">
            <div className="border-b border-[#ede8df] pb-3">
              <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[#151916]">
                Register testing laboratory scope
              </h2>
            </div>
            {profileMutation.isError && <ErrorAlert error={profileMutation.error} />}
            <form onSubmit={handleProfileSubmit} className="space-y-3">
              <div>
                <label htmlFor="lab-accred" className="block text-xs font-medium text-[#151916]">
                  Accreditation reference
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
                <label htmlFor="lab-attr" className="block text-xs font-medium text-[#151916]">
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
                <label htmlFor="lab-methods" className="block text-xs font-medium text-[#151916]">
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
                <label htmlFor="lab-cats" className="block text-xs font-medium text-[#151916]">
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

          <section className="rv-card min-w-0 p-6 space-y-4 lg:col-span-6">
            <div className="border-b border-[#ede8df] pb-3">
              <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[#151916]">
                Request material verification
              </h2>
            </div>
            {createReqMutation.isError && <ErrorAlert error={createReqMutation.error} />}
            <form onSubmit={handleReqSubmit} className="space-y-3">
              <div>
                <label htmlFor="vr-passport" className="block text-xs font-medium text-[#151916]">
                  Material passport ID
                </label>
                <input
                  id="vr-passport"
                  type="text"
                  required
                  value={reqPassportId}
                  onChange={(e) => setReqPassportId(e.target.value)}
                  placeholder="ID of published or owned passport…"
                  className="rv-input mt-1 font-mono sm:text-xs"
                />
              </div>
              <div>
                <label htmlFor="vr-lab" className="block text-xs font-medium text-[#151916]">
                  Approved lab ID (optional)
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
                <label htmlFor="vr-enquiry" className="block text-xs font-medium text-[#151916]">
                  Linked enquiry ID (optional, for buyer requests)
                </label>
                <input
                  id="vr-enquiry"
                  type="text"
                  value={reqEnquiryId}
                  onChange={(e) => setReqEnquiryId(e.target.value)}
                  placeholder="Enquiry UUID…"
                  className="rv-input mt-1 font-mono sm:text-xs"
                />
              </div>
              <div>
                <label htmlFor="vr-tests" className="block text-xs font-medium text-[#151916]">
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
          <div className="border-b border-[#e2dcd1] pb-3">
            <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#151916]">
              Assigned laboratory requests
            </h2>
          </div>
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
            <div
              className={`grid gap-4 ${
                labRequestsQuery.data.items.length > 1 ? 'md:grid-cols-2' : 'max-w-2xl'
              }`}
            >
              {labRequestsQuery.data.items.map((req) => {
                const isFocused = focusedRequest?.verification_request_id === req.verification_request_id
                return (
                <article
                  key={req.verification_request_id}
                  className={`rv-card p-5 space-y-3 ${isFocused ? 'border-[#144a37]' : ''}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-[11px] text-[#696f68] break-all">
                        {req.verification_request_id}
                      </span>
                      <p className="mt-0.5 text-sm font-semibold text-[#151916]">
                        Tests: {req.requested_tests.map(formatCodeLabel).join(', ')}
                      </p>
                    </div>
                    <TrustBadge
                      variant={req.status === 'RESULTS_SUBMITTED' ? 'LAB_VERIFIED' : 'ACTIVE'}
                      customLabel={formatCodeLabel(req.status)}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2 border-t border-[#ede8df] pt-3">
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
                )
              })}
            </div>
          )}

          <form onSubmit={handleResultSubmit} className="rv-card p-6 space-y-4">
            <div className="border-b border-[#ede8df] pb-3">
              <h3 className="font-display text-base font-semibold tracking-[-0.015em] text-[#151916]">
                Submit laboratory measurement result
              </h3>
            </div>
            {submitResultsMutation.isError && <ErrorAlert error={submitResultsMutation.error} />}
            <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label htmlFor="res-req-id" className="block text-xs font-medium text-[#151916]">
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
                <label htmlFor="res-attr" className="block text-xs font-medium text-[#151916]">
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
              {resultUnit === 'TEXT' ? (
                <div>
                  <label htmlFor="res-text" className="block text-xs font-medium text-[#151916]">
                    Measured text observation
                  </label>
                  <input
                    id="res-text"
                    type="text"
                    required
                    value={resultText}
                    onChange={(e) => setResultText(e.target.value)}
                    placeholder="Pass / No visual contamination"
                    className="rv-input mt-1"
                  />
                </div>
              ) : (
                <div>
                  <label htmlFor="res-val" className="block text-xs font-medium text-[#151916]">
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
              )}
              <div>
                <label htmlFor="res-unit" className="block text-xs font-medium text-[#151916]">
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
                <label htmlFor="res-method" className="block text-xs font-medium text-[#151916]">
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
                <label htmlFor="res-date" className="block text-xs font-medium text-[#151916]">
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

          {focusedRequest && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (certFile) {
                  uploadCertMutation.mutate(focusedRequest.passport_id)
                }
              }}
              className="rv-card p-6 space-y-4"
            >
              <div className="border-b border-[#ede8df] pb-3">
                <h3 className="font-display text-base font-semibold tracking-[-0.015em] text-[#151916]">
                  Attach laboratory certificate (PDF / image)
                </h3>
                <p className="mt-0.5 text-xs text-[#696f68]">
                  Uploads a LAB_CERTIFICATE document for passport{' '}
                  <span className="font-mono text-[#151916]">{focusedRequest.passport_id}</span>.
                </p>
              </div>
              {uploadCertMutation.isError && <ErrorAlert error={uploadCertMutation.error} />}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="lab-cert-issuer" className="block text-xs font-medium text-[#151916]">
                    Issuing laboratory (optional)
                  </label>
                  <input
                    id="lab-cert-issuer"
                    type="text"
                    value={certIssuer}
                    onChange={(e) => setCertIssuer(e.target.value)}
                    placeholder="Industrial Technology Institute"
                    className="rv-input mt-1"
                  />
                </div>
                <div>
                  <label htmlFor="lab-cert-file" className="block text-xs font-medium text-[#151916]">
                    Certificate file (PDF, PNG, or JPEG)
                  </label>
                  <input
                    id="lab-cert-file"
                    type="file"
                    required
                    accept="application/pdf,image/png,image/jpeg"
                    onChange={(e) => setCertFile(e.target.files?.[0] ?? null)}
                    className="mt-1.5 block w-full text-xs"
                  />
                </div>
              </div>
              <Button
                type="submit"
                variant="outline"
                size="sm"
                disabled={!certFile}
                isLoading={uploadCertMutation.isPending}
                loadingText="Uploading certificate…"
              >
                Upload lab certificate
              </Button>
            </form>
          )}
        </section>
      )}
    </div>
  )
}
