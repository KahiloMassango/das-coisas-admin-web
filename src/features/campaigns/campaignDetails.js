import { ref } from 'vue'
import { ApiError } from '../../api/client'
import { instantToLocalInput, localInputToInstant } from '../../lib/format'
import { sectionLabel, variantLabel } from '../../lib/labels'

export const THEMES = ['DEFAULT', 'FLASH_EVENT', 'SEASONAL', 'BLACK_FRIDAY', 'CHRISTMAS']

/** Spec 9.8: banner deep links must match this pattern (validation error otherwise). */
export const DEEP_LINK_RE = /^ldc:\/\/(product|category|merchant|campaign|search)\/.+/

export function detailsFrom(c) {
  return {
    name: c?.name ?? '',
    theme: c?.theme ?? 'DEFAULT',
    isDefault: c?.isDefault ?? false,
    priority: String(c?.priority ?? 0),
    startsAt: instantToLocalInput(c?.startsAt ?? null),
    endsAt: instantToLocalInput(c?.endsAt ?? null),
  }
}

/** Client checks mirroring the DB constraint: non-default campaigns need starts_at < ends_at. */
export function detailsProblems(v) {
  const out = {}
  if (!v.name.trim()) out.name = 'Obrigatório.'
  const p = Number(v.priority)
  if (!Number.isInteger(p) || p < -1000 || p > 1000) out.priority = 'Inteiro entre −1000 e 1000.'
  if (!v.isDefault) {
    const s = localInputToInstant(v.startsAt)
    const e = localInputToInstant(v.endsAt)
    if (!s) out.startsAt = 'Obrigatória para campanhas não padrão.'
    if (!e) out.endsAt = 'Obrigatória para campanhas não padrão.'
    if (s && e && e <= s) out.endsAt = 'Deve ser posterior ao início.'
  }
  return out
}

export function detailsToRequest(v) {
  return {
    name: v.name.trim(),
    theme: v.theme,
    isDefault: v.isDefault,
    priority: Number(v.priority) || 0,
    startsAt: localInputToInstant(v.startsAt),
    endsAt: localInputToInstant(v.endsAt),
  }
}

export function useDetailsState(initial) {
  const value = ref(initial)
  const touched = ref(false)
  return { value, touched }
}

export function extractCampaignErrors(err) {
  if (err instanceof ApiError && err.code === 'CAMPAIGN_INVALID' && Array.isArray(err.details.errors)) {
    return err.details.errors
  }
  return null
}

export function issueWhere(i) {
  const parts = []
  if (i.variant) parts.push(variantLabel(i.variant))
  if (i.sectionType) parts.push(sectionLabel(i.sectionType))
  if (i.bannerPosition !== null && i.bannerPosition !== undefined) parts.push(`banner #${i.bannerPosition + 1}`)
  return parts.join(' · ')
}
