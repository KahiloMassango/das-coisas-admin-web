import { categoriesApi, merchantsApi, storefrontApi } from '../../api/endpoints'
import { formatMoney } from '../../lib/format'

const byOrder = (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)

export function flattenCategories(nodes, parents = []) {
  return [...nodes].sort(byOrder).flatMap((n) => [
    { id: n.id, title: n.name, subtitle: parents.join(' › '), isActive: n.isActive, image: n.iconUrl },
    ...flattenCategories(n.children ?? [], [...parents, n.name]),
  ])
}

const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

const merchantTarget = (m) => ({
  id: m.id,
  title: m.storeName,
  subtitle: '',
  image: m.logoUrl,
  isActive: m.status === 'APPROVED',
})

/** Same cover the search results show: the primary variant's image, then a general one, then the first. */
export function productCover({ images = [], variants = [] }) {
  const primary = variants.find((v) => v.isPrimary) ?? variants[0]
  const cover =
    images.find(
      (i) =>
        primary && (i.variantId === primary.id || (i.attributeValueId && primary.attributeValueIds?.includes(i.attributeValueId))),
    ) ??
    images.find((i) => !i.variantId && !i.attributeValueId) ??
    images[0]
  return cover?.url
}

/** Every photo of the product once, cover first. */
export function productPhotos(product) {
  const urls = [productCover(product), ...(product.images ?? []).map((i) => i.url)]
  return [...new Set(urls.filter(Boolean))]
}

/** How each kind of destination is searched and how a stored id is turned back into a name. */
export const TARGETS = {
  product: {
    placeholder: 'Nome do produto…',
    minChars: 2,
    inactiveNote: 'Produto inexistente ou indisponível na loja.',
    async search(q) {
      const res = await storefrontApi.searchProducts(q)
      return res.results.items.map((p) => ({
        id: p.id,
        title: p.name,
        subtitle: [formatMoney(p.price), p.merchant?.storeName].filter(Boolean).join(' · '),
        image: p.imageUrl,
        isActive: true,
      }))
    },
    async get(id) {
      const p = await storefrontApi.product(id)
      return {
        id: p.id,
        title: p.name,
        subtitle: p.merchant?.storeName ?? '',
        image: productCover(p),
        images: productPhotos(p),
        isActive: true,
      }
    },
  },
  merchant: {
    placeholder: 'Nome da loja…',
    minChars: 0,
    inactiveNote: 'Esta loja não está aprovada, por isso não abre na app.',
    async search(q) {
      const res = await merchantsApi.list({ status: 'APPROVED', q, size: 8 })
      return res.items.map(merchantTarget)
    },
    async get(id) {
      return merchantTarget(await merchantsApi.get(id))
    },
  },
  category: {
    placeholder: 'Filtrar categorias…',
    minChars: 0,
    inactiveNote: 'Esta categoria está inactiva.',
    async search(q) {
      const all = flattenCategories(await categoriesApi.tree()).filter((c) => c.isActive)
      return all.filter((c) => fold(`${c.subtitle} ${c.title}`).includes(fold(q)))
    },
    async get(id) {
      return flattenCategories(await categoriesApi.tree()).find((c) => c.id === id) ?? null
    },
  },
}
