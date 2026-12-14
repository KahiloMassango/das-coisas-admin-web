import { afterEach, describe, expect, it, vi } from 'vitest'
import { devicesApi } from '../api/endpoints'
import {
  buildDevicePayload,
  isFirebaseConfigured,
  sanitizeDeepLink,
  toneForPushKind,
  unregisterPushDevice,
  usePushNotifications,
} from './firebaseNotifications'

describe('isFirebaseConfigured', () => {
  const validEnv = {
    VITE_FIREBASE_API_KEY: 'api-key',
    VITE_FIREBASE_PROJECT_ID: 'project-id',
    VITE_FIREBASE_MESSAGING_SENDER_ID: '123456',
    VITE_FIREBASE_APP_ID: '1:123456:web:abc',
    VITE_FIREBASE_VAPID_KEY: 'vapid-key',
  }

  it('returns true when all required Firebase keys are non-empty', () => {
    expect(isFirebaseConfigured(validEnv)).toBe(true)
  })

  it('returns false when any required key is missing or blank', () => {
    expect(isFirebaseConfigured({})).toBe(false)
    expect(isFirebaseConfigured({ ...validEnv, VITE_FIREBASE_VAPID_KEY: '   ' })).toBe(false)
    expect(isFirebaseConfigured({ ...validEnv, VITE_FIREBASE_API_KEY: '' })).toBe(false)
  })
})

describe('buildDevicePayload', () => {
  it('builds the ADMIN_WEB / WEB device registration payload', () => {
    expect(buildDevicePayload('tok-1', 'Africa/Luanda')).toEqual({
      fcmToken: 'tok-1',
      app: 'ADMIN_WEB',
      platform: 'WEB',
      appVersion: 1,
      timezone: 'Africa/Luanda',
    })
  })

  it('falls back to a resolved timezone when none is passed', () => {
    const payload = buildDevicePayload('tok-2')
    expect(payload.app).toBe('ADMIN_WEB')
    expect(payload.platform).toBe('WEB')
    expect(payload.appVersion).toBe(1)
    expect(typeof payload.timezone).toBe('string')
    expect(payload.timezone.length).toBeGreaterThan(0)
  })
})

describe('toneForPushKind', () => {
  it('maps alert kinds to expected toast tones', () => {
    expect(toneForPushKind('CODE_LOCKED')).toBe('danger')
    expect(toneForPushKind('DELIVERY_FAILED')).toBe('danger')
    expect(toneForPushKind('REFUND_FAILED')).toBe('danger')
    expect(toneForPushKind('UNCLAIMED_DELIVERY')).toBe('warning')
    expect(toneForPushKind('REFUND_MANUAL_REQUIRED')).toBe('warning')
    expect(toneForPushKind('OTHER')).toBe('info')
    expect(toneForPushKind(undefined)).toBe('info')
    expect(toneForPushKind(undefined, 'ADMIN_ALERT')).toBe('warning')
    expect(toneForPushKind(undefined, 'MERCHANT_NEW_ORDER')).toBe('info')
  })
})

describe('sanitizeDeepLink', () => {
  it('keeps relative app paths and rejects external or protocol-relative URLs', () => {
    expect(sanitizeDeepLink('/deliveries/123')).toBe('/deliveries/123')
    expect(sanitizeDeepLink(' /orders/1 ')).toBe('/orders/1')
    expect(sanitizeDeepLink('https://evil.example/foo')).toBeNull()
    expect(sanitizeDeepLink('//evil.example/foo')).toBeNull()
    expect(sanitizeDeepLink('javascript:alert(1)')).toBeNull()
    expect(sanitizeDeepLink('')).toBeNull()
    expect(sanitizeDeepLink(null)).toBeNull()
  })
})

describe('unregisterPushDevice', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('calls devicesApi.unregister with stored token and clears storage and state', async () => {
    const store = new Map([['ldc.admin.fcmToken', 'stored-fcm-token']])
    vi.stubGlobal('localStorage', {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
      removeItem: (k) => store.delete(k),
    })
    const unregisterSpy = vi.spyOn(devicesApi, 'unregister').mockResolvedValue(undefined)

    const { token, status } = usePushNotifications()
    token.value = null
    status.value = 'registered'

    await unregisterPushDevice()

    expect(unregisterSpy).toHaveBeenCalledWith('stored-fcm-token')
    expect(store.has('ldc.admin.fcmToken')).toBe(false)
    expect(token.value).toBeNull()
    expect(status.value).toBe('idle')
  })

  it('still clears local state if unregister API call fails', async () => {
    const store = new Map([['ldc.admin.fcmToken', 'stored-fcm-token']])
    vi.stubGlobal('localStorage', {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
      removeItem: (k) => store.delete(k),
    })
    vi.spyOn(devicesApi, 'unregister').mockRejectedValue(new Error('network'))

    const { token, status } = usePushNotifications()
    token.value = 'stored-fcm-token'
    status.value = 'registered'

    await expect(unregisterPushDevice()).resolves.toBeUndefined()
    expect(store.has('ldc.admin.fcmToken')).toBe(false)
    expect(token.value).toBeNull()
    expect(status.value).toBe('idle')
  })
})
