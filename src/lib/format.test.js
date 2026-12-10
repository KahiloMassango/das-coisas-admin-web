import { describe, expect, it } from 'vitest'
import {
  businessDateToInstant,
  formatDate,
  formatDuration,
  formatIban,
  formatMoney,
  formatPercent,
  instantToLocalInput,
  isValidAngolanIban,
  localInputToInstant,
  normalizeIban,
  sumMoney,
} from './format'
import { statusLabel, weekdayLabel } from './labels'

describe('money', () => {
  it('formats backend money strings as Kwanza with pt-AO separators', () => {
    expect(formatMoney('12500.00')).toMatch(/^12\s500,00 Kz$/u)
    expect(formatMoney('0.50')).toBe('0,50 Kz')
    expect(formatMoney(null)).toBe('—')
    expect(formatMoney('abc')).toBe('—')
  })
})

describe('Africa/Luanda time (UTC+01:00)', () => {
  it('converts a datetime-local value typed in Luanda time to a UTC instant', () => {
    expect(localInputToInstant('2026-11-29T10:00')).toBe('2026-11-29T09:00:00.000Z')
    expect(localInputToInstant('')).toBeNull()
  })

  it('shows a UTC instant as Luanda wall time in datetime-local inputs', () => {
    expect(instantToLocalInput('2026-11-29T23:30:00Z')).toBe('2026-11-30T00:30')
  })

  it('round-trips', () => {
    const iso = '2026-12-24T18:45:00.000Z'
    expect(localInputToInstant(instantToLocalInput(iso))).toBe(iso)
  })

  it('maps business dates to the start / end of the Luanda day', () => {
    expect(businessDateToInstant('2026-11-29')).toBe('2026-11-28T23:00:00.000Z')
    expect(businessDateToInstant('2026-11-29', true)).toBe('2026-11-29T22:59:59.000Z')
  })

  it('formats plain business dates without shifting them', () => {
    expect(formatDate('2026-11-29')).toBe('29/11/2026')
  })
})

describe('durations and rates', () => {
  it('formats durations', () => {
    expect(formatDuration(45)).toBe('45 s')
    expect(formatDuration(720)).toBe('12 min')
    expect(formatDuration(3900)).toBe('1 h 05 min')
    expect(formatDuration(null)).toBe('—')
  })

  it('formats fractions as percentages', () => {
    expect(formatPercent(0.123)).toBe('12,3 %')
    expect(formatPercent('0.1000', 2)).toBe('10 %')
  })
})

describe('labels', () => {
  it('falls back to the raw code for unknown enum values (spec 6)', () => {
    expect(statusLabel('delivery', 'TELEPORTED')).toEqual(['TELEPORTED', 'secondary'])
    expect(statusLabel('merchant', 'PENDING')[0]).toBe('Pendente')
  })

  it('uses ISO weekdays (1 = Monday)', () => {
    expect(weekdayLabel(1)).toBe('Segunda')
    expect(weekdayLabel(7)).toBe('Domingo')
  })
})

describe('Angolan IBAN & money summation', () => {
  it('normalizes and formats Angolan IBANs in groups of 4', () => {
    expect(normalizeIban('ao06 0006 0000 1234 5678 9012 3')).toBe('AO06000600001234567890123')
    expect(formatIban('ao06000600001234567890123')).toBe('AO06 0006 0000 1234 5678 9012 3')
    expect(formatIban(null)).toBe('—')
  })

  it('validates AO06 + 21 digits', () => {
    expect(isValidAngolanIban('AO06 0006 0000 1234 5678 9012 3')).toBe(true)
    expect(isValidAngolanIban('AO06123')).toBe(false)
    expect(isValidAngolanIban('PT50000201231234567890154')).toBe(false)
  })

  it('sums money strings in integer cents without float drift', () => {
    expect(sumMoney(['100.10', '200.20', '0.30'])).toBe('300.60')
    expect(sumMoney([])).toBe('0.00')
  })
})
