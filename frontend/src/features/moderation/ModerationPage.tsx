import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable'
import { PageHeader } from '../../components/ui/PageHeader'
import { useToast } from '../../components/ui/toastStore'
import type {
  AdminReportRecord,
  AuditLogRecord,
  BusinessVerificationStatus,
  LabVerificationStatus,
} from '../../lib/types'
import { useAuth } from '../auth/authContextStore'
import {
  assignLabToVerificationRequest,
  fetchAdminAuditLogs,
  fetchAdminReports,
  updateAdminReportStatus,
  verifyBusinessAdmin,
  verifyLabAdmin,
} from './moderationApi'

interface PendingConfirm {
  title: string
  description: string
  confirmLabel: string
  tone: 'primary' | 'danger'
  execute: () => void
}

export function ModerationPage() {
  const { accessToken, profile } = useAuth()
  const { pushToast } = useToast()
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
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null)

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
      const msg = `Business ${res.business_id} updated to ${res.verification_status}.`
      setBanner(msg)
      pushToast({ tone: 'success', title: 'Business decision recorded', description: msg })
      setBizId('')
      setBizReason('')
      setPendingConfirm(null)
      await queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
    onError: (err) => {
      setPendingConfirm(null)
      pushToast({
        tone: 'error',
        title: 'Business verification failed',
        description: err instanceof Error ? err.message : undefined,
      })
    },
  })

  const verifyLabMutation = useMutation({
    mutationFn: () => verifyLabAdmin(accessToken!, labId.trim(), labDecision, labReason.trim()),
    onSuccess: async (res) => {
      const msg = `Lab profile ${res.lab_id} updated to ${res.verification_status}.`
      setBanner(msg)
      pushToast({ tone: 'success', title: 'Laboratory decision recorded', description: msg })
      setLabId('')
      setLabReason('')
      setPendingConfirm(null)
      await queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
    onError: (err) => {
      setPendingConfirm(null)
      pushToast({
        tone: 'error',
        title: 'Lab verification failed',
        description: err instanceof Error ? err.message : undefined,
      })
    },
  })

  const assignLabMutation = useMutation({
    mutationFn: () =>
      assignLabToVerificationRequest(accessToken!, assignReqId.trim(), assignLabId.trim()),
    onSuccess: async (res) => {
      const msg = `Assigned lab ${res.lab_id ?? '-'} to verification request ${res.verification_request_id}.`
      setBanner(msg)
      pushToast({ tone: 'success', title: 'Verification request assigned', description: msg })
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
      const msg = `Report ${res.report_id} transitioned to ${res.status}.`
      setBanner(msg)
      pushToast({ tone: 'success', title: 'Report updated', description: msg })
      setPendingConfirm(null)
      await queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] })
      await queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
    onError: (err) => {
      setPendingConfirm(null)
      pushToast({
        tone: 'error',
        title: 'Report update failed',
        description: err instanceof Error ? err.message : undefined,
      })
    },
  })

  if (!isAdmin) {
    return (
      <div className="rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-6 text-sm text-[#881337]">
        <div className="flex items-center gap-2 font-semibold">
          <ShieldAlert className="h-5 w-5 text-[#9f1239]" aria-hidden="true" />
          <span>Platform administrator role required</span>
        </div>
        <p className="mt-1.5 text-xs">
          Moderation routes and audit logs are strictly enforced server-side for ADMIN accounts.
        </p>
      </div>
    )
  }

  function handleBizSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (bizDecision === 'REJECTED' || bizDecision === 'SUSPENDED') {
      setPendingConfirm({
        title: `Confirm ${bizDecision} decision?`,
        description: `Business ${bizId.trim()} will be restricted (${bizDecision}). Audit reason: "${bizReason.trim()}"`,
        confirmLabel: `Apply ${bizDecision}`,
        tone: 'danger',
        execute: () => verifyBizMutation.mutate(),
      })
      return
    }
    verifyBizMutation.mutate()
  }

  function handleLabSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (labDecision === 'REJECTED' || labDecision === 'SUSPENDED') {
      setPendingConfirm({
        title: `Confirm ${labDecision} laboratory status?`,
        description: `Lab profile ${labId.trim()} will be blocked from verification submissions.`,
        confirmLabel: `Apply ${labDecision}`,
        tone: 'danger',
        execute: () => verifyLabMutation.mutate(),
      })
      return
    }
    verifyLabMutation.mutate()
  }

  function handleAssignSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    assignLabMutation.mutate()
  }

  const reportColumns: DataTableColumn<AdminReportRecord>[] = [
    {
      key: 'resource',
      header: 'Resource',
      render: (rep) => (
        <div>
          <span className="font-semibold text-[#14221d]">{rep.resource_type}</span>
          <p className="mt-0.5 font-mono text-[11px] text-[#5f7068]">{rep.resource_id}</p>
        </div>
      ),
    },
    {
      key: 'reason',
      header: 'Reported reason',
      render: (rep) => <span className="text-[#43534c]">{rep.reason}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (rep) => (
        <TrustBadge
          variant={rep.status === 'OPEN' ? 'PENDING_VERIFICATION' : 'ACTIVE'}
          customLabel={rep.status}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Moderation actions',
      align: 'right',
      render: (rep) => (
        <div className="inline-flex flex-wrap justify-end gap-1.5">
          {rep.status === 'OPEN' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                resolveReportMutation.mutate({
                  reportId: rep.report_id,
                  status: 'UNDER_REVIEW',
                })
              }
            >
              Start review
            </Button>
          )}
          {rep.status === 'UNDER_REVIEW' && (
            <>
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  resolveReportMutation.mutate({
                    reportId: rep.report_id,
                    status: 'RESOLVED_ACTION_TAKEN',
                  })
                }
              >
                Resolve action
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setPendingConfirm({
                    title: 'Dismiss moderation report?',
                    description: `Report ${rep.report_id} (${rep.resource_type}) will be closed as DISMISSED and recorded in audit logs.`,
                    confirmLabel: 'Dismiss report',
                    tone: 'danger',
                    execute: () =>
                      resolveReportMutation.mutate({
                        reportId: rep.report_id,
                        status: 'DISMISSED',
                      }),
                  })
                }
              >
                Dismiss
              </Button>
            </>
          )}
        </div>
      ),
    },
  ]

  const auditColumns: DataTableColumn<AuditLogRecord>[] = [
    {
      key: 'timestamp',
      header: 'Timestamp (UTC)',
      render: (log) => <span className="font-mono text-[#5f7068] tabular-nums">{log.timestamp}</span>,
    },
    {
      key: 'action',
      header: 'Action',
      render: (log) => <span className="font-semibold text-[#14221d]">{log.action}</span>,
    },
    {
      key: 'resource',
      header: 'Target resource',
      render: (log) => (
        <span className="font-mono text-[#5f7068]">
          {log.resource_type} {log.resource_id ?? ''}
        </span>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'Overview', to: '/' }, { label: 'Moderation & Audit' }]}
        title="Platform moderation &amp; audit trail"
        description="Verify pending organisations and laboratories with mandatory audit reasons, assign accredited labs, review reports, and inspect immutable platform audit logs."
        badge={<TrustBadge variant="ACTIVE" customLabel="ADMIN aal2" />}
      />

      {banner && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#b8dac6] bg-[#ecf6f0] p-4 text-xs font-medium text-[#145338]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#164e36]" aria-hidden="true" />
          <span>{banner}</span>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <form onSubmit={handleBizSubmit} className="rv-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#164e36]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#14221d]">Verify business</h2>
          </div>
          {verifyBizMutation.isError && <ErrorAlert error={verifyBizMutation.error} />}
          <input
            type="text"
            required
            aria-label="Business UUID"
            value={bizId}
            onChange={(e) => setBizId(e.target.value)}
            placeholder="Business UUID"
            className="rv-input font-mono text-xs"
          />
          <select
            aria-label="Business decision"
            value={bizDecision}
            onChange={(e) =>
              setBizDecision(
                e.target.value as Exclude<BusinessVerificationStatus, 'PENDING_VERIFICATION'>,
              )
            }
            className="rv-input"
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
            className="rv-input"
          />
          <Button
            type="submit"
            variant="primary"
            size="sm"
            isLoading={verifyBizMutation.isPending}
            className="w-full"
          >
            Apply business decision
          </Button>
        </form>

        <form onSubmit={handleLabSubmit} className="rv-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#164e36]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#14221d]">Verify lab profile</h2>
          </div>
          {verifyLabMutation.isError && <ErrorAlert error={verifyLabMutation.error} />}
          <input
            type="text"
            required
            aria-label="Lab Profile UUID"
            value={labId}
            onChange={(e) => setLabId(e.target.value)}
            placeholder="Lab Profile UUID"
            className="rv-input font-mono text-xs"
          />
          <select
            aria-label="Lab decision"
            value={labDecision}
            onChange={(e) =>
              setLabDecision(
                e.target.value as Exclude<LabVerificationStatus, 'PENDING_VERIFICATION'>,
              )
            }
            className="rv-input"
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
            className="rv-input"
          />
          <Button
            type="submit"
            variant="primary"
            size="sm"
            isLoading={verifyLabMutation.isPending}
            className="w-full"
          >
            Apply lab decision
          </Button>
        </form>

        <form onSubmit={handleAssignSubmit} className="rv-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#164e36]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#14221d]">Assign verification request</h2>
          </div>
          {assignLabMutation.isError && <ErrorAlert error={assignLabMutation.error} />}
          <input
            type="text"
            required
            aria-label="Verification Request UUID"
            value={assignReqId}
            onChange={(e) => setAssignReqId(e.target.value)}
            placeholder="Verification Request UUID"
            className="rv-input font-mono text-xs"
          />
          <input
            type="text"
            required
            aria-label="Approved Lab UUID"
            value={assignLabId}
            onChange={(e) => setAssignLabId(e.target.value)}
            placeholder="Approved Lab UUID"
            className="rv-input font-mono text-xs"
          />
          <Button
            type="submit"
            variant="primary"
            size="sm"
            isLoading={assignLabMutation.isPending}
            className="w-full"
          >
            Assign laboratory
          </Button>
        </form>
      </div>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#14221d]">Moderation reports</h2>
        {resolveReportMutation.isError && <ErrorAlert error={resolveReportMutation.error} />}
        {reportsQuery.isLoading && (
          <LoadingState variant="table" label="Loading moderation reports…" />
        )}
        {reportsQuery.isError && <ErrorAlert error={reportsQuery.error} />}
        {reportsQuery.data && (
          <DataTable
            columns={reportColumns}
            rows={reportsQuery.data.items}
            getRowKey={(rep) => rep.report_id}
            caption="Platform moderation reports"
            emptyState={
              <EmptyState
                title="No moderation reports submitted"
                description="User-reported listings, businesses, or requirements appear here for review."
              />
            }
          />
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#14221d]">Recent audit log events</h2>
        {auditLogsQuery.isLoading && (
          <LoadingState variant="table" label="Loading platform audit logs…" />
        )}
        {auditLogsQuery.isError && <ErrorAlert error={auditLogsQuery.error} />}
        {auditLogsQuery.data && (
          <DataTable
            columns={auditColumns}
            rows={auditLogsQuery.data.items}
            getRowKey={(log) => log.audit_log_id}
            caption="Platform immutable audit logs"
            emptyState={
              <EmptyState
                title="No audit events recorded"
                description="Governance decisions and role verification changes appear here automatically."
              />
            }
          />
        )}
      </section>

      <ConfirmDialog
        isOpen={Boolean(pendingConfirm)}
        title={pendingConfirm?.title ?? ''}
        description={pendingConfirm?.description ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel ?? 'Confirm'}
        tone={pendingConfirm?.tone ?? 'primary'}
        isPending={
          verifyBizMutation.isPending ||
          verifyLabMutation.isPending ||
          resolveReportMutation.isPending
        }
        onConfirm={() => pendingConfirm?.execute()}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  )
}
