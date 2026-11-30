import type { AdminOverview } from '../../api/types'
import { ColumnChart, HBarList } from '../../components/charts'
import { formatDate, formatInt, formatPercent } from '../../lib/format'

/** Funnel (spec 11.7): distinct sessions product_view → add_to_cart → checkout_started → paid orders. */
export function FunnelChart({ funnel }: { funnel: AdminOverview['funnel'] }) {
  const step = (count: number, rate: AdminOverview['funnel']['addToCartRate']) => (
    <>
      {formatInt(count)} <span className="text-muted">· {formatPercent(rate)}</span>
    </>
  )
  return (
    <HBarList
      data={[
        { key: 'view', label: 'Viram um produto', value: funnel.productViewSessions, display: formatInt(funnel.productViewSessions) },
        { key: 'cart', label: 'Adicionaram ao carrinho', value: funnel.addToCartSessions, display: step(funnel.addToCartSessions, funnel.addToCartRate) },
        { key: 'checkout', label: 'Iniciaram checkout', value: funnel.checkoutStartedSessions, display: step(funnel.checkoutStartedSessions, funnel.checkoutStartedRate) },
        { key: 'paid', label: 'Encomendas pagas', value: funnel.paidOrders, display: step(funnel.paidOrders, funnel.paidOrderRate) },
      ]}
    />
  )
}

/** Daily active users (distinct subjects with app_open per Africa/Luanda day). */
export function DauChart({ overview, refetching }: { overview: AdminOverview; refetching?: boolean }) {
  return (
    <ColumnChart
      refetching={refetching}
      tableLabel="Utilizadores activos por dia"
      valueLabel="DAU"
      data={overview.activeUsers.daily.map((d) => ({
        key: d.day,
        label: formatDate(d.day).slice(0, 5),
        value: d.dau,
        display: `${formatInt(d.dau)} utilizadores`,
      }))}
    />
  )
}
