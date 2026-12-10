import { getSession, sessionFromAuth, setSession } from './session'
import type { ApiEnvelope, ApiErrorBody, AuthResponse } from './types'

export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL || '/api/v1'

/** Error raised for every non-successful call. `code` is the stable backend code (spec 15). */
export class ApiError extends Error {
  readonly code: string
  readonly status: number
  readonly details: Record<string, unknown>

  constructor(code: string, status: number, message: string, details?: Record<string, unknown> | null) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.details = details ?? {}
  }

  /** `VALIDATION_ERROR.details.fields` as a flat map. */
  get fieldErrors(): Record<string, string> {
    const fields = this.details.fields
    if (!fields || typeof fields !== 'object') return {}
    return Object.fromEntries(Object.entries(fields as Record<string, unknown>).map(([k, v]) => [k, String(v)]))
  }

  get isPasswordChangeRequired(): boolean {
    return this.status === 403 && this.details.reason === 'PASSWORD_CHANGE_REQUIRED'
  }
}

export type QueryValue = string | number | boolean | null | undefined
export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  query?: Record<string, QueryValue>
  body?: unknown
  /** Attach the bearer token and refresh it on 401. Default true. */
  auth?: boolean
  /** Path is relative to the server root instead of the API base (legacy `/clients` endpoints). */
  root?: boolean
  signal?: AbortSignal
}

type PasswordChangeHandler = () => void
let onPasswordChangeRequired: PasswordChangeHandler = () => {}
export function setPasswordChangeHandler(handler: PasswordChangeHandler) {
  onPasswordChangeRequired = handler
}

/** Server root derived from the API base ("/api/v1" → "", "https://h/api/v1" → "https://h"). */
export const SERVER_ROOT: string = API_BASE_URL.replace(/\/api\/v\d+\/?$/, '')

export function buildUrl(path: string, query?: Record<string, QueryValue>, root = false): string {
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

async function send(path: string, opts: RequestOptions, token: string | null): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json', 'Accept-Language': 'pt-AO' }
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

async function parse<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T
  const text = await res.text()
  let envelope: ApiEnvelope<T> | null = null
  if (text) {
    try {
      envelope = JSON.parse(text) as ApiEnvelope<T>
    } catch {
      envelope = null
    }
  }
  if (res.ok && envelope && envelope.success !== false) return envelope.data
  if (res.ok && !text) return undefined as T
  const error: ApiErrorBody | null = envelope?.error ?? null
  throw new ApiError(
    error?.code ?? (res.status === 401 ? 'UNAUTHENTICATED' : 'INTERNAL_ERROR'),
    res.status,
    error?.message ?? `Erro inesperado (${res.status}).`,
    error?.details ?? null,
  )
}

// Single-flight refresh: concurrent 401s share one POST /auth/refresh (refresh tokens rotate).
let refreshing: Promise<string | null> | null = null

async function refreshAccessToken(): Promise<string | null> {
  const session = getSession()
  if (!session) return null
  if (!refreshing) {
    const usedRefreshToken = session.refreshToken
    refreshing = (async () => {
      try {
        const res = await send('/auth/refresh', { method: 'POST', body: { refreshToken: usedRefreshToken } }, null)
        const auth = await parse<AuthResponse>(res)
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

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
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
    return await parse<T>(res)
  } catch (err) {
    if (err instanceof ApiError && err.isPasswordChangeRequired) onPasswordChangeRequired()
    throw err
  }
}

export const api = {
  get: <T>(path: string, query?: Record<string, QueryValue>, signal?: AbortSignal) =>
    request<T>(path, { query, signal }),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body }),
  put: <T>(path: string, body?: unknown, query?: Record<string, QueryValue>) =>
    request<T>(path, { method: 'PUT', body, query }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body }),
  delete: <T>(path: string, query?: Record<string, QueryValue>) => request<T>(path, { method: 'DELETE', query }),
}
