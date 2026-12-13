import { apiRequest } from '../../lib/api'
import type {
  ValueCalculationPayload,
  ValueCalculationResult,
  ValueExplanationResult,
} from '../../lib/types'

export function calculateCircularValue(
  accessToken: string,
  payload: ValueCalculationPayload,
): Promise<ValueCalculationResult> {
  return apiRequest<ValueCalculationResult>('/api/v1/value/calculate', accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function explainCircularValue(
  accessToken: string,
  payload: ValueCalculationPayload,
): Promise<ValueExplanationResult> {
  return apiRequest<ValueExplanationResult>('/api/v1/value/explain', accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}
