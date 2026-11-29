import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { request } from '../../api/client'
import type { BootstrapSection, HomeBootstrap, ProductCard } from '../../api/types'
import { formatDateTime, formatMoney } from '../../lib/format'
import { sectionLabel, themeLabel, variantLabel } from '../../lib/labels'

interface Thumb {
  name: string
  image: string | null
  price?: string | null
}

function toThumb(x: Record<string, unknown>): Thumb {
  const str = (v: unknown) => (typeof v === 'string' ? v : null)
  return {
    name: str(x.name) ?? str(x.storeName) ?? str((x.product as Record<string, unknown> | undefined)?.name) ?? '—',
    image: str(x.imageUrl) ?? str(x.logoUrl) ?? str(x.coverUrl) ?? null,
    price: str(x.price),
  }
}

/** Pull the first list out of any lazy-section response (array, Cursor/Paged `items`, or first array field). */
function extractItems(data: unknown): Thumb[] {
  const pick = (v: unknown): unknown[] | null => {
    if (Array.isArray(v)) return v
    if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>
      if (Array.isArray(o.items)) return o.items
      for (const value of Object.values(o)) if (Array.isArray(value)) return value
    }
    return null
  }
  return (pick(data) ?? []).filter((x): x is Record<string, unknown> => !!x && typeof x === 'object').map(toThumb)
}

// Lazy endpoints under these paths are public GETs (spec 14.2) and can be loaded from the admin session.
const PUBLIC_PREFIXES = ['/api/v1/products', '/api/v1/merchants', '/api/v1/search', '/api/v1/categories']

function Thumbs({ items }: { items: Thumb[] }) {
  return (
    <div className="ph-thumbs">
      {items.slice(0, 3).map((t, i) => (
        <div key={i} className="ph-thumb">
          <div className="img" style={t.image ? { backgroundImage: `url("${t.image}")` } : undefined} />
          <div className="name">{t.name}</div>
          {t.price && <div className="price">{formatMoney(t.price)}</div>}
        </div>
      ))}
    </div>
  )
}

function Placeholder({ children }: { children: ReactNode }) {
  return <div className="ph-placeholder">{children}</div>
}

function LazySection({ section }: { section: BootstrapSection }) {
  const endpoint = section.endpoint ?? ''
  const isPublic = PUBLIC_PREFIXES.some((p) => endpoint.startsWith(p))
  const q = useQuery({
    queryKey: ['preview-lazy', endpoint],
    queryFn: () => request<unknown>(endpoint, { root: true }),
    enabled: isPublic,
    staleTime: 60_000,
    retry: false,
  })
  if (!isPublic) return <Placeholder>Conteúdo personalizado do utilizador (carregado pela app)</Placeholder>
  if (q.isLoading) return <Placeholder>A carregar…</Placeholder>
  const items = q.data ? extractItems(q.data) : []
  if (q.error || items.length === 0) return <Placeholder>Sem dados de exemplo para {sectionLabel(section.type)}</Placeholder>
  return <Thumbs items={items} />
}

function SectionBody({ section, data }: { section: BootstrapSection; data: HomeBootstrap }) {
  const inline = data.inline ?? {}
  switch (section.type) {
    case 'CAMPAIGN_BANNER': {
      const items = inline.campaignBanner?.items ?? []
      if (items.length === 0) return <Placeholder>Sem banners</Placeholder>
      return (
        <>
          <div className="ph-banner" style={{ backgroundImage: `url("${items[0].imageUrl}")` }}>
            {items[0].altText}
          </div>
          {items.length > 1 && <div className="text-center fs-11 mt-1">{items.map((_, i) => (i === 0 ? '●' : '○')).join(' ')}</div>}
        </>
      )
    }
    case 'CATEGORIES': {
      const cats = inline.categories ?? []
      if (cats.length === 0) return <Placeholder>Sem categorias activas</Placeholder>
      return (
        <div className="ph-chips">
          {cats.map((c) => (
            <span key={c.id} className="ph-chip">
              {c.name}
            </span>
          ))}
        </div>
      )
    }
    case 'FLASH_DEALS': {
      const deals = inline.flashDeals
      const items: Thumb[] = (deals?.items ?? []).map((p: ProductCard) => ({ name: p.name, image: p.imageUrl, price: p.price }))
      if (items.length === 0) return <Placeholder>Sem promoções relâmpago neste momento</Placeholder>
      return (
        <>
          {deals?.endsAt && <div className="fs-11 mb-1">Termina {formatDateTime(deals.endsAt)}</div>}
          <Thumbs items={items} />
        </>
      )
    }
    case 'ONBOARDING_INTERESTS':
      return (
        <div className="ph-chips">
          {['Electrónica', 'Moda', 'Casa', 'Beleza'].map((c) => (
            <span key={c} className="ph-chip">
              {c}
            </span>
          ))}
        </div>
      )
    case 'ABANDONED_CART_NUDGE':
      return <Placeholder>Lembrete do carrinho (só com artigos no carrinho)</Placeholder>
    case 'WISHLIST_PRICE_DROP':
    case 'CONTINUE_BROWSING':
    case 'RECOMMENDED_FOR_YOU':
    case 'NEARBY_MERCHANTS':
    case 'BUY_AGAIN':
    case 'FOLLOWED_MERCHANTS_NEW':
    case 'TRENDING':
    case 'DISCOVERY_FEED':
      return section.load === 'LAZY' && section.endpoint ? <LazySection section={section} /> : <Placeholder>{sectionLabel(section.type)}</Placeholder>
    default:
      // Unknown to this admin version: still rendered so the layout order stays visible.
      return section.endpoint ? <LazySection section={section} /> : <Placeholder>Secção {section.type}</Placeholder>
  }
}

/** 390 × 844 schematic of the Store App home for a resolved bootstrap (spec 18.2). */
export function PhonePreview({ data }: { data: HomeBootstrap }) {
  return (
    <div className={`phone-frame theme-${data.flags.campaignTheme}`}>
      <div className="phone-screen">
        {data.flags.isPreview && <div className="phone-banner-preview">PRÉ-VISUALIZAÇÃO</div>}
        <div className="d-flex justify-content-between align-items-center mb-2 fs-11 opacity-75">
          <span>{themeLabel(data.flags.campaignTheme)}</span>
          <span>
            {data.flags.homeLayoutVariant ? variantLabel(data.flags.homeLayoutVariant) : ''} · v{data.layoutVersion}
          </span>
        </div>
        <div className="ph-chip mb-3 text-muted" style={{ borderRadius: 10 }}>
          <i className="bx bx-search me-1" aria-hidden="true" />
          {data.context?.searchPlaceholders?.[0] ?? 'Procurar…'}
        </div>
        {data.sections.length === 0 && <Placeholder>Nenhuma secção para esta variante / versão da app</Placeholder>}
        {data.sections.map((s) => (
          <div key={s.id} className="ph-section">
            {s.type !== 'CAMPAIGN_BANNER' && <div className="ph-title">{s.title ?? sectionLabel(s.type)}</div>}
            <SectionBody section={s} data={data} />
          </div>
        ))}
      </div>
    </div>
  )
}
