import { getApps, initializeApp } from 'firebase/app'
import { deleteToken, getMessaging, getToken, isSupported as isMessagingSupported, onMessage } from 'firebase/messaging'
import { ref } from 'vue'
import { devicesApi, notificationsApi } from '../api/endpoints'
import { pushToast } from '../components/ui/toast'

const TOKEN_STORAGE_KEY = 'ldc.admin.fcmToken'
const SW_PATH = '/firebase-messaging-sw.js'
const DEFAULT_TIMEZONE = 'Africa/Luanda'
const DEDUP_WINDOW_MS = 5_000

const REQUIRED_CONFIG_KEYS = ['apiKey', 'projectId', 'messagingSenderId', 'appId', 'vapidKey']

function readEnvString(value) {
  return typeof value === 'string' ? value.trim() : ''
}

export function getFirebaseConfig(env = import.meta.env) {
  const source = env ?? {}
  return {
    apiKey: readEnvString(source.VITE_FIREBASE_API_KEY),
    authDomain: readEnvString(source.VITE_FIREBASE_AUTH_DOMAIN),
    projectId: readEnvString(source.VITE_FIREBASE_PROJECT_ID),
    storageBucket: readEnvString(source.VITE_FIREBASE_STORAGE_BUCKET),
    messagingSenderId: readEnvString(source.VITE_FIREBASE_MESSAGING_SENDER_ID),
    appId: readEnvString(source.VITE_FIREBASE_APP_ID),
    vapidKey: readEnvString(source.VITE_FIREBASE_VAPID_KEY),
  }
}

export function isFirebaseConfigured(env = import.meta.env) {
  const cfg = getFirebaseConfig(env)
  return REQUIRED_CONFIG_KEYS.every((key) => cfg[key].length > 0)
}

function resolveBrowserTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TIMEZONE
  } catch {
    return DEFAULT_TIMEZONE
  }
}

export function buildDevicePayload(fcmToken, timezone) {
  return {
    fcmToken,
    app: 'ADMIN_WEB',
    platform: 'WEB',
    appVersion: 1,
    timezone: readEnvString(timezone) || resolveBrowserTimezone(),
  }
}

export function toneForPushKind(kind, type) {
  if (kind === 'CODE_LOCKED' || kind === 'DELIVERY_FAILED' || kind === 'REFUND_FAILED') return 'danger'
  if (kind === 'UNCLAIMED_DELIVERY' || kind === 'REFUND_MANUAL_REQUIRED') return 'warning'
  if (type === 'ADMIN_ALERT') return 'warning'
  return 'info'
}

export function sanitizeDeepLink(deepLink) {
  if (typeof deepLink !== 'string') return null
  const trimmed = deepLink.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null
  return trimmed
}

function readStoredToken() {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage.getItem(TOKEN_STORAGE_KEY) || null
  } catch {
    return null
  }
}

function writeStoredToken(fcmToken) {
  try {
    if (typeof localStorage === 'undefined') return
    if (fcmToken) localStorage.setItem(TOKEN_STORAGE_KEY, fcmToken)
    else localStorage.removeItem(TOKEN_STORAGE_KEY)
  } catch {
    // Ignore storage quota/privacy-mode errors.
  }
}

function hasBrowserNotificationSupport() {
  return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator
}

const permission = ref(typeof Notification !== 'undefined' ? Notification.permission : 'default')
const status = ref('idle')
const error = ref(null)
const token = ref(readStoredToken())
const isConfigured = ref(isFirebaseConfigured())
const isSupported = ref(hasBrowserNotificationSupport())

let queryClientRef = null
let routerRef = null
let swListenerAttached = false
let messagingInstance = null
let onMessageAttached = false
let registeringPromise = null
const recentMessages = new Map()

function isDuplicateMessage(key) {
  const now = Date.now()
  for (const [k, ts] of recentMessages.entries()) {
    if (now - ts > DEDUP_WINDOW_MS) recentMessages.delete(k)
  }
  if (recentMessages.has(key)) return true
  recentMessages.set(key, now)
  return false
}

function handleIncomingPayload(payload) {
  if (!payload || typeof payload !== 'object') return
  const notification = payload.notification ?? {}
  const data = payload.data ?? {}
  const title = notification.title || data.title || 'Novo alerta'
  const body = notification.body || data.body || ''
  const dedupKey = data.notificationId || payload.fcmMessageId || `${title}|${body}|${data.deepLink || ''}`

  if (isDuplicateMessage(dedupKey)) return

  if (queryClientRef) {
    void queryClientRef.invalidateQueries({ queryKey: ['notifications'] })
  }
  const message = body ? `${title} — ${body}` : title
  pushToast(message, toneForPushKind(data.kind, data.type))
}

