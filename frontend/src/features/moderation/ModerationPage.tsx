import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Search, ShieldCheck } from 'lucide-react'
import { type FormEvent, useMemo, useState } from 'react'
import { MetricCard } from '../../components/EnterprisePrimitives'
import {
  AccessRestrictedNotice,
  EmptyState,
  ErrorAlert,
  LoadingState,
} from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable'
import { PageHeader } from '../../components/ui/PageHeader'
import { useToast } from '../../components/ui/toastStore'
import { formatCodeLabel } from '../../lib/formatters'
import { Link } from 'react-router-dom'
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
  const [reportFilterStatus, setReportFilterStatus] = useState<string>('ALL')
  const [reportSearch, setReportSearch] = useState('')
  const [auditSearch, setAuditSearch] = useState('')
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

  const reportStats = useMemo(() => {
    const items = reportsQuery.data?.items ?? []
    return {
      open: items.filter((r) => r.status === 'OPEN').length,
      review: items.filter((r) => r.status === 'UNDER_REVIEW').length,
    }
  }, [reportsQuery.data])

  const filteredReports = useMemo(() => {
    const items = reportsQuery.data?.items ?? []
    const q = reportSearch.trim().toLowerCase()
    return items.filter((rep) => {
      if (reportFilterStatus !== 'ALL' && rep.status !== reportFilterStatus) return false
      if (!q) return true
      return (
        rep.reason.toLowerCase().includes(q) ||
        rep.resource_type.toLowerCase().includes(q) ||
        rep.resource_id.toLowerCase().includes(q)
      )
    })
  }, [reportsQuery.data, reportFilterStatus, reportSearch])

  const filteredAuditLogs = useMemo(() => {
    const items = auditLogsQuery.data?.items ?? []
    const q = auditSearch.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (log) =>
        log.action.toLowerCase().includes(q) ||
        log.resource_type.toLowerCase().includes(q) ||
        (log.resource_id ?? '').toLowerCase().includes(q),
    )
  }, [auditLogsQuery.data, auditSearch])

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{ label: 'Overview', to: '/' }, { label: 'Moderation & Audit' }]}
          title="Platform moderation &amp; audit trail"
          description="Governance review, verification approvals, and platform audit logs."
        />
        <AccessRestrictedNotice
          title="Platform administrator access required"
          description="Moderation queues, business and laboratory approvals, and audit trails are restricted to administrator accounts with verified multi-factor authentication."
          actions={
            <Link
              to="/"
              className="rv-btn inline-flex min-h-9 items-center rounded-md bg-[#164e36] px-4 py-2 text-xs font-medium text-white hover:bg-[#0f3b28]"
            >
              Return to overview
            </Link>
          }
        />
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
          customLabel={formatCodeLabel(rep.status)}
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

      {(reportsQuery.data || auditLogsQuery.data) && (
        <section aria-label="Governance summary" className="grid gap-4 sm:grid-cols-3">
          <MetricCard
            label="Open reports"
            value={reportStats.open}
            hint="Awaiting triage or initial review"
            tone={reportStats.open > 0 ? 'warning' : 'default'}
          />
          <MetricCard
            label="Under review"
            value={reportStats.review}
            hint="Active moderation investigations"
          />
          <MetricCard
            label="Audit events"
            value={auditLogsQuery.data?.items.length ?? 0}
            hint="Latest immutable governance records"
            tone="accent"
          />
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <form onSubmit={handleBizSubmit} className="rv-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#164e36]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#14221d]">Verify business</h2>
          </div>
          {verifyBizMutation.isError && <ErrorAlert error={verifyBizMutation.error} />}
          <div>
            <label htmlFor="mod-biz-id" className="block text-xs font-medium text-[#14221d]">
              Business ID
            </label>
            <input
              id="mod-biz-id"
              type="text"
              required
              value={bizId}
              onChange={(e) => setBizId(e.target.value)}
              placeholder="Business UUID…"
              className="rv-input mt-1 font-mono sm:text-xs"
            />
          </div>
          <div>
            <label htmlFor="mod-biz-decision" className="block text-xs font-medium text-[#14221d]">
              Verification decision
            </label>
            <select
              id="mod-biz-decision"
              value={bizDecision}
              onChange={(e) =>
                setBizDecision(
                  e.target.value as Exclude<BusinessVerificationStatus, 'PENDING_VERIFICATION'>,
                )
              }
              className="rv-input mt-1"
            >
              <option value="ACTIVE">ACTIVE</option>
              <option value="INFO_REQUESTED">INFO_REQUESTED</option>
              <option value="REJECTED">REJECTED</option>
              <option value="SUSPENDED">SUSPENDED</option>
            </select>
          </div>
          <div>
            <label htmlFor="mod-biz-reason" className="block text-xs font-medium text-[#14221d]">
              Mandatory audit reason
            </label>
            <input
              id="mod-biz-reason"
              type="text"
              required
              value={bizReason}
              onChange={(e) => setBizReason(e.target.value)}
              placeholder="Registry checks verified…"
              className="rv-input mt-1"
            />
          </div>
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
          <div>
            <label htmlFor="mod-lab-id" className="block text-xs font-medium text-[#14221d]">
              Lab profile ID
            </label>
            <input
              id="mod-lab-id"
              type="text"
              required
              value={labId}
              onChange={(e) => setLabId(e.target.value)}
              placeholder="Lab Profile UUID…"
              className="rv-input mt-1 font-mono sm:text-xs"
            />
          </div>
          <div>
            <label htmlFor="mod-lab-decision" className="block text-xs font-medium text-[#14221d]">
              Accreditation status
            </label>
            <select
              id="mod-lab-decision"
              value={labDecision}
              onChange={(e) =>
                setLabDecision(
                  e.target.value as Exclude<LabVerificationStatus, 'PENDING_VERIFICATION'>,
                )
              }
              className="rv-input mt-1"
            >
              <option value="APPROVED">APPROVED</option>
              <option value="REJECTED">REJECTED</option>
              <option value="SUSPENDED">SUSPENDED</option>
            </select>
          </div>
          <div>
            <label htmlFor="mod-lab-reason" className="block text-xs font-medium text-[#14221d]">
              Accreditation review note
            </label>
            <input
              id="mod-lab-reason"
              type="text"
              required
              value={labReason}
              onChange={(e) => setLabReason(e.target.value)}
              placeholder="ISO 17025 certificate checked…"
              className="rv-input mt-1"
            />
          </div>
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
          <div>
            <label htmlFor="mod-assign-req" className="block text-xs font-medium text-[#14221d]">
              Verification request ID
            </label>
            <input
              id="mod-assign-req"
              type="text"
              required
              value={assignReqId}
              onChange={(e) => setAssignReqId(e.target.value)}
              placeholder="Verification Request UUID…"
              className="rv-input mt-1 font-mono sm:text-xs"
            />
          </div>
          <div>
            <label htmlFor="mod-assign-lab" className="block text-xs font-medium text-[#14221d]">
              Approved lab ID
            </label>
            <input
              id="mod-assign-lab"
              type="text"
              required
              value={assignLabId}
              onChange={(e) => setAssignLabId(e.target.value)}
              placeholder="Approved Lab UUID…"
              className="rv-input mt-1 font-mono sm:text-xs"
            />
          </div>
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[#14221d]">Moderation reports</h2>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="mod-rep-search" className="sr-only">
              Filter moderation reports
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#5f7068]"
                aria-hidden="true"
              />
              <input
                id="mod-rep-search"
                type="search"
                value={reportSearch}
                onChange={(e) => setReportSearch(e.target.value)}
                placeholder="Filter resource or reason…"
                className="rv-input min-h-9 pl-8 sm:w-52 sm:text-xs"
              />
            </div>
            <label htmlFor="mod-rep-status" className="sr-only">
              Filter by report status
            </label>
            <select
              id="mod-rep-status"
              value={reportFilterStatus}
              onChange={(e) => setReportFilterStatus(e.target.value)}
              className="rv-input min-h-9 sm:w-44 sm:text-xs"
            >
              <option value="ALL">All statuses</option>
              <option value="OPEN">OPEN</option>
              <option value="UNDER_REVIEW">UNDER_REVIEW</option>
              <option value="RESOLVED_ACTION_TAKEN">RESOLVED_ACTION_TAKEN</option>
              <option value="DISMISSED">DISMISSED</option>
            </select>
          </div>
        </div>
        {resolveReportMutation.isError && <ErrorAlert error={resolveReportMutation.error} />}
        {reportsQuery.isLoading && (
          <LoadingState variant="table" label="Loading moderation reports…" />
        )}
        {reportsQuery.isError && <ErrorAlert error={reportsQuery.error} />}
        {reportsQuery.data && (
          <DataTable
            columns={reportColumns}
            rows={filteredReports}
            getRowKey={(rep) => rep.report_id}
            caption="Platform moderation reports"
            emptyState={
              <EmptyState
                title="No matching moderation reports"
                description="User-reported listings, businesses, or requirements matching your filter appear here."
              />
            }
          />
        )}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[#14221d]">Recent audit log events</h2>
          <div>
            <label htmlFor="mod-audit-search" className="sr-only">
              Filter audit events
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#5f7068]"
                aria-hidden="true"
              />
              <input
                id="mod-audit-search"
                type="search"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Filter action or resource…"
                className="rv-input min-h-9 pl-8 sm:w-56 sm:text-xs"
              />
            </div>
          </div>
        </div>
        {auditLogsQuery.isLoading && (
          <LoadingState variant="table" label="Loading platform audit logs…" />
        )}
        {auditLogsQuery.isError && <ErrorAlert error={auditLogsQuery.error} />}
        {auditLogsQuery.data && (
          <DataTable
            columns={auditColumns}
            rows={filteredAuditLogs}
            getRowKey={(log) => log.audit_log_id}
            caption="Platform immutable audit logs"
            emptyState={
              <EmptyState
                title="No matching audit events"
                description="Governance decisions and role verification changes matching your filter appear here."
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
