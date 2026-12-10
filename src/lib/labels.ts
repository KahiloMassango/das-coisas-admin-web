// pt-AO labels and badge colours for backend enums. Unknown values fall back to the raw code (spec 6: clients
// must tolerate unknown enum values).

export type Tone = 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info' | 'dark'
type LabelMap = Record<string, [label: string, tone: Tone]>

const merchantStatus: LabelMap = {
  PENDING: ['Pendente', 'warning'],
  APPROVED: ['Aprovada', 'success'],
  REJECTED: ['Rejeitada', 'danger'],
  SUSPENDED: ['Suspensa', 'dark'],
}

const courierStatus: LabelMap = {
  ACTIVE: ['Activo', 'success'],
  SUSPENDED: ['Suspenso', 'danger'],
}

const courierAvailability: LabelMap = {
  ON_DUTY: ['Em serviço', 'success'],
  OFF_DUTY: ['Fora de serviço', 'secondary'],
}

const deliveryStatus: LabelMap = {
  PENDING: ['Pendente', 'secondary'],
  AVAILABLE: ['Disponível', 'warning'],
  ASSIGNED: ['Atribuída', 'info'],
  PICKED_UP: ['Recolhida', 'primary'],
  DELIVERED: ['Entregue', 'success'],
  FAILED: ['Falhou', 'danger'],
  CANCELLED: ['Cancelada', 'dark'],
}

const merchantOrderStatus: LabelMap = {
  PENDING_PAYMENT: ['A aguardar pagamento', 'secondary'],
  AWAITING_CONFIRMATION: ['A aguardar confirmação', 'warning'],
  CONFIRMED: ['Confirmada', 'info'],
  PREPARING: ['Em preparação', 'info'],
  READY_FOR_DELIVERY: ['Pronta para entrega', 'primary'],
  COURIER_ASSIGNED: ['Estafeta atribuído', 'primary'],
  PICKED_UP: ['Recolhida', 'primary'],
  DELIVERED: ['Entregue', 'success'],
  DELIVERY_FAILED: ['Entrega falhou', 'danger'],
  CANCELLED: ['Cancelada', 'dark'],
}

const orderPaymentStatus: LabelMap = {
  PENDING: ['Pagamento pendente', 'warning'],
  PAID: ['Paga', 'success'],
  EXPIRED: ['Expirada', 'dark'],
  PARTIALLY_REFUNDED: ['Reembolso parcial', 'info'],
  REFUNDED: ['Reembolsada', 'secondary'],
}

const orderFulfillmentStatus: LabelMap = {
  AWAITING_PAYMENT: ['A aguardar pagamento', 'secondary'],
  IN_PROGRESS: ['Em curso', 'primary'],
  PARTIALLY_DELIVERED: ['Entrega parcial', 'info'],
  COMPLETED: ['Concluída', 'success'],
  CANCELLED: ['Cancelada', 'dark'],
}

const paymentStatus: LabelMap = {
  INITIATING: ['A iniciar', 'secondary'],
  PENDING: ['Pendente', 'warning'],
  SUCCEEDED: ['Concluído', 'success'],
  FAILED: ['Falhou', 'danger'],
  EXPIRED: ['Expirado', 'dark'],
  CANCELLED: ['Cancelado', 'secondary'],
}

const refundStatus: LabelMap = {
  PENDING: ['Pendente', 'warning'],
  SUCCEEDED: ['Concluído', 'success'],
  FAILED: ['Falhou', 'danger'],
  MANUAL_REQUIRED: ['Acção manual', 'danger'],
  MANUAL_COMPLETED: ['Concluído manualmente', 'success'],
}

const ledgerStatus: LabelMap = {
  PENDING: ['Por pagar', 'warning'],
  IN_PAYOUT: ['Em pagamento', 'info'],
  PAID_OUT: ['Pago', 'success'],
}

const payoutStatus: LabelMap = {
  PENDING: ['Pendente', 'warning'],
  PROCESSING: ['Em processamento', 'info'],
  COMPLETED: ['Concluído', 'success'],
  FAILED: ['Falhou', 'danger'],
  CANCELLED: ['Cancelado', 'dark'],
}

const pushCampaignStatus: LabelMap = {
  DRAFT: ['Rascunho', 'secondary'],
  SCHEDULED: ['Agendada', 'info'],
  SENDING: ['A enviar', 'primary'],
  SENT: ['Enviada', 'success'],
  PARTIALLY_FAILED: ['Parcialmente falhada', 'warning'],
  CANCELLED: ['Cancelada', 'dark'],
}

