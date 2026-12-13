import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { type FormEvent, useMemo, useState } from 'react'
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
import { StatusBanner } from '../../components/ui/StatusBanner'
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
import { fetchMaterialCategories } from '../businesses/businessApi'
import {
  assignLabToVerificationRequest,
  createAdminCategory,
  fetchAdminAuditLogs,
  fetchAdminBusinesses,
  fetchAdminLabs,
  fetchAdminReports,
  fetchAdminVerificationRequests,
  restoreAdminMaterial,
  suspendAdminMaterial,
  updateAdminCategory,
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
  const [suspendPassportId, setSuspendPassportId] = useState('')
  const [suspendReason, setSuspendReason] = useState('')
  const [newCatCode, setNewCatCode] = useState('')
  const [newCatLabel, setNewCatLabel] = useState('')
  const [newCatDesc, setNewCatDesc] = useState('')
  const [reportResolutionNote, setReportResolutionNote] = useState('')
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

  const businessesQueueQuery = useQuery({
    queryKey: ['admin', 'businesses', accessToken],
    queryFn: () => fetchAdminBusinesses(accessToken!),
    enabled: Boolean(accessToken && isAdmin),
    retry: false,
  })

  const labsQueueQuery = useQuery({
    queryKey: ['admin', 'labs', accessToken],
    queryFn: () => fetchAdminLabs(accessToken!),
    enabled: Boolean(accessToken && isAdmin),
    retry: false,
  })

  const verificationRequestsQueueQuery = useQuery({
    queryKey: ['admin', 'verification-requests', accessToken],
    queryFn: () => fetchAdminVerificationRequests(accessToken!),
    enabled: Boolean(accessToken && isAdmin),
    retry: false,
  })

  const categoriesQuery = useQuery({
    queryKey: ['categories', accessToken],
    queryFn: () => fetchMaterialCategories(accessToken!),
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

  const suspendMaterialMutation = useMutation({
    mutationFn: () =>
      suspendAdminMaterial(accessToken!, suspendPassportId.trim(), suspendReason.trim()),
    onSuccess: async (res) => {
      const msg = `Material passport ${res.passport_id} updated to ${res.listing_status}.`
      setBanner(msg)
      pushToast({ tone: 'success', title: 'Material listing suspended', description: msg })
      setSuspendPassportId('')
      setSuspendReason('')
      setPendingConfirm(null)
      await queryClient.invalidateQueries({ queryKey: ['materials'] })
      await queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
    onError: (err) => {
      setPendingConfirm(null)
      pushToast({
        tone: 'error',
        title: 'Material suspension failed',
        description: err instanceof Error ? err.message : undefined,
      })
    },
  })

  const restoreMaterialMutation = useMutation({
    mutationFn: () =>
      restoreAdminMaterial(accessToken!, suspendPassportId.trim(), suspendReason.trim()),
    onSuccess: async (res) => {
      const msg = `Material passport ${res.passport_id} restored to ${res.listing_status}.`
      setBanner(msg)
      pushToast({ tone: 'success', title: 'Material listing restored', description: msg })
      setSuspendPassportId('')
      setSuspendReason('')
      await queryClient.invalidateQueries({ queryKey: ['materials'] })
      await queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
    onError: (err) => {
      pushToast({
        tone: 'error',
        title: 'Material restore failed',
        description: err instanceof Error ? err.message : undefined,
      })
    },
  })

  const createCategoryMutation = useMutation({
    mutationFn: () =>
      createAdminCategory(accessToken!, {
        code: newCatCode.trim().toUpperCase(),
        label: newCatLabel.trim(),
        description: newCatDesc.trim() || null,
      }),
    onSuccess: async (res) => {
      const msg = `Created taxonomy category ${res.code} (${res.label}).`
      setBanner(msg)
      pushToast({ tone: 'success', title: 'Category created', description: msg })
      setNewCatCode('')
      setNewCatLabel('')
      setNewCatDesc('')
      await queryClient.invalidateQueries({ queryKey: ['categories'] })
      await queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
  })

  const toggleCategoryMutation = useMutation({
    mutationFn: ({ code, isActive }: { code: string; isActive: boolean }) =>
      updateAdminCategory(accessToken!, code, { is_active: isActive }),
    onSuccess: async (res) => {
      const msg = `Category ${res.code} marked ${res.is_active ? 'active' : 'inactive'}.`
      setBanner(msg)
      pushToast({ tone: 'success', title: 'Category updated', description: msg })
      await queryClient.invalidateQueries({ queryKey: ['categories'] })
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
    }) =>
      updateAdminReportStatus(
        accessToken!,
        reportId,
        status,
        reportResolutionNote.trim() || `Admin action: ${status}`,
      ),
    onSuccess: async (res) => {
      const msg = `Report ${res.report_id} transitioned to ${res.status}.`
      setBanner(msg)
      pushToast({ tone: 'success', title: 'Report updated', description: msg })
      setReportResolutionNote('')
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
              className="rv-btn inline-flex min-h-9 items-center rounded-[4px] bg-[#144a37] px-4 py-2 text-xs font-medium text-white hover:bg-[#0d3627]"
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

  function handleSuspendSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPendingConfirm({
      title: 'Suspend material passport?',
      description: `Passport ${suspendPassportId.trim()} will be removed from public catalog and matching. Audit reason: "${suspendReason.trim()}"`,
      confirmLabel: 'Suspend listing',
      tone: 'danger',
      execute: () => suspendMaterialMutation.mutate(),
    })
  }

  function handleCreateCategorySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    createCategoryMutation.mutate()
  }

  const reportColumns: DataTableColumn<AdminReportRecord>[] = [
    {
      key: 'resource',
      header: 'Resource',
      render: (rep) => (
        <div>
          <span className="font-semibold text-[#151916]">{rep.resource_type}</span>
          <p className="mt-0.5 font-mono text-[11px] text-[#696f68]">{rep.resource_id}</p>
        </div>
      ),
    },
    {
      key: 'reason',
      header: 'Reported reason',
      render: (rep) => <span className="text-[#454b46]">{rep.reason}</span>,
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
      render: (log) => <span className="font-mono text-[#696f68] tabular-nums">{log.timestamp}</span>,
    },
    {
      key: 'action',
      header: 'Action',
      render: (log) => <span className="font-semibold text-[#151916]">{log.action}</span>,
    },
    {
      key: 'resource',
      header: 'Target resource',
      render: (log) => (
        <span className="font-mono text-[#696f68]">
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

      {banner && <StatusBanner tone="success">{banner}</StatusBanner>}

      {(reportsQuery.data || auditLogsQuery.data) && (
        <section
          aria-label="Governance summary"
          className="grid gap-px overflow-hidden rounded-[6px] border border-[#e2dcd1] bg-[#e2dcd1] sm:grid-cols-3"
        >
          <div className="bg-white p-5">
            <p className="text-xs font-medium text-[#696f68]">Open reports</p>
            <p
              className={`mt-2 font-display text-2xl font-semibold tracking-[-0.02em] tabular-nums ${
                reportStats.open > 0 ? 'text-[#8c5412]' : 'text-[#151916]'
              }`}
            >
              {reportStats.open}
            </p>
            <p className="mt-1 text-xs text-[#696f68]">Awaiting triage or initial review</p>
          </div>
          <div className="bg-white p-5">
            <p className="text-xs font-medium text-[#696f68]">Under review</p>
            <p className="mt-2 font-display text-2xl font-semibold tracking-[-0.02em] text-[#151916] tabular-nums">
              {reportStats.review}
            </p>
            <p className="mt-1 text-xs text-[#696f68]">Active moderation investigations</p>
          </div>
          <div className="bg-white p-5">
            <p className="text-xs font-medium text-[#696f68]">Audit events</p>
            <p className="mt-2 font-display text-2xl font-semibold tracking-[-0.02em] text-[#144a37] tabular-nums">
              {auditLogsQuery.data?.items.length ?? 0}
            </p>
            <p className="mt-1 text-xs text-[#696f68]">Latest immutable governance records</p>
          </div>
        </section>
      )}

      <section aria-labelledby="gov-approvals-heading" className="space-y-4">
        <div className="border-b border-[#e2dcd1] pb-3">
          <h2
            id="gov-approvals-heading"
            className="font-display text-lg font-semibold tracking-[-0.02em] text-[#151916]"
          >
            Organisation &amp; laboratory governance
          </h2>
        </div>
        <div className="grid gap-5 lg:grid-cols-3">
          <form onSubmit={handleBizSubmit} className="rv-card p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold text-[#151916] border-b border-[#ede8df] pb-2.5">
            Verify business
          </h3>
          {verifyBizMutation.isError && <ErrorAlert error={verifyBizMutation.error} />}
          <div>
            {(businessesQueueQuery.data?.items?.length ?? 0) > 0 && (
              <div className="mb-2">
                <label htmlFor="mod-biz-queue" className="block text-[11px] font-medium text-[#696f68]">
                  Select from business queue
                </label>
                <select
                  id="mod-biz-queue"
                  value={bizId}
                  onChange={(e) => setBizId(e.target.value)}
                  className="rv-input mt-1 text-xs"
                >
                  <option value="">Choose organisation…</option>
                  {businessesQueueQuery.data?.items.map((b) => (
                    <option key={b.business_id} value={b.business_id}>
                      {b.legal_name} ({b.verification_status})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <label htmlFor="mod-biz-id" className="block text-xs font-medium text-[#151916]">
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
            <label htmlFor="mod-biz-decision" className="block text-xs font-medium text-[#151916]">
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
            <label htmlFor="mod-biz-reason" className="block text-xs font-medium text-[#151916]">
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
          <h3 className="font-display text-sm font-semibold text-[#151916] border-b border-[#ede8df] pb-2.5">
            Verify lab profile
          </h3>
          {verifyLabMutation.isError && <ErrorAlert error={verifyLabMutation.error} />}
          <div>
            {(labsQueueQuery.data?.items?.length ?? 0) > 0 && (
              <div className="mb-2">
                <label htmlFor="mod-lab-queue" className="block text-[11px] font-medium text-[#696f68]">
                  Select from lab queue
                </label>
                <select
                  id="mod-lab-queue"
                  value={labId}
                  onChange={(e) => setLabId(e.target.value)}
                  className="rv-input mt-1 text-xs"
                >
                  <option value="">Choose lab…</option>
                  {labsQueueQuery.data?.items.map((l) => (
                    <option key={l.lab_id} value={l.lab_id}>
                      {l.legal_name} ({l.verification_status})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <label htmlFor="mod-lab-id" className="block text-xs font-medium text-[#151916]">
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
            <label htmlFor="mod-lab-decision" className="block text-xs font-medium text-[#151916]">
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
            <label htmlFor="mod-lab-reason" className="block text-xs font-medium text-[#151916]">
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
          <h3 className="font-display text-sm font-semibold text-[#151916] border-b border-[#ede8df] pb-2.5">
            Assign verification request
          </h3>
          {assignLabMutation.isError && <ErrorAlert error={assignLabMutation.error} />}
          <div>
            {(verificationRequestsQueueQuery.data?.items?.length ?? 0) > 0 && (
              <div className="mb-2">
                <label htmlFor="mod-req-queue" className="block text-[11px] font-medium text-[#696f68]">
                  Select verification request
                </label>
                <select
                  id="mod-req-queue"
                  value={assignReqId}
                  onChange={(e) => setAssignReqId(e.target.value)}
                  className="rv-input mt-1 text-xs"
                >
                  <option value="">Choose request…</option>
                  {verificationRequestsQueueQuery.data?.items.map((vr) => (
                    <option key={vr.verification_request_id} value={vr.verification_request_id}>
                      {vr.material_name} ({vr.status})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <label htmlFor="mod-assign-req" className="block text-xs font-medium text-[#151916]">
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
            <label htmlFor="mod-assign-lab" className="block text-xs font-medium text-[#151916]">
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
      </section>

      <section aria-labelledby="gov-catalog-heading" className="space-y-4">
        <div className="border-b border-[#e2dcd1] pb-3">
          <h2
            id="gov-catalog-heading"
            className="font-display text-lg font-semibold tracking-[-0.02em] text-[#151916]"
          >
            Catalog moderation &amp; taxonomy controls
          </h2>
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <form onSubmit={handleSuspendSubmit} className="rv-card p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold text-[#a11c36] border-b border-[#ede8df] pb-2.5">
            Suspend material listing
          </h3>
          {suspendMaterialMutation.isError && <ErrorAlert error={suspendMaterialMutation.error} />}
          <div>
            <label htmlFor="mod-suspend-id" className="block text-xs font-medium text-[#151916]">
              Material passport ID
            </label>
            <input
              id="mod-suspend-id"
              type="text"
              required
              value={suspendPassportId}
              onChange={(e) => setSuspendPassportId(e.target.value)}
              placeholder="Material Passport UUID…"
              className="rv-input mt-1 font-mono sm:text-xs"
            />
          </div>
          <div>
            <label htmlFor="mod-suspend-reason" className="block text-xs font-medium text-[#151916]">
              Mandatory suspension reason
            </label>
            <input
              id="mod-suspend-reason"
              type="text"
              required
              minLength={5}
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="Unverified safety claim or restricted waste stream…"
              className="rv-input mt-1"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              variant="danger"
              size="sm"
              isLoading={suspendMaterialMutation.isPending}
            >
              Suspend listing
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              isLoading={restoreMaterialMutation.isPending}
              disabled={!suspendPassportId.trim() || suspendReason.trim().length < 5}
              onClick={() => restoreMaterialMutation.mutate()}
            >
              Restore to paused
            </Button>
          </div>
        </form>

        <section className="rv-card p-5 space-y-4">
          <h3 className="font-display text-sm font-semibold text-[#151916] border-b border-[#ede8df] pb-2.5">
            Material taxonomy governance
          </h3>
          {createCategoryMutation.isError && <ErrorAlert error={createCategoryMutation.error} />}
          {toggleCategoryMutation.isError && <ErrorAlert error={toggleCategoryMutation.error} />}
          <form onSubmit={handleCreateCategorySubmit} className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label htmlFor="mod-cat-code" className="block text-xs font-medium text-[#151916]">
                Category code
              </label>
              <input
                id="mod-cat-code"
                type="text"
                required
                value={newCatCode}
                onChange={(e) => setNewCatCode(e.target.value.toUpperCase())}
                placeholder="TEXTILE_OFFCUTS"
                className="rv-input mt-1 font-mono sm:text-xs uppercase"
              />
            </div>
            <div>
              <label htmlFor="mod-cat-label" className="block text-xs font-medium text-[#151916]">
                Display label
              </label>
              <input
                id="mod-cat-label"
                type="text"
                required
                value={newCatLabel}
                onChange={(e) => setNewCatLabel(e.target.value)}
                placeholder="Textile Offcuts"
                className="rv-input mt-1"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="mod-cat-desc" className="block text-xs font-medium text-[#151916]">
                Scope note (optional)
              </label>
              <input
                id="mod-cat-desc"
                type="text"
                value={newCatDesc}
                onChange={(e) => setNewCatDesc(e.target.value)}
                placeholder="Non-hazardous pre-consumer cotton and natural fibre trims"
                className="rv-input mt-1"
              />
            </div>
            <div className="sm:col-span-2">
              <Button
                type="submit"
                variant="outline"
                size="sm"
                isLoading={createCategoryMutation.isPending}
              >
                Add taxonomy category
              </Button>
            </div>
          </form>
          {categoriesQuery.data && categoriesQuery.data.categories.length > 0 && (
            <div className="divide-y divide-[#ede8df] border-t border-[#ede8df] pt-2">
              {categoriesQuery.data.categories.slice(0, 6).map((cat) => (
                <div
                  key={cat.code}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-medium text-[#151916]">{cat.code}</span>{' '}
                    <span className="text-[#696f68]">({cat.label})</span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={toggleCategoryMutation.isPending}
                    onClick={() =>
                      toggleCategoryMutation.mutate({
                        code: cat.code,
                        isActive: !cat.is_active,
                      })
                    }
                  >
                    {cat.is_active ? 'Deactivate' : 'Activate'}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2dcd1] pb-3">
          <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#151916]">
            Moderation reports
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="mod-rep-search" className="sr-only">
              Filter moderation reports
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#696f68]"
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
        <div className="max-w-md">
          <label htmlFor="mod-rep-note" className="block text-xs font-medium text-[#151916]">
            Resolution note (applied to next report action, optional)
          </label>
          <input
            id="mod-rep-note"
            type="text"
            value={reportResolutionNote}
            onChange={(e) => setReportResolutionNote(e.target.value)}
            placeholder="Reviewed supporting lab evidence and supplier declaration…"
            className="rv-input mt-1 min-h-9 sm:text-xs"
          />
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

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2dcd1] pb-3">
          <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#151916]">
            Recent audit log events
          </h2>
          <div>
            <label htmlFor="mod-audit-search" className="sr-only">
              Filter audit events
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#696f68]"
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
          suspendMaterialMutation.isPending ||
          resolveReportMutation.isPending
        }
        onConfirm={() => pendingConfirm?.execute()}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  )
}
