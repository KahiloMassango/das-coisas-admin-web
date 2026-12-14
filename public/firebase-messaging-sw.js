/* global self, clients */

function parsePushPayload(event) {
  if (!event.data) return {}
  try {
    return event.data.json() ?? {}
  } catch {
    try {
      const text = event.data.text()
      return text ? { notification: { body: text } } : {}
    } catch {
      return {}
    }
  }
}

function sanitizeDeepLink(deepLink) {
  if (typeof deepLink !== 'string') return '/'
  const trimmed = deepLink.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/'
  return trimmed
}

self.addEventListener('push', (event) => {
  const payload = parsePushPayload(event)
  const notification = payload.notification ?? {}
  const data = payload.data ?? {}

  const title = notification.title || data.title || 'Loja das Coisas Admin'
  const body = notification.body || data.body || ''
  const icon = notification.icon || '/favicon.svg'
  const image = notification.image || undefined

  event.waitUntil(
    (async () => {
      const windowClients = await clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const client of windowClients) {
        client.postMessage({ type: 'LDC_PUSH_MESSAGE', payload })
      }

      const hasVisibleClient = windowClients.some(
        (client) => client.focused || client.visibilityState === 'visible',
      )
      if (!hasVisibleClient) {
        await self.registration.showNotification(title, {
          body,
          icon,
          badge: '/favicon.svg',
          image,
          tag: data.notificationId || undefined,
          data,
        })
      }
    })(),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const data = event.notification.data ?? {}
  const deepLink = sanitizeDeepLink(data.deepLink)
  const notificationId = data.notificationId ?? null

  event.waitUntil(
    (async () => {
      const windowClients = await clients.matchAll({ type: 'window', includeUncontrolled: true })
      const matchingClient = windowClients.find((client) => {
        try {
          return new URL(client.url).origin === self.location.origin
        } catch {
          return false
        }
      })

      if (matchingClient) {
        await matchingClient.focus()
        matchingClient.postMessage({
          type: 'LDC_NOTIFICATION_CLICK',
          deepLink,
          notificationId,
        })
        return
      }

      await clients.openWindow(new URL(deepLink, self.location.origin).href)
    })(),
  )
})
