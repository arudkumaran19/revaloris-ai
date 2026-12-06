import { apiRequest } from '../../lib/api'
import type {
  MatchRecord,
  MatchRunData,
  RequirementCreatePayload,
  RequirementCreateResult,
  RequirementListData,
} from '../../lib/types'

export function fetchMyRequirements(accessToken: string): Promise<RequirementListData> {
  return apiRequest<RequirementListData>('/api/v1/requirements', accessToken)
}

export function createRequirement(
  accessToken: string,
  payload: RequirementCreatePayload,
): Promise<RequirementCreateResult> {
  return apiRequest<RequirementCreateResult>('/api/v1/requirements', accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function calculateRequirementMatches(
  accessToken: string,
  requirementId: string,
): Promise<MatchRunData> {
  return apiRequest<MatchRunData>(`/api/v1/requirements/${requirementId}/matches`, accessToken, {
    method: 'POST',
    body: JSON.stringify({}),
  })
}

export function explainMatch(accessToken: string, matchId: string): Promise<MatchRecord> {
  return apiRequest<MatchRecord>(`/api/v1/matches/${matchId}/explain`, accessToken, {
    method: 'POST',
    body: JSON.stringify({}),
  })
}
