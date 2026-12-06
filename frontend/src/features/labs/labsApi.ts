import { apiRequest } from '../../lib/api'
import type {
  LabProfileCreatePayload,
  LabProfileResult,
  LabResultsSubmissionPayload,
  LabResultsSubmissionResult,
  VerificationRequestCreatePayload,
  VerificationRequestListData,
  VerificationRequestRecord,
} from '../../lib/types'

export function registerLabProfile(
  accessToken: string,
  payload: LabProfileCreatePayload,
): Promise<LabProfileResult> {
  return apiRequest<LabProfileResult>('/api/v1/labs/profile', accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function createVerificationRequest(
  accessToken: string,
  payload: VerificationRequestCreatePayload,
): Promise<VerificationRequestRecord> {
  return apiRequest<VerificationRequestRecord>('/api/v1/verification-requests', accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function fetchLabRequests(accessToken: string): Promise<VerificationRequestListData> {
  return apiRequest<VerificationRequestListData>('/api/v1/lab/requests', accessToken)
}

export function acknowledgeLabSampleReceived(
  accessToken: string,
  verificationRequestId: string,
): Promise<VerificationRequestRecord> {
  return apiRequest<VerificationRequestRecord>(
    `/api/v1/lab/requests/${verificationRequestId}/sample-received`,
    accessToken,
    {
      method: 'PATCH',
      body: JSON.stringify({}),
    },
  )
}

export function startLabTesting(
  accessToken: string,
  verificationRequestId: string,
): Promise<VerificationRequestRecord> {
  return apiRequest<VerificationRequestRecord>(
    `/api/v1/lab/requests/${verificationRequestId}/testing`,
    accessToken,
    {
      method: 'PATCH',
      body: JSON.stringify({}),
    },
  )
}

export function submitLabResults(
  accessToken: string,
  verificationRequestId: string,
  payload: LabResultsSubmissionPayload,
): Promise<LabResultsSubmissionResult> {
  return apiRequest<LabResultsSubmissionResult>(
    `/api/v1/lab/requests/${verificationRequestId}/results`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  )
}