const inAppMessageStatus: LabelMap = {
  DRAFT: ['Rascunho', 'secondary'],
  ACTIVE: ['Activa', 'success'],
  PAUSED: ['Pausada', 'warning'],
  ARCHIVED: ['Arquivada', 'dark'],
}

const campaignStatus: LabelMap = {
  DRAFT: ['Rascunho', 'secondary'],
  SCHEDULED: ['Agendada', 'info'],
  PUBLISHED: ['Publicada', 'success'],
  ARCHIVED: ['Arquivada', 'dark'],
}

const reviewStatus: LabelMap = {
  PUBLISHED: ['Publicada', 'success'],
  HIDDEN: ['Oculta', 'danger'],
}

const activeFlag: LabelMap = {
  true: ['Activo', 'success'],
  false: ['Inactivo', 'secondary'],
}

export const statusMaps = {
  merchant: merchantStatus,
  courier: courierStatus,
  availability: courierAvailability,
  delivery: deliveryStatus,
  merchantOrder: merchantOrderStatus,
  orderPayment: orderPaymentStatus,
  orderFulfillment: orderFulfillmentStatus,
  payment: paymentStatus,
  refund: refundStatus,
  ledger: ledgerStatus,
  payout: payoutStatus,
  pushCampaign: pushCampaignStatus,
  inAppMessage: inAppMessageStatus,
  campaign: campaignStatus,
  review: reviewStatus,
  active: activeFlag,
} satisfies Record<string, LabelMap>

export type StatusKind = keyof typeof statusMaps

export function statusLabel(kind: StatusKind, value: string | boolean | null | undefined): [string, Tone] {
  if (value === null || value === undefined) return ['—', 'secondary']
  const key = String(value)
  return (statusMaps[kind] as LabelMap)[key] ?? [key, 'secondary']
}

function simple(map: Record<string, string>) {
  return (value: string | null | undefined) => (value ? (map[value] ?? value) : '—')
}

export const vehicleLabel = simple({ MOTORCYCLE: 'Mota', CAR: 'Carro', BICYCLE: 'Bicicleta', VAN: 'Carrinha' })
export const personTypeLabel = simple({ INDIVIDUAL: 'Pessoa singular', SINGULAR: 'Pessoa singular', COMPANY: 'Empresa' })
export const roleLabel = simple({
  CLIENT: 'Cliente',
  MERCHANT: 'Comerciante',
  COURIER: 'Estafeta',
  ADMIN: 'Administrador',
  SUPER_USER: 'Super utilizador',
})
export const appLabel = simple({
  STORE_APP: 'Store App',
  DELIVERY_APP: 'Delivery App',
  STORE_ADMIN_WEB: 'Portal Loja',
  ADMIN_WEB: 'Admin Web',
})
export const audienceLabel = simple({
  ALL_USERS: 'Todos os utilizadores',
  ALL_BUYERS: 'Todos os compradores',
  ALL_MERCHANTS: 'Todas as lojas',
  ALL_COURIERS: 'Todos os estafetas',
  SPECIFIC_USERS: 'Utilizadores específicos',
  SEGMENT: 'Segmento',
})
export const notificationCategoryLabel = simple({ MARKETING: 'Marketing', TRANSACTIONAL: 'Transaccional' })
export const inAppLayoutLabel = simple({ MODAL: 'Modal', BANNER: 'Banner', CARD: 'Cartão', FULL_SCREEN: 'Ecrã inteiro' })
export const settingCategoryLabel = simple({
  DELIVERY: 'Entregas',
  CHECKOUT: 'Checkout',
  MERCHANT_ORDER: 'Encomendas de lojas',
  HOME: 'Página inicial',
  SEARCH: 'Pesquisa',
  NOTIFICATIONS: 'Notificações',
  CART_REMINDER: 'Lembrete de carrinho',
  WISHLIST: 'Lista de desejos',
  REVIEWS: 'Avaliações',
  ANALYTICS: 'Análises',
  GEO: 'Geolocalização',
})
export const paymentMethodLabel = simple({ MULTICAIXA_EXPRESS: 'Multicaixa Express', PAYMENT_REFERENCE: 'Referência' })
export const failureReasonLabel = simple({
  BUYER_UNREACHABLE: 'Cliente incontactável',
  WRONG_ADDRESS: 'Endereço errado',
  REFUSED: 'Recusada pelo cliente',
  OTHER: 'Outro motivo',
})
export const refundReasonLabel = simple({
  BUYER_CANCELLED: 'Cancelada pelo cliente',
  MERCHANT_REJECTED: 'Rejeitada pela loja',
  MERCHANT_TIMEOUT: 'Loja não confirmou',
  ADMIN_CANCELLED: 'Cancelada pelo administrador',
  DELIVERY_FAILED: 'Entrega falhada',
  LATE_PAYMENT: 'Pagamento após expirar',
})
export const cancelReasonLabel = simple({
  BUYER_CANCELLED: 'Cancelada pelo cliente',
  MERCHANT_REJECTED_OUT_OF_STOCK: 'Loja: sem stock',
  MERCHANT_REJECTED_CLOSED: 'Loja: fechada',
  MERCHANT_REJECTED_OTHER: 'Loja: outro motivo',
  MERCHANT_CANCELLED: 'Cancelada pela loja',
  MERCHANT_TIMEOUT: 'Loja não confirmou a tempo',
  ADMIN_CANCELLED: 'Cancelada pelo administrador',
  DELIVERY_FAILED: 'Entrega falhada',
  PAYMENT_EXPIRED: 'Pagamento expirado',
})
export const actorLabel = simple({
  SYSTEM: 'Sistema',
  BUYER: 'Cliente',
  MERCHANT: 'Loja',
  COURIER: 'Estafeta',
  ADMIN: 'Administrador',
})
export const couponTypeLabel = simple({ PERCENTAGE: 'Percentagem', FIXED_AMOUNT: 'Valor fixo' })
export const themeLabel = simple({
  DEFAULT: 'Padrão',
  FLASH_EVENT: 'Evento relâmpago',
  SEASONAL: 'Sazonal',
  BLACK_FRIDAY: 'Black Friday',
  CHRISTMAS: 'Natal',
})
export const variantLabel = simple({ ALL: 'Todas', CONTROL: 'Controlo (A)', VARIANT_B: 'Variante B', NONE: 'Sem variante' })

