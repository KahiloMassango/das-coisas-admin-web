import { afterEach, describe, expect, it, vi } from 'vitest'
import { merchantsApi, storefrontApi } from '../../api/endpoints'
import { TARGETS, productCover, productPhotos } from './targets'

const general = { url: 'general.webp', attributeValueId: null, variantId: null }
const black = { url: 'black.webp', attributeValueId: 'black', variantId: null }
const white = { url: 'white.webp', attributeValueId: 'white', variantId: null }

afterEach(() => vi.restoreAllMocks())

describe('product image', () => {
  it('is read from the product detail (images[].url)', async () => {
    vi.spyOn(storefrontApi, 'product').mockResolvedValue({
      id: 'p1',
      name: 'Ténis',
      merchant: { storeName: 'Loja X' },
      images: [general],
      variants: [],
    })
    await expect(TARGETS.product.get('p1')).resolves.toMatchObject({ title: 'Ténis', image: 'general.webp' })
  })

  it('prefers the primary variant, then a general image, then the first', () => {
    const variants = [
      { id: 'v1', isPrimary: false, attributeValueIds: ['black'] },
      { id: 'v2', isPrimary: true, attributeValueIds: ['white'] },
    ]
    expect(productCover({ images: [general, black, white], variants })).toBe('white.webp')
    expect(productCover({ images: [black, general], variants })).toBe('general.webp')
    expect(productCover({ images: [black], variants })).toBe('black.webp')
    expect(productCover({ images: [], variants })).toBeUndefined()
  })

  it('lists every photo once, cover first', () => {
    const variants = [{ id: 'v1', isPrimary: true, attributeValueIds: ['white'] }]
    expect(productPhotos({ images: [general, black, white, black], variants })).toEqual([
      'white.webp',
      'general.webp',
      'black.webp',
    ])
    expect(productPhotos({ images: [], variants })).toEqual([])
  })
})

it('shows the store logo in search results', async () => {
  vi.spyOn(merchantsApi, 'list').mockResolvedValue({
    items: [{ id: 'm1', storeName: 'Casa Luanda', logoUrl: 'logo.webp', status: 'APPROVED' }],
  })
  await expect(TARGETS.merchant.search('casa')).resolves.toMatchObject([{ title: 'Casa Luanda', image: 'logo.webp' }])
})
