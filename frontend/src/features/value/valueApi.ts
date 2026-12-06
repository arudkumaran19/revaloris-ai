import { apiRequest } from '../../lib/api'
import type { ValueCalculationPayload, ValueCalculationResult } from '../../lib/types'

export function calculateCircularValue(
  accessToken: string,
  payload: ValueCalculationPayload,
): Promise<ValueCalculationResult> {
  return apiRequest<ValueCalculationResult>('/api/v1/value/calculate', accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}
