import { apiRequest } from '../../lib/api'
import type {
  ApplicationDiscoveryData,
  GroundedApplicationExplanationData,
} from '../../lib/types'

export interface ApplicationQueryParams {
  category_code?: string
  material?: string
  include_unverified?: boolean
}

export function fetchApplications(
  accessToken: string,
  params: ApplicationQueryParams = {},
): Promise<ApplicationDiscoveryData> {
  const qs = new URLSearchParams()
  if (params.category_code) qs.set('category_code', params.category_code)
  if (params.material) qs.set('material', params.material)
  if (params.include_unverified) qs.set('include_unverified', 'true')
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return apiRequest<ApplicationDiscoveryData>(`/api/v1/applications${suffix}`, accessToken)
}

export interface ApplicationExplainParams {
  category_code?: string
  material?: string
}

export function explainApplications(
  accessToken: string,
  params: ApplicationExplainParams = {},
): Promise<GroundedApplicationExplanationData> {
  return apiRequest<GroundedApplicationExplanationData>('/api/v1/applications/explain', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      category_code: params.category_code || undefined,
      material: params.material || undefined,
    }),
  })
}
