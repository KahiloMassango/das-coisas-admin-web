import { luandaToday } from './format'

export interface DateRange {
  from: string
  to: string
}

export const PRESETS: { days: number; label: string }[] = [
  { days: 1, label: 'Hoje' },
  { days: 7, label: '7 dias' },
  { days: 30, label: '30 dias' },
  { days: 90, label: '90 dias' },
]

/** Business dates in Africa/Luanda, both inclusive (backend default: last 30 days, decision #136). */
export function presetRange(days: number): DateRange {
  return { from: luandaToday(-(days - 1)), to: luandaToday() }
}

export function rangeFromParams(from: string, to: string): DateRange {
  return from && to ? { from, to } : presetRange(30)
}
