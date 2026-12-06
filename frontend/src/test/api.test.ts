import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiClientError, apiRequest } from '../lib/api'

describe('apiRequest client helper', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('unwraps standard success envelopes with JSON header', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: { status: 'ACTIVE' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await apiRequest<{ status: string }>('/api/v1/users/me', 'jwt-token')
    expect(result).toEqual({ status: 'ACTIVE' })

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(init.headers).toMatchObject({
      'Content-Type': 'application/json',
      Authorization: 'Bearer jwt-token',
    })
  })

  it('does not force application/json Content-Type when sending FormData', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: { evidence_id: 'ev-1' } }), {
        status: 200,
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const body = new FormData()
    body.append('evidence_type', 'LAB_CERTIFICATE')
    await apiRequest('/api/v1/materials/p-1/evidence', 'jwt-token', { method: 'POST', body })

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    const headers = init.headers as Record<string, string>
    expect(headers['Content-Type']).toBeUndefined()
    expect(headers.Authorization).toBe('Bearer jwt-token')
  })

  it('throws ApiClientError with backend envelope code on failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: false,
            error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Too many requests.' },
          }),
          { status: 429 },
        ),
      ),
    )

    await expect(apiRequest('/api/v1/users/me', 'jwt-token')).rejects.toMatchObject({
      name: 'ApiClientError',
      status: 429,
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests.',
    } satisfies Partial<ApiClientError>)
  })
})
