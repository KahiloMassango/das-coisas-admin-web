/** Deep links understood by the Store App (DeepLinkRouter.kt). */
export const DESTINATIONS = [
  { type: 'product', label: 'Produto', icon: 'bx-package' },
  { type: 'category', label: 'Categoria', icon: 'bx-category' },
  { type: 'merchant', label: 'Loja', icon: 'bx-store' },
  { type: 'search', label: 'Pesquisa', icon: 'bx-search' },
  { type: 'campaign', label: 'Página inicial', icon: 'bx-home' },
]

/** Banners already live on the home page, and `ldc://campaign/…` only opens the home page. */
export const BANNER_DESTINATIONS = ['product', 'category', 'merchant', 'search']
export const MESSAGE_DESTINATIONS = ['product', 'category', 'merchant', 'search', 'campaign']

export const HOME_DEEP_LINK = 'ldc://campaign/home'
export const MAX_DEEP_LINK = 300

function decode(value) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/** `{ type, value }`, or null when the link is not one of DESTINATIONS. */
export function parseDeepLink(link) {
  const m = /^ldc:\/\/(product|category|merchant|campaign|search)\/(.+)$/.exec((link ?? '').trim())
  return m ? { type: m[1], value: decode(m[2]) } : null
}

/** Empty value → empty link, so that required checks fail until a target is chosen. */
export function buildDeepLink(type, value) {
  if (type === 'campaign') return HOME_DEEP_LINK
  const v = (value ?? '').trim()
  return v ? `ldc://${type}/${encodeURIComponent(v)}` : ''
}

/** The app parses links with java.net.URI: raw spaces and similar characters make it fall back to the home page. */
export function isUnreadableByApp(link) {
  return /[\s"<>\\^`{|}]|%(?![0-9a-f]{2})/i.test((link ?? '').trim())
}
