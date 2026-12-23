import { describe, expect, it } from 'vitest'
import { campaignActions, detailsFrom, detailsToRequest, hasEnded, startsLater } from './campaignDetails'

const NOW = Date.parse('2026-12-23T12:00:00Z')

describe('campaignActions', () => {
  it.each([
    ['DRAFT', false, { publish: true, archive: false, reopen: false, remove: true }],
    ['SCHEDULED', false, { publish: false, archive: true, reopen: false, remove: false }],
    ['PUBLISHED', false, { publish: false, archive: true, reopen: false, remove: false }],
    ['PUBLISHED', true, { publish: false, archive: false, reopen: false, remove: false }],
    ['ARCHIVED', false, { publish: false, archive: false, reopen: true, remove: true }],
  ])('%s (default: %s)', (status, isDefault, expected) => {
    expect(campaignActions({ status, isDefault })).toEqual(expected)
  })
})

describe('campaign window', () => {
  const campaign = { isDefault: false, startsAt: '2026-12-24T00:00:00Z', endsAt: '2026-12-26T00:00:00Z' }

  it('distinguishes future, running and ended campaigns', () => {
    expect(startsLater(campaign, NOW)).toBe(true)
    expect(startsLater(campaign, Date.parse(campaign.startsAt))).toBe(false)
    expect(hasEnded(campaign, NOW)).toBe(false)
    expect(hasEnded(campaign, Date.parse(campaign.endsAt))).toBe(true)
  })

  it('ignores dates on default layouts', () => {
    expect(startsLater({ ...campaign, isDefault: true }, NOW)).toBe(false)
    expect(hasEnded({ isDefault: true, startsAt: null, endsAt: null }, NOW)).toBe(false)
  })
})

it('does not send a priority', () => {
  expect(detailsToRequest(detailsFrom({ name: 'Natal', theme: 'CHRISTMAS', priority: 5 }))).not.toHaveProperty('priority')
})
