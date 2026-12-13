import { apiRequest } from '../../lib/api'
import type {
  AdminBusinessListData,
  AdminCategoryRecord,
  AdminLabListData,
  AdminReportListData,
  AdminReportRecord,
  AdminVerificationRequestListData,
  AuditLogListData,
  BusinessVerificationStatus,
  LabVerificationStatus,
  ReportCreatePayload,
  ReportCreateResult,
  ReportStatus,
  VerificationRequestRecord,
  VerificationRequestStatus,
} from '../../lib/types'

export function submitModerationReport(
  accessToken: string,
  payload: ReportCreatePayload,
): Promise<ReportCreateResult> {
  return apiRequest<ReportCreateResult>('/api/v1/reports', accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function verifyBusinessAdmin(
  accessToken: string,
  businessId: string,
  decision: Exclude<BusinessVerificationStatus, 'PENDING_VERIFICATION'>,
  reason: string,
): Promise<{ business_id: string; verification_status: BusinessVerificationStatus }> {
  return apiRequest(`/api/v1/admin/businesses/${businessId}/verify`, accessToken, {
    method: 'PATCH',
    body: JSON.stringify({ decision, reason }),
  })
}

export function verifyLabAdmin(
  accessToken: string,
  labId: string,
  verificationStatus: Exclude<LabVerificationStatus, 'PENDING_VERIFICATION'>,
  reason: string,
): Promise<{ lab_id: string; verification_status: LabVerificationStatus }> {
  return apiRequest(`/api/v1/admin/labs/${labId}/verify`, accessToken, {
    method: 'PATCH',
    body: JSON.stringify({ verification_status: verificationStatus, reason }),
  })
}

export function createAdminCategory(
  accessToken: string,
  payload: { code: string; label: string; description?: string | null },
): Promise<AdminCategoryRecord> {
  return apiRequest<AdminCategoryRecord>('/api/v1/admin/categories', accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateAdminCategory(
  accessToken: string,
  code: string,
  payload: { label?: string; description?: string | null; is_active?: boolean },
): Promise<AdminCategoryRecord> {
  return apiRequest<AdminCategoryRecord>(`/api/v1/admin/categories/${code}`, accessToken, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function fetchAdminReports(
  accessToken: string,
  status?: ReportStatus,
): Promise<AdminReportListData> {
  const qs = status ? `?status=${status}` : ''
  return apiRequest<AdminReportListData>(`/api/v1/admin/reports${qs}`, accessToken)
}

export function updateAdminReportStatus(
  accessToken: string,
  reportId: string,
  status: Exclude<ReportStatus, 'OPEN'>,
  resolutionNote: string,
): Promise<AdminReportRecord> {
  return apiRequest<AdminReportRecord>(`/api/v1/admin/reports/${reportId}`, accessToken, {
    method: 'PATCH',
    body: JSON.stringify({ status, resolution_note: resolutionNote }),
  })
}

export function suspendAdminMaterial(
  accessToken: string,
  passportId: string,
  reason: string,
): Promise<{ passport_id: string; listing_status: string }> {
  return apiRequest(`/api/v1/admin/materials/${passportId}/suspend`, accessToken, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  })
}

export function restoreAdminMaterial(
  accessToken: string,
  passportId: string,
  reason: string,
): Promise<{ passport_id: string; listing_status: string }> {
  return apiRequest(`/api/v1/admin/materials/${passportId}/restore`, accessToken, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  })
}

export function fetchAdminBusinesses(
  accessToken: string,
  verificationStatus?: BusinessVerificationStatus,
): Promise<AdminBusinessListData> {
  const qs = verificationStatus ? `?verification_status=${verificationStatus}` : ''
  return apiRequest<AdminBusinessListData>(`/api/v1/admin/businesses${qs}`, accessToken)
}

export function fetchAdminLabs(
  accessToken: string,
  verificationStatus?: LabVerificationStatus,
): Promise<AdminLabListData> {
  const qs = verificationStatus ? `?verification_status=${verificationStatus}` : ''
  return apiRequest<AdminLabListData>(`/api/v1/admin/labs${qs}`, accessToken)
}

export function fetchAdminVerificationRequests(
  accessToken: string,
  status?: VerificationRequestStatus,
): Promise<AdminVerificationRequestListData> {
  const qs = status ? `?status=${status}` : ''
  return apiRequest<AdminVerificationRequestListData>(
    `/api/v1/admin/verification-requests${qs}`,
    accessToken,
  )
}

export function assignLabToVerificationRequest(
  accessToken: string,
  verificationRequestId: string,
  labId: string,
): Promise<VerificationRequestRecord> {
  return apiRequest<VerificationRequestRecord>(
    `/api/v1/admin/verification-requests/${verificationRequestId}/assign`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ lab_id: labId }),
    },
  )
}

export function fetchAdminAuditLogs(accessToken: string): Promise<AuditLogListData> {
  return apiRequest<AuditLogListData>('/api/v1/admin/audit-logs?page=1&page_size=50', accessToken)
}
