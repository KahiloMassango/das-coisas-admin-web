import { describe, expect, it } from 'vitest'
import { effectiveRows, rate, sameForBothGroups } from './experiment'

const row = (sectionType, title = '') => ({ sectionType, title })

describe('experiment sections', () => {
  it('falls back to "Todas" when a group has no rows', () => {
    const draft = { ALL: [row('TRENDING')], CONTROL: [], VARIANT_B: [row('CATEGORIES')] }
    expect(effectiveRows(draft, 'CONTROL')).toBe(draft.ALL)
    expect(effectiveRows(draft, 'VARIANT_B')).toBe(draft.VARIANT_B)
  })

  it('detects groups that would see the same page', () => {
    const ALL = [row('TRENDING'), row('CATEGORIES')]
    expect(sameForBothGroups({ ALL, CONTROL: [], VARIANT_B: [] })).toBe(true)
    expect(sameForBothGroups({ ALL, CONTROL: [], VARIANT_B: [row('TRENDING', ' '), row('CATEGORIES')] })).toBe(true)
    expect(sameForBothGroups({ ALL, CONTROL: [], VARIANT_B: [row('CATEGORIES'), row('TRENDING')] })).toBe(false)
    expect(sameForBothGroups({ ALL, CONTROL: [], VARIANT_B: [row('TRENDING', 'Em alta'), row('CATEGORIES')] })).toBe(false)
  })
})

describe('rate', () => {
  it('has no value without people', () => {
    expect(rate(0, 0)).toBeNull()
    expect(rate(5, 20)).toBe(0.25)
  })
})
