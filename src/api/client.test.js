import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, api, buildUrl, request, setPasswordChangeHandler } from './client'
import { devicesApi, pushCampaignsApi } from './endpoints'
import { getSession, setSession } from './session'

const user = { id: 'u1', roles: ['ADMIN'], firstName: 'Ana', mustChangePassword: false }

function json(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}
const ok = (data) => json(200, { success: true, data, error: null, timestamp: '2026-11-29T10:00:00Z' })
const fail = (status, code, message = 'x', details = null) =>
  json(status, { success: false, data: null, error: { code, message, details }, timestamp: '2026-11-29T10:00:00Z' })

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  setSession({ accessToken: 'access-1', refreshToken: 'refresh-1', user })
})
afterEach(() => {
  vi.unstubAllGlobals()
  setSession(null)
})

function authHeader(call) {
  const init = fetchMock.mock.calls[call][1]
  return init.headers.Authorization
}

describe('request', () => {
  it('unwraps ApiResponse.data and sends the bearer token', async () => {
    fetchMock.mockResolvedValueOnce(ok({ id: 'm1' }))
    await expect(request('/admin/merchants/m1')).resolves.toEqual({ id: 'm1' })
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/admin/merchants/m1')
    expect(authHeader(0)).toBe('Bearer access-1')
  })

  it('returns undefined for 204 No Content', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }))
    await expect(request('/admin/categories/c1', { method: 'DELETE' })).resolves.toBeUndefined()
  })

  it('throws ApiError with the stable code, details and field errors', async () => {
    fetchMock.mockResolvedValueOnce(fail(400, 'VALIDATION_ERROR', 'Dados inválidos.', { fields: { reason: 'O motivo é obrigatório.' } }))
    const caught = await request('/admin/merchants/m1/status', { method: 'PATCH', body: {} }).then(
      () => null,
      (e) => e,
    )
    expect(caught).toBeInstanceOf(ApiError)
    expect(caught.code).toBe('VALIDATION_ERROR')
    expect(caught.status).toBe(400)
    expect(caught.message).toBe('Dados inválidos.')
    expect(caught.fieldErrors).toEqual({ reason: 'O motivo é obrigatório.' })
  })

  it('maps a network failure to NETWORK_ERROR', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await expect(request('/admin/orders')).rejects.toMatchObject({ code: 'NETWORK_ERROR', status: 0 })
  })

  it('refreshes once for concurrent 401s, stores the rotated pair and replays both calls', async () => {
    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input)
      const auth = (init?.headers ?? {}).Authorization
      if (url.endsWith('/auth/refresh')) {
        return ok({ accessToken: 'access-2', refreshToken: 'refresh-2', expiresIn: 900, user })
      }
      return auth === 'Bearer access-2' ? ok({ url }) : fail(401, 'UNAUTHENTICATED')
    })

    const [a, b] = await Promise.all([request('/admin/a'), request('/admin/b')])
    expect(a.url).toBe('/api/v1/admin/a')
    expect(b.url).toBe('/api/v1/admin/b')
    const refreshCalls = fetchMock.mock.calls.filter(([u]) => String(u).endsWith('/auth/refresh'))
    expect(refreshCalls).toHaveLength(1)
    expect(JSON.parse(String(refreshCalls[0][1].body))).toEqual({ refreshToken: 'refresh-1' })
    expect(getSession()?.accessToken).toBe('access-2')
    expect(getSession()?.refreshToken).toBe('refresh-2')
  })

  it('ends the session when the refresh token is rejected', async () => {
    fetchMock.mockImplementation(async (input) =>
      String(input).endsWith('/auth/refresh') ? fail(401, 'UNAUTHENTICATED') : fail(401, 'UNAUTHENTICATED'),
    )
    await expect(request('/admin/a')).rejects.toMatchObject({ code: 'UNAUTHENTICATED', status: 401 })
    expect(getSession()).toBeNull()
  })

  it('keeps the session when the refresh call fails for network reasons', async () => {
    fetchMock.mockImplementation(async (input) => {
      if (String(input).endsWith('/auth/refresh')) throw new TypeError('offline')
      return fail(401, 'UNAUTHENTICATED')
    })
    await expect(request('/admin/a')).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
    expect(getSession()?.refreshToken).toBe('refresh-1')
  })

  it('keeps the session rotated by another tab when its own stale refresh token is rejected', async () => {
    fetchMock.mockImplementation(async (input, init) => {
      if (String(input).endsWith('/auth/refresh')) {
        // Meanwhile another tab rotated the pair (delivered here through the storage event).
        setSession({ accessToken: 'access-3', refreshToken: 'refresh-3', user })
        return fail(401, 'UNAUTHENTICATED')
      }
      const auth = (init?.headers ?? {}).Authorization
      return auth === 'Bearer access-3' ? ok({ done: true }) : fail(401, 'UNAUTHENTICATED')
    })
    await expect(request('/admin/a')).resolves.toEqual({ done: true })
    expect(getSession()?.refreshToken).toBe('refresh-3')
  })

  it('retries with a token another tab already refreshed instead of rotating again', async () => {
    fetchMock.mockImplementation(async (_input, init) => {
      const auth = (init?.headers ?? {}).Authorization
      if (auth === 'Bearer access-1') {
        setSession({ accessToken: 'access-3', refreshToken: 'refresh-3', user })
        return fail(401, 'UNAUTHENTICATED')
      }
      return ok({ done: true })
    })
    await expect(request('/admin/a')).resolves.toEqual({ done: true })
    expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith('/auth/refresh'))).toBe(false)
  })

  it('notifies the password-change handler on 403 PASSWORD_CHANGE_REQUIRED', async () => {
    const handler = vi.fn()
    setPasswordChangeHandler(handler)
    fetchMock.mockResolvedValueOnce(fail(403, 'FORBIDDEN', 'Altere a palavra-passe.', { reason: 'PASSWORD_CHANGE_REQUIRED' }))
    await expect(request('/admin/a')).rejects.toBeInstanceOf(ApiError)
    expect(handler).toHaveBeenCalledOnce()
    setPasswordChangeHandler(() => {})
  })

  it('does not attach the token to public calls', async () => {
    fetchMock.mockResolvedValueOnce(ok({}))
    await request('/auth/login', { method: 'POST', auth: false, body: {} })
    expect(authHeader(0)).toBeUndefined()
  })
})

