import { apiRequest } from '../../lib/api'
import type {
  MaterialCreatePayload,
  MaterialCreateResult,
  MaterialExtractionDraft,
  MaterialExtractionRequestPayload,
  MaterialListData,
  MaterialRecord,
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
