export const SECTION_GROUPS = [
  {
    label: 'Campanha e promoções',
    items: [
      { type: 'CAMPAIGN_BANNER', icon: 'bx-image', description: 'Carrossel com os banners desta campanha.' },
      { type: 'FLASH_DEALS', icon: 'bx-bolt-circle', description: 'Produtos com desconto por tempo limitado.' },
    ],
  },
  {
    label: 'Descoberta',
    items: [
      { type: 'CATEGORIES', icon: 'bx-category', description: 'Atalhos para as categorias da loja.' },
      { type: 'TRENDING', icon: 'bx-trending-up', description: 'Produtos mais populares do momento.' },
      { type: 'NEARBY_MERCHANTS', icon: 'bx-map', description: 'Lojas próximas da localização do comprador.' },
      { type: 'DISCOVERY_FEED', icon: 'bx-compass', description: 'Lista contínua de produtos. Fica melhor no fim da página.' },
    ],
  },
  {
    label: 'Personalizadas para cada comprador',
    items: [
      { type: 'RECOMMENDED_FOR_YOU', icon: 'bx-star', description: 'Sugestões com base na actividade do comprador.' },
      { type: 'CONTINUE_BROWSING', icon: 'bx-history', description: 'Produtos vistos recentemente.' },
      { type: 'BUY_AGAIN', icon: 'bx-refresh', description: 'Produtos que o comprador já encomendou.' },
      { type: 'ABANDONED_CART_NUDGE', icon: 'bx-cart', description: 'Lembrete dos artigos deixados no carrinho.' },
      { type: 'WISHLIST_PRICE_DROP', icon: 'bx-heart', description: 'Produtos da lista de desejos que baixaram de preço.' },
      { type: 'FOLLOWED_MERCHANTS_NEW', icon: 'bx-user-check', description: 'Novos produtos das lojas que o comprador segue.' },
      { type: 'ONBOARDING_INTERESTS', icon: 'bx-smile', description: 'Pergunta os interesses a novos compradores.' },
    ],
  },
]

const ICONS = Object.fromEntries(SECTION_GROUPS.flatMap((g) => g.items.map((i) => [i.type, i.icon])))
export const sectionIcon = (type) => ICONS[type] ?? 'bx-grid-alt'
