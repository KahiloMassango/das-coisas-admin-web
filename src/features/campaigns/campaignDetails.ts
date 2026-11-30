import { useState } from 'react'
import type { CampaignRequest, CampaignTheme } from '../../api/types'
import { instantToLocalInput, localInputToInstant } from '../../lib/format'

export const THEMES: CampaignTheme[] = ['DEFAULT', 'FLASH_EVENT', 'SEASONAL', 'BLACK_FRIDAY', 'CHRISTMAS']

export interface DetailsValue {
  name: string
  theme: CampaignTheme
  isDefault: boolean
  priority: string
  startsAt: string
  endsAt: string
}

export function detailsFrom(c?: Partial<CampaignRequest> | null): DetailsValue {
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
export function detailsProblems(v: DetailsValue): Partial<Record<keyof DetailsValue, string>> {
  const out: Partial<Record<keyof DetailsValue, string>> = {}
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

export function detailsToRequest(v: DetailsValue): CampaignRequest {
  return {
    name: v.name.trim(),
    theme: v.theme,
    isDefault: v.isDefault,
    priority: Number(v.priority) || 0,
    startsAt: localInputToInstant(v.startsAt),
    endsAt: localInputToInstant(v.endsAt),
  }
}

export function useDetailsState(initial: DetailsValue) {
  const [value, setValue] = useState(initial)
  const [touched, setTouched] = useState(false)
  return { value, setValue, touched, setTouched }
}
