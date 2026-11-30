import type { AuthResponse, AuthUser } from './types'

// Access token (15 min) + refresh token (30 days, rotated on every refresh). Never logged.
export interface Session {
  accessToken: string
  refreshToken: string
  user: AuthUser
}

const STORAGE_KEY = 'ldc-admin-session'
type Listener = (session: Session | null) => void

const memory = new Map<string, string>()
const storage = {
  get(key: string): string | null {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : (memory.get(key) ?? null)
    } catch {
      return memory.get(key) ?? null
    }
  },
  set(key: string, value: string | null) {
    try {
      if (typeof localStorage !== 'undefined') {
        if (value === null) localStorage.removeItem(key)
        else localStorage.setItem(key, value)
        return
      }
    } catch {
      // fall through to memory
    }
    if (value === null) memory.delete(key)
    else memory.set(key, value)
  },
}

function load(): Session | null {
  const raw = storage.get(STORAGE_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Session
    return parsed.accessToken && parsed.refreshToken && parsed.user ? parsed : null
  } catch {
    return null
  }
}

let current: Session | null = load()
const listeners = new Set<Listener>()

export function getSession(): Session | null {
  return current
}

export function setSession(session: Session | null) {
  current = session
  storage.set(STORAGE_KEY, session ? JSON.stringify(session) : null)
  listeners.forEach((l) => l(session))
}

// Another tab logged in, refreshed (rotating the refresh token) or logged out: adopt its session so this
// tab never replays a refresh token that has already been rotated away.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY && e.key !== null) return
    current = load()
    listeners.forEach((l) => l(current))
  })
}

export function sessionFromAuth(auth: AuthResponse): Session {
  return { accessToken: auth.accessToken, refreshToken: auth.refreshToken, user: auth.user }
}

export function subscribeSession(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const ADMIN_ROLES = ['ADMIN', 'SUPER_USER'] as const

export function hasRole(user: AuthUser | null | undefined, role: string): boolean {
  return !!user?.roles?.some((r) => r === role || r === `ROLE_${role}`)
}

export function isAdmin(user: AuthUser | null | undefined): boolean {
  return ADMIN_ROLES.some((r) => hasRole(user, r))
}