describe('buildUrl', () => {
  it('drops empty query values and encodes the rest', () => {
    expect(buildUrl('/admin/orders', { q: 'LDC 1', status: '', page: 0, size: undefined, flag: false })).toBe(
      '/api/v1/admin/orders?q=LDC+1&page=0&flag=false',
    )
  })

  it('resolves root paths for the legacy /clients endpoints', () => {
    expect(buildUrl('/clients', { page: 1 }, true)).toBe('/clients?page=1')
  })

  it('forwards query parameters on api.put and api.delete', async () => {
    fetchMock.mockResolvedValueOnce(ok({ id: 'c1' }))
    await api.put('/admin/campaigns/c1/sections', [], { version: 4 })
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/admin/campaigns/c1/sections?version=4')

    fetchMock.mockResolvedValueOnce(ok({ key: 'ldc.delivery.pool-radius-km' }))
    await api.delete('/admin/settings/ldc.delivery.pool-radius-km', { reason: 'reset' })
    expect(fetchMock.mock.calls[1][0]).toBe('/api/v1/admin/settings/ldc.delivery.pool-radius-km?reason=reset')
  })
})

describe('pushCampaignsApi.createAndSend', () => {
  it('creates a draft with sendImmediately=false and then posts /send so the transaction commits first', async () => {
    fetchMock
      .mockResolvedValueOnce(ok({ id: 'camp-1', status: 'DRAFT' }))
      .mockResolvedValueOnce(ok({ id: 'camp-1', status: 'SENT' }))

    const res = await pushCampaignsApi.createAndSend({
      title: 'Promo',
      body: 'Tudo com desconto',
      targetAudience: 'ALL_BUYERS',
      sendImmediately: true,
    })

    expect(res).toEqual({ id: 'camp-1', status: 'SENT' })
    expect(fetchMock.mock.calls).toHaveLength(2)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/admin/notifications/campaigns')
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body))).toMatchObject({
      title: 'Promo',
      sendImmediately: false,
    })
    expect(fetchMock.mock.calls[1][0]).toBe('/api/v1/admin/notifications/campaigns/camp-1/send')
  })
})

describe('devicesApi', () => {
  it('registers an ADMIN_WEB FCM device via POST /api/v1/me/devices', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }))

    const payload = {
      fcmToken: 'fcm-token-123',
      app: 'ADMIN_WEB',
      platform: 'WEB',
      appVersion: 1,
      timezone: 'Africa/Luanda',
    }
    await expect(devicesApi.register(payload)).resolves.toBeUndefined()

    expect(fetchMock.mock.calls).toHaveLength(1)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/me/devices')
    expect(fetchMock.mock.calls[0][1].method).toBe('POST')
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body))).toEqual(payload)
  })

  it('unregisters a device via DELETE /api/v1/me/devices/{encodedToken}', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }))

    await expect(devicesApi.unregister('token:with/special?chars=1')).resolves.toBeUndefined()

    expect(fetchMock.mock.calls).toHaveLength(1)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/me/devices/token%3Awith%2Fspecial%3Fchars%3D1')
    expect(fetchMock.mock.calls[0][1].method).toBe('DELETE')
  })
})
