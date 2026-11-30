import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { analyticsApi } from '../../api/endpoints'
import type { SectionMetric } from '../../api/types'
import { HBarList } from '../../components/charts'
import { DateRangeFilter } from '../../components/DateRangeFilter'
import { rangeFromParams } from '../../lib/dateRange'
import { Card, Empty, ErrorAlert, KeyValue, Loading, PageTitle, Tabs } from '../../components/ui/basics'
import { formatDuration, formatInt, formatMoney, formatPercent } from '../../lib/format'
import { useUrlFilters } from '../../lib/hooks'
import { failureReasonLabel, paymentMethodLabel, sectionLabel, variantLabel } from '../../lib/labels'
import { DauChart, FunnelChart } from './OverviewCharts'

const FILTER_KEYS = ['from', 'to', 'variant'] as const

type SortKey = 'impressions' | 'clicks' | 'ctr' | 'addToCarts' | 'orderedItems' | 'revenue'

function SectionsTable({ rows }: { rows: SectionMetric[] }) {
  const [sort, setSort] = useState<SortKey>('impressions')
  const sorted = [...rows].sort((a, b) => Number(b[sort] ?? 0) - Number(a[sort] ?? 0))
  const th = (key: SortKey, label: string) => (
    <th className="text-end">
      <button type="button" className={`btn btn-link btn-sm p-0 text-decoration-none ${sort === key ? 'fw-bold text-dark' : 'text-muted'}`} onClick={() => setSort(key)}>
        {label}
        {sort === key && ' ↓'}
      </button>
    </th>
  )
  if (rows.length === 0) return <Empty icon="bx-bar-chart-alt-2" title="Sem métricas de secções no período">As métricas diárias são calculadas às 02:00 (Luanda) para o dia anterior.</Empty>
  return (
    <div className="table-responsive">
      <table className="table align-middle mb-0 table-sm">
        <thead className="bg-light-subtle">
          <tr>
            <th>Secção</th>
            <th>Variante</th>
            {th('impressions', 'Impressões')}
            {th('clicks', 'Cliques')}
            {th('ctr', 'CTR')}
            {th('addToCarts', 'Ao carrinho')}
            <th className="text-end">Taxa carrinho</th>
            {th('orderedItems', 'Artigos vendidos')}
            {th('revenue', 'Receita')}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => (
            <tr key={`${r.sourceSection}-${r.variant}-${i}`}>
              <td>
                <div className="fw-medium">{sectionLabel(r.sourceSection)}</div>
                <code className="fs-11 text-muted">{r.sourceSection}</code>
              </td>
              <td>{r.variant ? variantLabel(r.variant) : 'Todas'}</td>
              <td className="text-end num">{formatInt(r.impressions)}</td>
              <td className="text-end num">{formatInt(r.clicks)}</td>
              <td className="text-end num">{formatPercent(r.ctr)}</td>
              <td className="text-end num">{formatInt(r.addToCarts)}</td>
              <td className="text-end num">{formatPercent(r.addToCartRate)}</td>
              <td className="text-end num">{formatInt(r.orderedItems)}</td>
              <td className="text-end num text-nowrap">{formatMoney(r.revenue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function AnalyticsPage() {
  const { values, set } = useUrlFilters(FILTER_KEYS)
  const range = rangeFromParams(values.from, values.to)
  const variant = values.variant || ''
  const [searchLimit, setSearchLimit] = useState(20)

  const overview = useQuery({
    queryKey: ['analytics', 'overview', range],
    queryFn: () => analyticsApi.overview(range.from, range.to),
    placeholderData: keepPreviousData,
  })
  const sections = useQuery({
    queryKey: ['analytics', 'sections', range, variant],
    queryFn: () => analyticsApi.sections(range.from, range.to, variant || undefined),
    placeholderData: keepPreviousData,
  })
  const searches = useQuery({
    queryKey: ['analytics', 'searches', range, searchLimit],
    queryFn: () => analyticsApi.searches(range.from, range.to, searchLimit),
    placeholderData: keepPreviousData,
  })
  const o = overview.data

  return (
    <>
      <PageTitle
        title="Análises"
        subtitle="Desempenho das secções da página inicial (com atribuição), funil, pesquisas e operação. Dias em hora de Luanda."
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Análises' }]}
      />
      <DateRangeFilter value={range} onChange={(r) => set({ from: r.from, to: r.to })} />

      <Card
        title="Desempenho das secções"
        noBody
        actions={
          <Tabs
            value={variant}
            onChange={(v) => set({ variant: v })}
            options={[
              { value: '', label: 'Todas as variantes' },
              { value: 'CONTROL', label: variantLabel('CONTROL') },
              { value: 'VARIANT_B', label: variantLabel('VARIANT_B') },
              { value: 'NONE', label: variantLabel('NONE') },
            ]}
          />
        }
      >
        <div className={sections.isFetching && sections.data ? 'opacity-50' : undefined}>
          {sections.isLoading ? (
            <Loading />
          ) : sections.error ? (
            <div className="p-3">
              <ErrorAlert error={sections.error} />
            </div>
          ) : (
            <SectionsTable rows={sections.data ?? []} />
          )}
        </div>
      </Card>

      {overview.error && <ErrorAlert error={overview.error} onRetry={() => void overview.refetch()} />}
      {!o && overview.isLoading && <Loading />}
      {o && (
        <div className="row g-3 mb-3">
          <div className="col-xl-6">
            <Card title="Funil de conversão (sessões)" className="h-100">
              <FunnelChart funnel={o.funnel} />
              <div className="text-muted fs-13 mt-3">
                Compra repetida: <strong>{formatPercent(o.repeatPurchase.rate)}</strong> ({formatInt(o.repeatPurchase.repeatBuyers)} de{' '}
                {formatInt(o.repeatPurchase.buyers)} compradores com 2+ encomendas pagas).
              </div>
            </Card>
          </div>
          <div className="col-xl-6">
            <Card title="Utilizadores activos por dia" className="h-100">
              <DauChart overview={o} refetching={overview.isFetching} />
            </Card>
          </div>
          <div className="col-md-6 col-xl-4">
            <Card title="Entregas" className="h-100">
              <KeyValue
                items={[
                  ['Disponível → atribuída', formatDuration(o.delivery.medianAssignSeconds)],
                  ['Atribuída → recolhida', formatDuration(o.delivery.medianPickupSeconds)],
                  ['Recolhida → entregue', formatDuration(o.delivery.medianDeliverySeconds)],
                  ['Recolhas', formatInt(o.delivery.pickups)],
                  ['Sem estafeta > 15 min', formatInt(o.delivery.unclaimedCount)],
                ]}
              />
              <div className="text-muted fs-12 text-uppercase mt-3 mb-2">Taxa de falha por motivo</div>
              <HBarList
                data={[...o.delivery.failures]
                  .sort((a, b) => b.count - a.count)
                  .map((f) => ({ key: f.reason, label: failureReasonLabel(f.reason), value: f.count, display: `${f.count} · ${formatPercent(f.rate)}` }))}
              />
            </Card>
          </div>
          <div className="col-md-6 col-xl-4">
            <Card title="Lojas" className="h-100">
              <KeyValue
                items={[
                  ['Confirmação (mediana)', formatDuration(o.merchants.medianConfirmationSeconds)],
                  ['A aguardar confirmação', formatInt(o.merchants.awaitingConfirmation)],
                  ['Taxa de rejeição', `${formatPercent(o.merchants.rejectionRate)} (${formatInt(o.merchants.rejected)})`],
                  ['Taxa de expiração (timeout)', `${formatPercent(o.merchants.timeoutRate)} (${formatInt(o.merchants.timedOut)})`],
                ]}
              />
            </Card>
          </div>
          <div className="col-xl-4">
            <Card title="Expiração de pagamentos" className="h-100">
              <KeyValue
                items={o.paymentExpiry.map((p) => [
                  paymentMethodLabel(p.paymentMethod),
                  <span key={p.paymentMethod} className="num">
                    {formatPercent(p.rate)} <span className="text-muted">({formatInt(p.expiredOrders)} de {formatInt(p.createdOrders)})</span>
                  </span>,
                ])}
              />
              <div className="text-muted fs-13 mt-3">
                Vendas no período: {formatMoney(o.sales.gmv)} em {formatInt(o.sales.orders)} encomendas · ticket médio {formatMoney(o.sales.aov)}.
              </div>
            </Card>
          </div>
        </div>
      )}

      <div className="row g-3">
        <div className="col-xl-7">
          <Card
            title="Pesquisas mais frequentes"
            noBody
            actions={
              <select className="form-select form-select-sm w-auto" value={searchLimit} onChange={(e) => setSearchLimit(Number(e.target.value))}>
                {[10, 20, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    Top {n}
                  </option>
                ))}
              </select>
            }
          >
            {searches.isLoading ? (
              <Loading />
            ) : searches.error ? (
              <div className="p-3">
                <ErrorAlert error={searches.error} />
              </div>
            ) : (searches.data?.top ?? []).length === 0 ? (
              <Empty icon="bx-search" title="Sem pesquisas no período" />
            ) : (
              <div className="table-responsive">
                <table className="table table-sm align-middle mb-0">
                  <thead className="bg-light-subtle">
                    <tr>
                      <th>Pesquisa</th>
                      <th className="text-end">Pesquisas</th>
                      <th className="text-end">Sem resultados</th>
                      <th className="text-end">Cliques</th>
                      <th className="text-end">CTR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {searches.data?.top.map((q) => (
                      <tr key={q.query}>
                        <td className="fw-medium">{q.query}</td>
                        <td className="text-end num">{formatInt(q.searchCount)}</td>
                        <td className="text-end num">{formatInt(q.zeroResultCount)}</td>
                        <td className="text-end num">{formatInt(q.clickCount)}</td>
                        <td className="text-end num">{formatPercent(q.ctr)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
        <div className="col-xl-5">
          <Card title="Pesquisas sem resultados" noBody>
            {(searches.data?.zeroResult ?? []).length === 0 ? (
              <Empty icon="bx-check-circle" title="Nenhuma pesquisa sem resultados" />
            ) : (
              <div className="table-responsive">
                <table className="table table-sm align-middle mb-0">
                  <thead className="bg-light-subtle">
                    <tr>
                      <th>Pesquisa</th>
                      <th className="text-end">Sem resultados</th>
                      <th className="text-end">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {searches.data?.zeroResult.map((q) => (
                      <tr key={q.query}>
                        <td className="fw-medium">{q.query}</td>
                        <td className="text-end num">{formatInt(q.zeroResultCount)}</td>
                        <td className="text-end num">{formatInt(q.searchCount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="card-body pt-2 text-muted fs-12">Oportunidades de catálogo: produtos ou sinónimos que os clientes procuram e não encontram.</div>
          </Card>
        </div>
      </div>
    </>
  )
}
