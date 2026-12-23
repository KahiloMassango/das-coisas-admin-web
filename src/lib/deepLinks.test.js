import { describe, expect, it } from 'vitest'
import { DEEP_LINK_RE } from '../features/campaigns/campaignDetails'
import { buildDeepLink, isUnreadableByApp, parseDeepLink } from './deepLinks'

describe('deep links', () => {
  it.each([
    ['product', 'p-1'],
    ['category', 'c-1'],
    ['merchant', 'm-1'],
    ['search', 'ténis nike 50%/2'],
  ])('round-trips %s', (type, value) => {
    const link = buildDeepLink(type, value)
    expect(link).toMatch(DEEP_LINK_RE)
    expect(isUnreadableByApp(link)).toBe(false)
    expect(parseDeepLink(link)).toEqual({ type, value })
  })

  it('encodes search text', () => {
    expect(buildDeepLink('search', ' ténis nike ')).toBe('ldc://search/t%C3%A9nis%20nike')
  })

  it('yields an empty link until a target is chosen', () => {
    expect(buildDeepLink('product', '')).toBe('')
    expect(buildDeepLink('search', '  ')).toBe('')
  })

  it('reads links typed by hand and flags those the app cannot open', () => {
    expect(parseDeepLink('ldc://search/ténis nike')).toEqual({ type: 'search', value: 'ténis nike' })
    expect(parseDeepLink('ldc://search/50%')).toEqual({ type: 'search', value: '50%' })
    expect(isUnreadableByApp('ldc://search/ténis nike')).toBe(true)
    expect(isUnreadableByApp('ldc://search/50%')).toBe(true)
    expect(isUnreadableByApp('ldc://search/ofertas')).toBe(false)
  })

  it.each(['', null, 'ldc://cart', 'ldc://product/', 'https://loja.ao/x'])('does not recognise %s', (link) => {
    expect(parseDeepLink(link)).toBeNull()
  })
})
