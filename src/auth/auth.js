import { computed, ref } from 'vue'
import { ApiError, setPasswordChangeHandler } from '../api/client'
import { authApi } from '../api/endpoints'
import { getSession, isAdmin, sessionFromAuth, setSession, subscribeSession } from '../api/session'
import { unregisterPushDevice } from '../lib/firebaseNotifications'

const session = ref(getSession())
let queryClientRef = null

subscribeSession((s) => {
  session.value = s
})

// The backend blocks every call with 403 { reason: PASSWORD_CHANGE_REQUIRED } until the password is changed.
setPasswordChangeHandler(() => {
  const s = getSession()
  if (s && !s.user.mustChangePassword) setSession({ ...s, user: { ...s.user, mustChangePassword: true } })
})

export function initAuth(queryClient) {
  queryClientRef = queryClient
}

const user = computed(() => session.value?.user ?? null)

async function login(phoneNumber, password) {
  const auth = await authApi.login(phoneNumber, password)
  if (!isAdmin(auth.user)) {
    throw new ApiError('FORBIDDEN', 403, 'Esta conta não tem acesso ao backoffice.')
  }
  setSession(sessionFromAuth(auth))
  return auth.user
}

async function logout() {
  const s = getSession()
  if (s) {
    try {
      await unregisterPushDevice()
    } catch {
      // Never block logout if push device cleanup fails.
    }
    try {
      await authApi.logout(s.refreshToken)
    } catch {
      // The session is cleared locally regardless.
    }
  }
  setSession(null)
  queryClientRef?.clear()
}

function passwordChanged() {
  const s = getSession()
  if (s) setSession({ ...s, user: { ...s.user, mustChangePassword: false } })
}

export function useAuth() {
  return { session, user, login, logout, passwordChanged }
}