async function ensureMessaging() {
  if (!isConfigured.value || !hasBrowserNotificationSupport()) return null
  const supported = await isMessagingSupported().catch(() => false)
  isSupported.value = supported
  if (!supported) return null

  if (!messagingInstance) {
    const cfg = getFirebaseConfig()
    const app = getApps()[0] ?? initializeApp({
      apiKey: cfg.apiKey,
      authDomain: cfg.authDomain || undefined,
      projectId: cfg.projectId,
      storageBucket: cfg.storageBucket || undefined,
      messagingSenderId: cfg.messagingSenderId,
      appId: cfg.appId,
    })
    messagingInstance = getMessaging(app)
  }

  if (!onMessageAttached) {
    onMessage(messagingInstance, (payload) => {
      handleIncomingPayload(payload)
    })
    onMessageAttached = true
  }

  return messagingInstance
}

export function initPushListeners({ queryClient, router } = {}) {
  if (queryClient) queryClientRef = queryClient
  if (router) routerRef = router

  if (!hasBrowserNotificationSupport() || swListenerAttached) return
  swListenerAttached = true

  navigator.serviceWorker.addEventListener('message', (event) => {
    const msg = event.data
    if (!msg || typeof msg !== 'object') return

    if (msg.type === 'LDC_PUSH_MESSAGE') {
      handleIncomingPayload(msg.payload)
    } else if (msg.type === 'LDC_NOTIFICATION_CLICK') {
      void (async () => {
        if (msg.notificationId) {
          try {
            await notificationsApi.markRead(msg.notificationId)
          } catch {
            // Best-effort markRead when opening from OS notification.
          }
        }
        if (queryClientRef) {
          void queryClientRef.invalidateQueries({ queryKey: ['notifications'] })
        }
      })()
      const target = sanitizeDeepLink(msg.deepLink)
      if (target && routerRef) {
        void routerRef.push(target)
      }
    }
  })
}

export async function registerCurrentDevice() {
  if (!isConfigured.value || !hasBrowserNotificationSupport()) return null
  if (typeof Notification === 'undefined') return null
  permission.value = Notification.permission
  if (permission.value !== 'granted') return null

  if (registeringPromise) return registeringPromise

  registeringPromise = (async () => {
    status.value = 'registering'
    error.value = null
    try {
      const messaging = await ensureMessaging()
      if (!messaging) {
        status.value = 'idle'
        return null
      }

      const registration = await navigator.serviceWorker.register(SW_PATH)
      await navigator.serviceWorker.ready

      const { vapidKey } = getFirebaseConfig()
      const fcmToken = await getToken(messaging, {
        vapidKey,
        serviceWorkerRegistration: registration,
      })
      if (!fcmToken) {
        throw new Error('Não foi possível obter o token FCM deste navegador.')
      }

      await devicesApi.register(buildDevicePayload(fcmToken))
      writeStoredToken(fcmToken)
      token.value = fcmToken
      status.value = 'registered'
      return fcmToken
    } catch (err) {
      status.value = 'error'
      error.value = err?.message || 'Não foi possível registar o dispositivo para notificações.'
      return null
    } finally {
      registeringPromise = null
    }
  })()

  return registeringPromise
}

export async function syncPushRegistration() {
  return registerCurrentDevice()
}

export async function enablePushNotifications() {
  if (!isConfigured.value) {
    pushToast('Notificações push Firebase não estão configuradas neste ambiente.', 'warning')
    return false
  }
  if (!hasBrowserNotificationSupport()) {
    isSupported.value = false
    pushToast('Este navegador não suporta notificações push.', 'warning')
    return false
  }

  const result = await Notification.requestPermission()
  permission.value = result

  if (result === 'granted') {
    const fcmToken = await registerCurrentDevice()
    if (fcmToken) {
      pushToast('Notificações push ativadas.', 'success')
      return true
    }
    pushToast(error.value || 'Não foi possível registar o dispositivo para notificações.', 'danger')
    return false
  }

  if (result === 'denied') {
    pushToast('Notificações bloqueadas nas definições do navegador.', 'warning')
  }
  return false
}

export async function unregisterPushDevice() {
  const activeToken = token.value || readStoredToken()
  if (activeToken) {
    try {
      await devicesApi.unregister(activeToken)
    } catch {
      // Best-effort cleanup so logout never stalls.
    }
    if (messagingInstance) {
      try {
        await deleteToken(messagingInstance)
      } catch {
        // Ignore Firebase token deletion failures on sign-out.
      }
    }
  }
  writeStoredToken(null)
  token.value = null
  status.value = 'idle'
  error.value = null
}

export function usePushNotifications() {
  return {
    permission,
    status,
    error,
    token,
    isConfigured,
    isSupported,
    enablePushNotifications,
    syncPushRegistration,
    unregisterPushDevice,
  }
}
