import { getSession, sessionFromAuth, setSession } from './session'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

/** Error raised for every non-successful call. `code` is the stable backend code (spec 15). */
export class ApiError extends Error {
  constructor(code, status, message, details) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.details = details ?? {}
  }

  /** `VALIDATION_ERROR.details.fields` as a flat map. */
  get fieldErrors() {
    const fields = this.details.fields
    if (!fields || typeof fields !== 'object') return {}
    return Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, String(v)]))
  }

  get isPasswordChangeRequired() {
    return this.status === 403 && this.details.reason === 'PASSWORD_CHANGE_REQUIRED'
  }
}

let onPasswordChangeRequired = () => {}
export function setPasswordChangeHandler(handler) {
  onPasswordChangeRequired = handler
}

/** Server root derived from the API base ("/api/v1" → "", "https://h/api/v1" → "https://h"). */
export const SERVER_ROOT = API_BASE_URL.replace(/\/api\/v\d+\/?$/, '')

export function buildUrl(path, query, root = false) {
  const url = path.startsWith('http') ? path : `${root ? SERVER_ROOT : API_BASE_URL}${path}`
  if (!query) return url
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue
    params.append(key, String(value))
  }
  const qs = params.toString()
  return qs ? `${url}${url.includes('?') ? '&' : '?'}${qs}` : url
}

async function send(path, opts, token) {
  const headers = { Accept: 'application/json', 'Accept-Language': 'pt-AO' }
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  try {
    return await fetch(buildUrl(path, opts.query, opts.root), {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    throw new ApiError('NETWORK_ERROR', 0, 'Não foi possível contactar o servidor. Verifique a ligação.')
  }
}

async function parse(res) {
  if (res.status === 204) return undefined
  const text = await res.text()
  let envelope = null
  if (text) {
    try {
      envelope = JSON.parse(text)
    } catch {
      envelope = null
    }
  }
  if (res.ok && envelope && envelope.success !== false) return envelope.data
  if (res.ok && !text) return undefined
  const error = envelope?.error ?? null
  throw new ApiError(
    error?.code ?? (res.status === 401 ? 'UNAUTHENTICATED' : 'INTERNAL_ERROR'),
    res.status,
    error?.message ?? `Erro inesperado (${res.status}).`,
    error?.details ?? null,
  )
}

// Single-flight refresh: concurrent 401s share one POST /auth/refresh (refresh tokens rotate).
let refreshing = null

async function refreshAccessToken() {
  const session = getSession()
  if (!session) return null
  if (!refreshing) {
    const usedRefreshToken = session.refreshToken
    refreshing = (async () => {
      try {
        const res = await send('/auth/refresh', { method: 'POST', body: { refreshToken: usedRefreshToken } }, null)
        const auth = await parse(res)
        setSession(sessionFromAuth(auth))
        return auth.accessToken
      } catch (err) {
        // Offline: keep the session so the next attempt can refresh.
        if (err instanceof ApiError && err.code === 'NETWORK_ERROR') throw err
        // Another tab rotated the pair while we were waiting: our token was stale, theirs is good.
        const latest = getSession()
        if (latest && latest.refreshToken !== usedRefreshToken) return latest.accessToken
        // Rejected refresh token: end the session.
        setSession(null)
        return null
      } finally {
        refreshing = null
      }
    })()
  }
  return refreshing
}

export async function request(path, opts = {}) {
  const useAuth = opts.auth !== false
  const token = useAuth ? (getSession()?.accessToken ?? null) : null
  let res = await send(path, opts, token)
  if (res.status === 401 && useAuth && getSession()) {
    // Another tab may already have refreshed: retry with its token before rotating again.
    const latest = getSession()?.accessToken ?? null
    const newToken = latest && latest !== token ? latest : await refreshAccessToken()
    if (!newToken) throw new ApiError('UNAUTHENTICATED', 401, 'A sessão expirou. Inicie sessão novamente.')
    res = await send(path, opts, newToken)
  }
  try {
    return await parse(res)
  } catch (err) {
    if (err instanceof ApiError && err.isPasswordChangeRequired) onPasswordChangeRequired()
    throw err
  }
}

export const api = {
  get: (path, query, signal) => request(path, { query, signal }),
  post: (path, body) => request(path, { method: 'POST', body }),
  put: (path, body, query) => request(path, { method: 'PUT', body, query }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  delete: (path, query) => request(path, { method: 'DELETE', query }),
}
