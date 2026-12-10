// Formatting helpers. Business time zone is Africa/Luanda (UTC+01:00, no DST), spec 1.4.
export const BUSINESS_TZ = 'Africa/Luanda'
const LOCALE = 'pt-AO'

const moneyFmt = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const intFmt = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 })
const dateTimeFmt = new Intl.DateTimeFormat(LOCALE, {
  timeZone: BUSINESS_TZ,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})
const dateFmt = new Intl.DateTimeFormat(LOCALE, { timeZone: BUSINESS_TZ, day: '2-digit', month: '2-digit', year: 'numeric' })

export function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

/** "12500.00" → "12 500,00 Kz". */
export function formatMoney(value: unknown, empty = '—'): string {
  const n = toNumber(value)
  return n === null ? empty : `${moneyFmt.format(n)} Kz`
}

export function formatInt(value: unknown, empty = '—'): string {
  const n = toNumber(value)
  return n === null ? empty : intFmt.format(n)
}

/** Fraction (0.123) → "12,3 %". */
export function formatPercent(fraction: unknown, digits = 1, empty = '—'): string {
  const n = toNumber(fraction)
  if (n === null) return empty
  return `${new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 0, maximumFractionDigits: digits }).format(n * 100)} %`
}

export function formatDateTime(iso: string | null | undefined, empty = '—'): string {
  if (!iso) return empty
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? empty : dateTimeFmt.format(d)
}

export function formatDate(iso: string | null | undefined, empty = '—'): string {
  if (!iso) return empty
  // Plain dates ("2026-11-29") are business dates: format without shifting time zones.
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (m) return `${m[3]}/${m[2]}/${m[1]}`
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? empty : dateFmt.format(d)
}

export function formatDistance(meters: number | null | undefined): string {
  if (meters === null || meters === undefined) return '—'
  if (meters < 1000) return `${meters} m`
  return `${new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 }).format(meters / 1000)} km`
}

/** Seconds → "45 s", "12 min", "1 h 05 min". */
export function formatDuration(seconds: number | null | undefined, empty = '—'): string {
  if (seconds === null || seconds === undefined) return empty
  if (seconds < 60) return `${Math.round(seconds)} s`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${h} h ${String(m).padStart(2, '0')} min`
}

function luandaParts(date: Date): Record<string, string> {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: BUSINESS_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  return Object.fromEntries(parts.map((p) => [p.type, p.value]))
}

/** Today in Africa/Luanda as "YYYY-MM-DD". */
export function luandaToday(offsetDays = 0): string {
  const p = luandaParts(new Date(Date.now() + offsetDays * 86_400_000))
  return `${p.year}-${p.month}-${p.day}`
}

/** ISO instant → value for <input type="datetime-local">, expressed in Africa/Luanda time. */
export function instantToLocalInput(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const p = luandaParts(d)
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}

/** <input type="datetime-local"> value interpreted as Africa/Luanda time → ISO instant (UTC). */
export function localInputToInstant(value: string | null | undefined): string | null {
  if (!value) return null
  const normalized = value.length === 16 ? `${value}:00` : value
  const d = new Date(`${normalized}+01:00`)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

/** "YYYY-MM-DD" business date → ISO instant at 00:00 Africa/Luanda (optionally end of day). */
export function businessDateToInstant(date: string, endOfDay = false): string | null {
  if (!date) return null
  return localInputToInstant(`${date}T${endOfDay ? '23:59:59' : '00:00:00'}`)
}

export function fullName(first?: string | null, last?: string | null): string {
  return [first, last].filter(Boolean).join(' ') || '—'
}

export function shortId(id: string | null | undefined): string {
  return id ? id.slice(0, 8) : '—'
}

/** Strip spaces and uppercase an IBAN string. */
export function normalizeIban(value: string): string {
  return value.replace(/\s+/g, '').toUpperCase()
}

/** Format an Angolan IBAN in groups of 4 characters (e.g. "AO06 0006 0000 ..."). */
export function formatIban(value: string | null | undefined, empty = '—'): string {
  if (!value || !value.trim()) return empty
  return normalizeIban(value).replace(/(.{4})/g, '$1 ').trim()
}

/** Validate Angolan IBAN format: AO06 + 21 digits. */
export function isValidAngolanIban(value: string): boolean {
  return /^AO06\d{21}$/.test(normalizeIban(value))
}

/** Sum money strings in integer cents (never floats for money, spec 1.3). */
export function sumMoney(values: string[]): string {
  const cents = values.reduce((acc, v) => acc + Math.round((toNumber(v) ?? 0) * 100), 0)
  return (cents / 100).toFixed(2)
}
