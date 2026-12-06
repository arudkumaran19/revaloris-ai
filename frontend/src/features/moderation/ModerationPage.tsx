import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, ShieldAlert } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
import type { BusinessVerificationStatus, LabVerificationStatus } from '../../lib/types'
import { useAuth } from '../auth/authContextStore'
import {
  assignLabToVerificationRequest,
  fetchAdminAuditLogs,
  fetchAdminReports,
  updateAdminReportStatus,
  verifyBusinessAdmin,
  verifyLabAdmin,
} from './moderationApi'

export function ModerationPage() {
  const { accessToken, profile } = useAuth()
  const queryClient = useQueryClient()
  const isAdmin = profile?.platform_role === 'ADMIN'

  const [bizId, setBizId] = useState('')
  const [bizDecision, setBizDecision] =
    useState<Exclude<BusinessVerificationStatus, 'PENDING_VERIFICATION'>>('ACTIVE')
  const [bizReason, setBizReason] = useState('')

  const [labId, setLabId] = useState('')
  const [labDecision, setLabDecision] =
    useState<Exclude<LabVerificationStatus, 'PENDING_VERIFICATION'>>('APPROVED')
  const [labReason, setLabReason] = useState('')

  const [assignReqId, setAssignReqId] = useState('')
  const [assignLabId, setAssignLabId] = useState('')
  const [banner, setBanner] = useState<string | null>(null)

  const reportsQuery = useQuery({
    queryKey: ['admin', 'reports', accessToken],
    queryFn: () => fetchAdminReports(accessToken!),
    enabled: Boolean(accessToken && isAdmin),
    retry: false,
  })

  const auditLogsQuery = useQuery({
    queryKey: ['admin', 'audit-logs', accessToken],
    queryFn: () => fetchAdminAuditLogs(accessToken!),
    enabled: Boolean(accessToken && isAdmin),
    retry: false,
  })

  const verifyBizMutation = useMutation({
    mutationFn: () =>
      verifyBusinessAdmin(accessToken!, bizId.trim(), bizDecision, bizReason.trim()),
    onSuccess: async (res) => {
      setBanner(`Business ${res.business_id} updated to ${res.verification_status}.`)
      setBizId('')
      setBizReason('')
      await queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
  })

  const verifyLabMutation = useMutation({
    mutationFn: () => verifyLabAdmin(accessToken!, labId.trim(), labDecision, labReason.trim()),
    onSuccess: async (res) => {
      setBanner(`Lab profile ${res.lab_id} updated to ${res.verification_status}.`)
      setLabId('')
      setLabReason('')
      await queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
  })

  const assignLabMutation = useMutation({
    mutationFn: () =>
      assignLabToVerificationRequest(accessToken!, assignReqId.trim(), assignLabId.trim()),
    onSuccess: async (res) => {
      setBanner(
        `Assigned lab ${res.lab_id ?? '-'} to verification request ${res.verification_request_id}.`,
      )
      setAssignReqId('')
      await queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
  })

  const resolveReportMutation = useMutation({
    mutationFn: ({
      reportId,
      status,
    }: {
      reportId: string
      status: 'UNDER_REVIEW' | 'RESOLVED_ACTION_TAKEN' | 'DISMISSED'
    }) => updateAdminReportStatus(accessToken!, reportId, status, `Admin action: ${status}`),
    onSuccess: async (res) => {
      setBanner(`Report ${res.report_id} transitioned to ${res.status}.`)
      await queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] })
      await queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
  })

  if (!isAdmin) {
    return (
      <div className="rounded-xl border border-rose-300 bg-rose-50 p-6 text-sm text-rose-950">
        <div className="flex items-center gap-2 font-semibold">
          <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          <span>Platform administrator role required</span>
        </div>
        <p className="mt-1">
          Moderation routes and audit logs are strictly enforced server-side for ADMIN accounts.
        </p>
      </div>
    )
  }

  function handleBizSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    verifyBizMutation.mutate()
  }

  function handleLabSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    verifyLabMutation.mutate()
  }

  function handleAssignSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    assignLabMutation.mutate()
  }

  return (
    <div className="space-y-6">
      <header className="rounded-xl border border-[#d4ddd6] bg-white p-6">
        <h1 className="text-2xl font-bold tracking-tight text-[#132a22]">
          Platform moderation &amp; audit trail
        </h1>
        <p className="mt-1.5 text-sm text-[#4a6258]">
          Verify pending organisations and laboratories with mandatory audit reasons, assign
          accredited labs, review reports, and inspect immutable platform audit logs.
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

      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleBizSubmit}
          className="rounded-xl border border-[#d4ddd6] bg-white p-5 space-y-3"
        >
          <h2 className="text-base font-semibold text-[#132a22]">Verify business</h2>
          {verifyBizMutation.isError && <ErrorAlert error={verifyBizMutation.error} />}
          <input
            type="text"
            required
            aria-label="Business UUID"
            value={bizId}
            onChange={(e) => setBizId(e.target.value)}
            placeholder="Business UUID"
            className="w-full rounded-md border border-[#c3d0c6] px-3 py-2 font-mono text-xs"
          />
          <select
            aria-label="Business decision"
            value={bizDecision}
            onChange={(e) =>
              setBizDecision(
                e.target.value as Exclude<BusinessVerificationStatus, 'PENDING_VERIFICATION'>,
              )
            }
            className="w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
          >
            <option value="ACTIVE">ACTIVE</option>
            <option value="INFO_REQUESTED">INFO_REQUESTED</option>
            <option value="REJECTED">REJECTED</option>
            <option value="SUSPENDED">SUSPENDED</option>
          </select>
          <input
            type="text"
            required
            aria-label="Verification reason"
            value={bizReason}
            onChange={(e) => setBizReason(e.target.value)}
            placeholder="Mandatory audit reason"
            className="w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={verifyBizMutation.isPending}
            className="w-full rounded-md bg-[#185a3f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#114430]"
          >
            Apply business decision
          </button>
        </form>

        <form
          onSubmit={handleLabSubmit}
          className="rounded-xl border border-[#d4ddd6] bg-white p-5 space-y-3"
        >
          <h2 className="text-base font-semibold text-[#132a22]">Verify lab profile</h2>
          {verifyLabMutation.isError && <ErrorAlert error={verifyLabMutation.error} />}
          <input
            type="text"
            required
            aria-label="Lab Profile UUID"
            value={labId}
            onChange={(e) => setLabId(e.target.value)}
            placeholder="Lab Profile UUID"
            className="w-full rounded-md border border-[#c3d0c6] px-3 py-2 font-mono text-xs"
          />
          <select
            aria-label="Lab decision"
            value={labDecision}
            onChange={(e) =>
              setLabDecision(
                e.target.value as Exclude<LabVerificationStatus, 'PENDING_VERIFICATION'>,
              )
            }
            className="w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
          >
            <option value="APPROVED">APPROVED</option>
            <option value="REJECTED">REJECTED</option>
            <option value="SUSPENDED">SUSPENDED</option>
          </select>
          <input
            type="text"
            required
            aria-label="Lab verification reason"
            value={labReason}
            onChange={(e) => setLabReason(e.target.value)}
            placeholder="Mandatory accreditation review note"
            className="w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={verifyLabMutation.isPending}
            className="w-full rounded-md bg-[#185a3f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#114430]"
          >
            Apply lab decision
          </button>
        </form>

        <form
          onSubmit={handleAssignSubmit}
          className="rounded-xl border border-[#d4ddd6] bg-white p-5 space-y-3"
        >
          <h2 className="text-base font-semibold text-[#132a22]">Assign verification request</h2>
          {assignLabMutation.isError && <ErrorAlert error={assignLabMutation.error} />}
          <input
            type="text"
            required
            aria-label="Verification Request UUID"
            value={assignReqId}
            onChange={(e) => setAssignReqId(e.target.value)}
            placeholder="Verification Request UUID"
            className="w-full rounded-md border border-[#c3d0c6] px-3 py-2 font-mono text-xs"
          />
          <input
            type="text"
            required
            aria-label="Approved Lab UUID"
            value={assignLabId}
            onChange={(e) => setAssignLabId(e.target.value)}
            placeholder="Approved Lab UUID"
            className="w-full rounded-md border border-[#c3d0c6] px-3 py-2 font-mono text-xs"
          />
          <button
            type="submit"
            disabled={assignLabMutation.isPending}
            className="w-full rounded-md bg-[#185a3f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#114430]"
          >
            Assign laboratory
          </button>
        </form>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#132a22]">Moderation reports</h2>
        {resolveReportMutation.isError && <ErrorAlert error={resolveReportMutation.error} />}
        {reportsQuery.isLoading && <LoadingState label="Loading moderation reports..." />}
        {reportsQuery.isError && <ErrorAlert error={reportsQuery.error} />}
        {reportsQuery.data && reportsQuery.data.items.length === 0 && (
          <EmptyState
            title="No moderation reports submitted"
            description="User-reported listings, businesses, or requirements appear here for review."
          />
        )}
        {reportsQuery.data && reportsQuery.data.items.length > 0 && (
          <div className="space-y-3">
            {reportsQuery.data.items.map((rep) => (
              <article
                key={rep.report_id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d4ddd6] bg-white p-4"
              >
                <div>
                  <p className="text-sm font-semibold text-[#132a22]">
                    {rep.resource_type} · {rep.reason}
                  </p>
                  <p className="font-mono text-xs text-[#4a6258]">{rep.resource_id}</p>
                </div>
                <div className="flex items-center gap-2">
                  <TrustBadge variant="ACTIVE" customLabel={rep.status} />
                  {rep.status === 'OPEN' && (
                    <button
                      type="button"
                      onClick={() =>
                        resolveReportMutation.mutate({
                          reportId: rep.report_id,
                          status: 'UNDER_REVIEW',
                        })
                      }
                      className="rounded-md border border-[#c3d0c6] px-2.5 py-1 text-xs font-semibold"
                    >
                      Start review
                    </button>
                  )}
                  {rep.status === 'UNDER_REVIEW' && (
                    <button
                      type="button"
                      onClick={() =>
                        resolveReportMutation.mutate({
                          reportId: rep.report_id,
                          status: 'DISMISSED',
                        })
                      }
                      className="rounded-md border border-[#c3d0c6] px-2.5 py-1 text-xs font-semibold"
                    >
                      Dismiss
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#132a22]">Recent audit log events</h2>
        {auditLogsQuery.isLoading && <LoadingState label="Loading platform audit logs..." />}
        {auditLogsQuery.isError && <ErrorAlert error={auditLogsQuery.error} />}
        {auditLogsQuery.data && auditLogsQuery.data.items.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-[#d4ddd6] bg-white">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-[#d4ddd6] bg-[#f7f9f6] font-semibold text-[#4a6258]">
                <tr>
                  <th className="px-3 py-2.5">Timestamp</th>
                  <th className="px-3 py-2.5">Action</th>
                  <th className="px-3 py-2.5">Resource</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebf0ec]">
                {auditLogsQuery.data.items.map((log) => (
                  <tr key={log.audit_log_id}>
                    <td className="px-3 py-2 tabular-nums text-[#4a6258]">{log.timestamp}</td>
                    <td className="px-3 py-2 font-medium text-[#132a22]">{log.action}</td>
                    <td className="px-3 py-2 font-mono text-[#4a6258]">
                      {log.resource_type} {log.resource_id ?? ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
