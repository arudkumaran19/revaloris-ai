import { apiRequest } from '../../lib/api'
import type {
  EvidenceType,
  MaterialCreatePayload,
  MaterialCreateResult,
  MaterialEvidenceRecord,
  MaterialExtractionDraft,
  MaterialExtractionRequestPayload,
  MaterialListData,
  MaterialRecord,
  MaterialUpdatePayload,
  SignedDownloadUrlData,
} from '../../lib/types'

export interface MaterialQueryParams {
  mine?: boolean
  category_code?: string
  q?: string
  page?: number
}

export function fetchMaterials(
  accessToken: string,
  params: MaterialQueryParams = {},
): Promise<MaterialListData> {
  const qs = new URLSearchParams()
  if (params.mine !== undefined) qs.set('mine', String(params.mine))
  if (params.category_code) qs.set('category_code', params.category_code)
  if (params.q) qs.set('q', params.q)
  if (params.page) qs.set('page', String(params.page))
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return apiRequest<MaterialListData>(`/api/v1/materials${suffix}`, accessToken)
}

export function extractMaterialDraft(
  accessToken: string,
  payload: MaterialExtractionRequestPayload,
): Promise<MaterialExtractionDraft> {
  return apiRequest<MaterialExtractionDraft>('/api/v1/materials/ai/extract', accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function createMaterialPassport(
  accessToken: string,
  payload: MaterialCreatePayload,
): Promise<MaterialCreateResult> {
  return apiRequest<MaterialCreateResult>('/api/v1/materials', accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function publishMaterialPassport(
  accessToken: string,
  passportId: string,
): Promise<MaterialRecord> {
  return apiRequest<MaterialRecord>(`/api/v1/materials/${passportId}/publish`, accessToken, {
    method: 'POST',
    body: JSON.stringify({}),
  })
}

export function updateMaterialPassport(
  accessToken: string,
  passportId: string,
  payload: MaterialUpdatePayload,
): Promise<MaterialRecord> {
  return apiRequest<MaterialRecord>(`/api/v1/materials/${passportId}`, accessToken, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function uploadMaterialEvidence(
  accessToken: string,
  passportId: string,
  params: { file: File; evidence_type: EvidenceType; issuer?: string | null },
): Promise<MaterialEvidenceRecord> {
  const formData = new FormData()
  formData.append('file', params.file)
  formData.append('evidence_type', params.evidence_type)
  if (params.issuer && params.issuer.trim()) {
    formData.append('issuer', params.issuer.trim())
  }
  return apiRequest<MaterialEvidenceRecord>(`/api/v1/materials/${passportId}/evidence`, accessToken, {
    method: 'POST',
    body: formData,
  })
}

export function fetchEvidenceDownloadUrl(
  accessToken: string,
  evidenceId: string,
): Promise<SignedDownloadUrlData> {
  return apiRequest<SignedDownloadUrlData>(
    `/api/v1/evidence/${evidenceId}/download-url`,
    accessToken,
  )
}
