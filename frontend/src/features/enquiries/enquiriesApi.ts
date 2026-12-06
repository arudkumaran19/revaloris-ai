import { apiRequest } from '../../lib/api'
import type {
  EnquiryCreatePayload,
  EnquiryCreateResult,
  EnquiryListData,
  EnquiryRecord,
  EnquiryStatusUpdatePayload,
  ExchangeAgreementPayload,
  ExchangeCompletionPayload,
  ExchangeCompletionResult,
  ExchangeRecord,
  SampleCreateResult,
  SampleRecord,
  SampleStatus,
} from '../../lib/types'

export function fetchMyEnquiries(accessToken: string): Promise<EnquiryListData> {
  return apiRequest<EnquiryListData>('/api/v1/enquiries', accessToken)
}

export function createEnquiry(
  accessToken: string,
  payload: EnquiryCreatePayload,
): Promise<EnquiryCreateResult> {
  return apiRequest<EnquiryCreateResult>('/api/v1/enquiries', accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateEnquiryStatus(
  accessToken: string,
  enquiryId: string,
  payload: EnquiryStatusUpdatePayload,
): Promise<EnquiryRecord> {
  return apiRequest<EnquiryRecord>(`/api/v1/enquiries/${enquiryId}`, accessToken, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function requestSample(
  accessToken: string,
  enquiryId: string,
  sampleReference?: string,
): Promise<SampleCreateResult> {
  return apiRequest<SampleCreateResult>(`/api/v1/enquiries/${enquiryId}/samples`, accessToken, {
    method: 'POST',
    body: JSON.stringify(sampleReference?.trim() ? { sample_reference: sampleReference.trim() } : {}),
  })
}

export function updateSampleStatus(
  accessToken: string,
  sampleId: string,
  status: SampleStatus,
): Promise<SampleRecord> {
  return apiRequest<SampleRecord>(`/api/v1/samples/${sampleId}`, accessToken, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}

export function recordExchangeAgreement(
  accessToken: string,
  enquiryId: string,
  payload: ExchangeAgreementPayload,
): Promise<ExchangeRecord> {
  return apiRequest<ExchangeRecord>(`/api/v1/enquiries/${enquiryId}/agreement`, accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function completeExchange(
  accessToken: string,
  enquiryId: string,
  payload: ExchangeCompletionPayload,
): Promise<ExchangeCompletionResult> {
  return apiRequest<ExchangeCompletionResult>(`/api/v1/enquiries/${enquiryId}/complete`, accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}
