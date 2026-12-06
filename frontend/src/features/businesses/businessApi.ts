import { apiRequest } from '../../lib/api'
import type {
  BusinessCreatePayload,
  BusinessCreateResult,
  BusinessListData,
  CategoryListData,
} from '../../lib/types'

export function fetchMyBusinesses(accessToken: string): Promise<BusinessListData> {
  return apiRequest<BusinessListData>('/api/v1/businesses/me', accessToken)
}

export function registerBusiness(
  accessToken: string,
  payload: BusinessCreatePayload,
): Promise<BusinessCreateResult> {
  return apiRequest<BusinessCreateResult>('/api/v1/businesses', accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function fetchMaterialCategories(accessToken: string): Promise<CategoryListData> {
  return apiRequest<CategoryListData>('/api/v1/categories', accessToken)
}
