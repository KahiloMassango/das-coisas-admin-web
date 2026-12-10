import { luandaToday } from './format'

export const PRESETS = [
  { days: 1, label: 'Hoje' },
  { days: 7, label: '7 dias' },
  { days: 30, label: '30 dias' },
  { days: 90, label: '90 dias' },
]

/** Business dates in Africa/Luanda, both inclusive (backend default: last 30 days, decision #136). */
export function presetRange(days) {
  return { from: luandaToday(-(days - 1)), to: luandaToday() }
}

export function rangeFromParams(from, to) {
  return from && to ? { from, to } : presetRange(30)
}
