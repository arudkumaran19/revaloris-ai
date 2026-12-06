import type { ApiErrorEnvelope, ApiSuccessEnvelope } from './types'

const RAW_API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
export const API_BASE_URL = RAW_API_BASE_URL.replace(/\/+$/, '')

export class ApiClientError extends Error {
  readonly status: number
  readonly code: string

  constructor(message: string, status: number, code = 'UNKNOWN_ERROR') {
    super(message)
    this.name = 'ApiClientError'
    this.status = status
    this.code = code
  }
}

export async function apiRequest<T>(
  path: string,
  accessToken: string,
  init: RequestInit = {},
): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData
  const defaultHeaders: Record<string, string> = isFormData
    ? { Authorization: `Bearer ${accessToken}` }
    : {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      }
  const response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
    ...init,
    headers: {
      ...defaultHeaders,
      ...init.headers,
    },
  })

  if (!response.ok) {
    const rawBody = await response.json().catch(() => null)
    const envelope = rawBody as Partial<ApiErrorEnvelope> | null
    if (envelope?.error?.message) {
      throw new ApiClientError(
        envelope.error.message,
        response.status,
        envelope.error.code ?? 'API_ERROR',
      )
    }
    const fallbackMessage =
      typeof (rawBody as { detail?: unknown } | null)?.detail === 'string'
        ? String((rawBody as { detail: string }).detail)
        : `Request failed with status ${response.status}`
    throw new ApiClientError(fallbackMessage, response.status, 'HTTP_ERROR')
  }

  const parsed = (await response.json()) as ApiSuccessEnvelope<T> | T
  if (
    parsed !== null &&
    typeof parsed === 'object' &&
    'success' in parsed &&
    'data' in parsed &&
    (parsed as ApiSuccessEnvelope<T>).success === true
  ) {
    return (parsed as ApiSuccessEnvelope<T>).data
  }
  return parsed as T
}
