import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { ApiError, setPasswordChangeHandler } from '../api/client'
import { authApi } from '../api/endpoints'
import { getSession, isAdmin, sessionFromAuth, setSession, subscribeSession, type Session } from '../api/session'
import { AuthContext, useAuth, type AuthContextValue } from './context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [session, setLocal] = useState<Session | null>(() => getSession())

  useEffect(() => subscribeSession(setLocal), [])

  // The backend blocks every call with 403 { reason: PASSWORD_CHANGE_REQUIRED } until the password is changed.
  useEffect(() => {
    setPasswordChangeHandler(() => {
      const s = getSession()
      if (s && !s.user.mustChangePassword) setSession({ ...s, user: { ...s.user, mustChangePassword: true } })
    })
  }, [])

  const login = useCallback(async (phoneNumber: string, password: string) => {
    const auth = await authApi.login(phoneNumber, password)
    if (!isAdmin(auth.user)) {
      throw new ApiError('FORBIDDEN', 403, 'Esta conta não tem acesso ao backoffice.')
    }
    setSession(sessionFromAuth(auth))
    return auth.user
  }, [])

  const logout = useCallback(async () => {
    const s = getSession()
    if (s) {
      try {
        await authApi.logout(s.refreshToken)
      } catch {
        // The session is cleared locally regardless.
      }
    }
    setSession(null)
    queryClient.clear()
  }, [queryClient])

  const passwordChanged = useCallback(() => {
    const s = getSession()
    if (s) setSession({ ...s, user: { ...s.user, mustChangePassword: false } })
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ user: session?.user ?? null, login, logout, passwordChanged }),
    [session, login, logout, passwordChanged],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/** Route guard: signed-in admin; forces the password change before anything else. */
export function RequireAuth() {
  const { user } = useAuth()
  const location = useLocation()
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (user.mustChangePassword && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />
  }
  return <Outlet />
}
