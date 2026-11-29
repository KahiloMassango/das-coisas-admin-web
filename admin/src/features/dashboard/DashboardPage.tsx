import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { analyticsApi, merchantsApi, notificationsApi, refundsApi } from '../../api/endpoints'
import { useAuth } from '../../auth/context'
import { HBarList } from '../../components/charts'
import { DateRangeFilter } from '../../components/DateRangeFilter'
import { rangeFromParams } from '../../lib/dateRange'
import { Card, ErrorAlert, Icon, KeyValue, Loading, PageTitle, StatTile } from '../../components/ui/basics'
import { formatDate, formatDateTime, formatDuration, formatInt, formatMoney, formatPercent, toNumber } from '../../lib/format'
import { useUrlFilters } from '../../lib/hooks'
import { alertKindLabel, failureReasonLabel, paymentMethodLabel } from '../../lib/labels'
import { DauChart, FunnelChart } from '../analytics/OverviewCharts'
import { isNonZero, useDeliveryCounters } from '../deliveries/counters'

const FILTER_KEYS = ['from', 'to'] as const

export function DashboardPage() {
  const { user } = useAuth()
  const { values, set } = useUrlFilters(FILTER_KEYS)
  const range = rangeFromParams(values.from, values.to)
  const counters = useDeliveryCounters()

  const overview = useQuery({
    queryKey: ['analytics', 'overview', range],
    queryFn: () => analyticsApi.overview(range.from, range.to),
    placeholderData: keepPreviousData,
  })
  const pendingMerchants = useQuery({
    queryKey: ['merchants', 'list', { status: 'PENDING', size: 1 }],
    queryFn: () => merchantsApi.list({ status: 'PENDING', size: 1 }),
  })
  const manualRefunds = useQuery({
    queryKey: ['refunds', 'list', { status: 'MANUAL_REQUIRED', size: 1 }],
    queryFn: () => refundsApi.list({ status: 'MANUAL_REQUIRED', size: 1 }),
  })
  const failedRefunds = useQuery({
    queryKey: ['refunds', 'list', { status: 'FAILED', size: 1 }],
    queryFn: () => refundsApi.list({ status: 'FAILED', size: 1 }),
  })
  const alerts = useQuery({ queryKey: ['notifications'], queryFn: () => notificationsApi.list(undefined, 30), refetchInterval: 60_000 })
  const openAlerts = (alerts.data?.items ?? []).filter((n) => !n.readAt).slice(0, 6)

  const o = overview.data
  const refundsManual = manualRefunds.data?.totalItems ?? null
  const refundsFailed = failedRefunds.data?.totalItems ?? null
  const merchantsPending = pendingMerchants.data?.totalItems ?? null

  return (
    <>
      <PageTitle title={`Olá, ${user?.firstName ?? ''}`} subtitle="Monitorização da plataforma: o que precisa de intervenção agora e como o negócio está a correr." />

      <h5 className="text-muted text-uppercase fs-12 fw-semibold mb-2">Requer atenção agora</h5>
      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl">
          <StatTile icon="bx-time" label="Sem estafeta > 15 min" value={counters.unclaimed ?? '…'} tone={isNonZero(counters.unclaimed) ? 'warning' : 'success'} to="/deliveries?view=unclaimed" />
        </div>
        <div className="col-sm-6 col-xl">
          <StatTile icon="bx-error" label="Entregas falhadas" value={counters.failed ?? '…'} tone={isNonZero(counters.failed) ? 'danger' : 'success'} to="/deliveries?view=failed" />
        </div>
        <div className="col-sm-6 col-xl">
          <StatTile icon="bx-lock" label="Códigos bloqueados" value={counters.codeLocked ?? '…'} tone={isNonZero(counters.codeLocked) ? 'danger' : 'success'} to="/deliveries?view=locked" />
        </div>
        <div className="col-sm-6 col-xl">
          <StatTile
            icon="bx-undo"
            label="Reembolsos manuais / falhados"
            value={refundsManual === null || refundsFailed === null ? '…' : `${refundsManual} / ${refundsFailed}`}
            tone={(refundsManual ?? 0) + (refundsFailed ?? 0) > 0 ? 'danger' : 'success'}
            to="/refunds"
          />
        </div>
        <div className="col-sm-6 col-xl">
          <StatTile icon="bx-store" label="Lojas por aprovar" value={merchantsPending ?? '…'} tone={(merchantsPending ?? 0) > 0 ? 'warning' : 'success'} to="/merchants?status=PENDING" />
        </div>
      </div>

      <DateRangeFilter value={range} onChange={(r) => set({ from: r.from, to: r.to })} />

      {overview.error && <ErrorAlert error={overview.error} onRetry={() => void overview.refetch()} />}
      {!o && overview.isLoading && <Loading />}
      {o && (
        <>
          <div className="row g-3 mb-3">
            <div className="col-xl-5">
              <div className="card h-100">
                <div className="card-body">
                  <p className="text-muted mb-1">Volume bruto (GMV)</p>
                  <div className="hero-figure mb-2">
                    {formatMoney(o.sales.gmv).replace(/\s?Kz$/, '')}
                    <span className="unit">Kz</span>
                  </div>
                  <div className="text-muted fs-13 mb-3">
                    {formatDate(o.from)} – {formatDate(o.to)} · encomendas pagas no período
                  </div>
                  <KeyValue
                    items={[
                      ['Receita líquida da plataforma', <strong key="n">{formatMoney(o.sales.netRevenue)}</strong>],
                      ['· comissões', formatMoney(o.sales.commission)],
                      ['· taxas de entrega', formatMoney(o.sales.deliveryFees)],
                      ['Reembolsos', formatMoney(o.sales.refunds)],
                    ]}
                  />
                </div>
              </div>
            </div>
            <div className="col-xl-7">
              <div className="row g-3">
                <div className="col-sm-6">
                  <StatTile icon="bx-receipt" label="Encomendas pagas" value={formatInt(o.sales.orders)} to="/orders?paymentStatus=PAID" />
                </div>
                <div className="col-sm-6">
                  <StatTile icon="bx-cart" label="Ticket médio" value={formatMoney(o.sales.aov)} />
                </div>
                <div className="col-sm-6">
                  <StatTile
                    icon="bx-user"
                    label="Utilizadores activos (média diária)"
                    value={formatInt(toNumber(o.activeUsers.averageDau))}
                    hint={`${formatInt(o.activeUsers.wau)} activos nos últimos 7 dias`}
                    tone="info"
                  />
                </div>
                <div className="col-sm-6">
                  <StatTile
                    icon="bx-refresh"
                    label="Compra repetida"
                    value={formatPercent(o.repeatPurchase.rate)}
                    hint={`${formatInt(o.repeatPurchase.repeatBuyers)} de ${formatInt(o.repeatPurchase.buyers)} compradores`}
                    tone="success"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="row g-3">
            <div className="col-xl-7">
              <Card title="Utilizadores activos por dia" className="h-100">
                <DauChart overview={o} refetching={overview.isFetching} />
              </Card>
            </div>
            <div className="col-xl-5">
              <Card title="Funil de conversão (sessões)" className="h-100" actions={<Link to={`/analytics?from=${range.from}&to=${range.to}`} className="btn btn-sm btn-light">Análises</Link>}>
                <FunnelChart funnel={o.funnel} />
              </Card>
            </div>
            <div className="col-md-6 col-xl-4">
              <Card title="Entregas" className="h-100">
                <KeyValue
                  items={[
                    ['Disponível → atribuída (mediana)', formatDuration(o.delivery.medianAssignSeconds)],
                    ['Atribuída → recolhida', formatDuration(o.delivery.medianPickupSeconds)],
                    ['Recolhida → entregue', formatDuration(o.delivery.medianDeliverySeconds)],
                    ['Recolhas', formatInt(o.delivery.pickups)],
                    ['Sem estafeta > 15 min', formatInt(o.delivery.unclaimedCount)],
                  ]}
                />
                {o.delivery.failures.length > 0 && (
                  <>
                    <div className="text-muted fs-12 text-uppercase mt-3 mb-2">Falhas por motivo</div>
                    <HBarList
                      data={[...o.delivery.failures]
                        .sort((a, b) => b.count - a.count)
                        .map((f) => ({ key: f.reason, label: failureReasonLabel(f.reason), value: f.count, display: `${f.count} · ${formatPercent(f.rate)}` }))}
                    />
                  </>
                )}
              </Card>
            </div>
            <div className="col-md-6 col-xl-4">
              <Card title="Lojas" className="h-100">
                <KeyValue
                  items={[
                    ['Tempo de confirmação (mediana)', formatDuration(o.merchants.medianConfirmationSeconds)],
                    ['A aguardar confirmação agora', formatInt(o.merchants.awaitingConfirmation)],
                    ['Rejeitadas', `${formatInt(o.merchants.rejected)} · ${formatPercent(o.merchants.rejectionRate)}`],
                    ['Expiradas sem confirmação', `${formatInt(o.merchants.timedOut)} · ${formatPercent(o.merchants.timeoutRate)}`],
                  ]}
                />
                <div className="text-muted fs-12 text-uppercase mt-3 mb-2">Pagamentos expirados</div>
                <KeyValue
                  items={o.paymentExpiry.map((p) => [
                    paymentMethodLabel(p.paymentMethod),
                    `${formatInt(p.expiredOrders)} de ${formatInt(p.createdOrders)} · ${formatPercent(p.rate)}`,
                  ])}
                />
              </Card>
            </div>
            <div className="col-xl-4">
              <Card title="Alertas por ler" className="h-100" noBody>
                {openAlerts.length === 0 ? (
                  <div className="card-body text-muted">
                    <Icon name="bx-check-circle" className="text-success me-1" /> Sem alertas por ler.
                  </div>
                ) : (
                  <div className="list-group list-group-flush">
                    {openAlerts.map((n) => {
                      const kind = typeof n.data?.kind === 'string' ? n.data.kind : ''
                      const content = (
                        <>
                          <div className="fw-medium">{n.title || alertKindLabel(kind)}</div>
                          <div className="text-muted fs-13">{n.body}</div>
                          <div className="text-muted fs-12">{formatDateTime(n.createdAt)}</div>
                        </>
                      )
                      return n.deepLink?.startsWith('/') ? (
                        <Link key={n.id} to={n.deepLink} className="list-group-item list-group-item-action">
                          {content}
                        </Link>
                      ) : (
                        <div key={n.id} className="list-group-item">
                          {content}
                        </div>
                      )
                    })}
                  </div>
                )}
              </Card>
            </div>
          </div>
        </>
      )}
    </>
  )
}