export const SECTION_TYPES = [
  'ONBOARDING_INTERESTS',
  'CAMPAIGN_BANNER',
  'CATEGORIES',
  'FLASH_DEALS',
  'ABANDONED_CART_NUDGE',
  'WISHLIST_PRICE_DROP',
  'CONTINUE_BROWSING',
  'RECOMMENDED_FOR_YOU',
  'NEARBY_MERCHANTS',
  'BUY_AGAIN',
  'FOLLOWED_MERCHANTS_NEW',
  'TRENDING',
  'DISCOVERY_FEED',
] as const

export const sectionLabel = simple({
  ONBOARDING_INTERESTS: 'Interesses (onboarding)',
  CAMPAIGN_BANNER: 'Banners da campanha',
  CATEGORIES: 'Categorias',
  FLASH_DEALS: 'Promoções relâmpago',
  ABANDONED_CART_NUDGE: 'Carrinho abandonado',
  WISHLIST_PRICE_DROP: 'Baixaram de preço',
  CONTINUE_BROWSING: 'Continue a explorar',
  RECOMMENDED_FOR_YOU: 'Recomendados para si',
  NEARBY_MERCHANTS: 'Lojas perto de si',
  BUY_AGAIN: 'Comprar novamente',
  FOLLOWED_MERCHANTS_NEW: 'Novidades das lojas seguidas',
  TRENDING: 'Em alta',
  DISCOVERY_FEED: 'Descubra mais',
  SEARCH: 'Pesquisa',
  CATEGORY_LISTING: 'Listagem de categoria',
  PRODUCT_DETAIL_SIMILAR: 'Produto: semelhantes',
  PRODUCT_DETAIL_BOUGHT_TOGETHER: 'Produto: comprados juntos',
  MERCHANT_STOREFRONT: 'Montra da loja',
  WISHLIST: 'Lista de desejos',
  CART_CROSS_SELL: 'Carrinho: sugestões',
  NOTIFICATION: 'Notificação',
  DEEP_LINK: 'Deep link',
  ORDER_DETAIL: 'Detalhe da encomenda',
})

export const alertKindLabel = simple({
  UNCLAIMED_DELIVERY: 'Entrega sem estafeta',
  CODE_LOCKED: 'Código bloqueado',
  DELIVERY_FAILED: 'Entrega falhada',
  REFUND_MANUAL_REQUIRED: 'Reembolso manual',
  REFUND_FAILED: 'Reembolso falhou',
})

const ISO_WEEKDAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']
/** ISO day of week, 1 = Monday … 7 = Sunday (tb_merchant_opening_hours.day_of_week). */
export function weekdayLabel(day: number): string {
  return ISO_WEEKDAYS[day - 1] ?? String(day)
}
