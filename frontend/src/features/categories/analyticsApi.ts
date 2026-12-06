import { apiRequest } from '../../lib/api'
import type { DashboardAnalyticsData, ImpactAnalyticsData } from '../../lib/types'

export function fetchDashboardAnalytics(accessToken: string): Promise<DashboardAnalyticsData> {
  return apiRequest<DashboardAnalyticsData>('/api/v1/analytics/dashboard', accessToken)
}

export function fetchImpactAnalytics(accessToken: string): Promise<ImpactAnalyticsData> {
  return apiRequest<ImpactAnalyticsData>('/api/v1/analytics/impact', accessToken)
}
