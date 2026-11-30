import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { ordersApi } from '../../api/endpoints'
import type { OrderFulfillmentStatus, OrderPaymentStatus } from '../../api/types'
import { Empty, ErrorAlert, Loading, PageTitle, Pagination, SearchInput, StatusBadge } from '../../components/ui/basics'
import { formatDateTime, formatMoney, toNumber } from '../../lib/format'
import { useDebounced, useUrlFilters } from '../../lib/hooks'
import { paymentMethodLabel, statusMaps } from '../../lib/labels'

const FILTER_KEYS = ['q', 'paymentStatus', 'fulfillmentStatus'] as const

export function OrdersPage() {
  const navigate = useNavigate()
  const { values, set, page } = useUrlFilters(FILTER_KEYS)
  const [search, setSearch] = useState(values.q)
  const q = useDebounced(search)

  useEffect(() => {
    if (q !== values.q) set({ q })
  }, [q, values.q, set])

  const filters = {
    q: q.trim() || undefined,
    paymentStatus: (values.paymentStatus || undefined) as OrderPaymentStatus | undefined,
    fulfillmentStatus: (values.fulfillmentStatus || undefined) as OrderFulfillmentStatus | undefined,
    page,
    size: 20,
  }
  const query = useQuery({
    queryKey: ['orders', 'list', filters],
    queryFn: () => ordersApi.list(filters),
    placeholderData: keepPreviousData,
  })

  return (
    <>
      <PageTitle
        title="Encomendas"
        subtitle="Pesquise por código da encomenda ou telefone do cliente."
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Encomendas' }]}
      />
      <div className="card">
        <div className="card-header d-flex flex-wrap gap-2 align-items-center">
          <SearchInput value={search} onChange={setSearch} placeholder="Código ou telefone…" />
          <select
            className="form-select form-select-sm w-auto"
            value={values.paymentStatus}
            onChange={(e) => set({ paymentStatus: e.target.value })}
          >
            <option value="">Pagamento: todos</option>
            {Object.entries(statusMaps.orderPayment).map(([k, [label]]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
          <select
            className="form-select form-select-sm w-auto"
            value={values.fulfillmentStatus}
            onChange={(e) => set({ fulfillmentStatus: e.target.value })}
          >
            <option value="">Estado: todos</option>
            {Object.entries(statusMaps.orderFulfillment).map(([k, [label]]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>
        {query.isLoading ? (
          <Loading />
        ) : query.error ? (
          <div className="p-3">
            <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
          </div>
        ) : query.data?.items.length === 0 ? (
          <Empty icon="bx-receipt" title="Nenhuma encomenda encontrada" />
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0 table-hover table-centered table-clickable">
              <thead className="bg-light-subtle">
                <tr>
                  <th>Encomenda</th>
                  <th>Cliente</th>
                  <th>Lojas</th>
                  <th className="text-end">Total</th>
                  <th>Pagamento</th>
                  <th>Estado</th>
                  <th>Criada</th>
                </tr>
              </thead>
              <tbody>
                {query.data?.items.map((o) => (
                  <tr key={o.id} onClick={() => navigate(`/orders/${o.id}`)}>
                    <td>
                      <div className="fw-medium text-dark">{o.orderNumber}</div>
                      <div className="text-muted fs-12">
                        {o.itemCount} artigo(s) · {o.merchantOrderCount} loja(s)
                      </div>
                    </td>
                    <td>
                      <div>{o.buyerName ?? o.recipientName ?? '—'}</div>
                      <div className="text-muted fs-12">{o.buyerPhone ?? o.recipientPhone ?? ''}</div>
                    </td>
                    <td>
                      <span className="text-truncate-cell" title={o.storeNames.join(', ')}>
                        {o.storeNames.join(', ') || '—'}
                      </span>
                    </td>
                    <td className="text-end text-nowrap">
                      <div className="fw-medium">{formatMoney(o.grandTotal)}</div>
                      {(toNumber(o.refundedTotal) ?? 0) > 0 && (
                        <div className="text-danger fs-12">−{formatMoney(o.refundedTotal)} reemb.</div>
                      )}
                    </td>
                    <td>
                      <StatusBadge kind="orderPayment" value={o.paymentStatus} />
                      <div className="text-muted fs-12 mt-1">{paymentMethodLabel(o.paymentMethod)}</div>
                    </td>
                    <td>
                      <StatusBadge kind="orderFulfillment" value={o.fulfillmentStatus} />
                    </td>
                    <td className="text-nowrap">{formatDateTime(o.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {query.data && (
          <Pagination
            page={query.data.page}
            totalPages={query.data.totalPages}
            totalItems={query.data.totalItems}
            onChange={(p) => set({ page: String(p) })}
          />
        )}
      </div>
    </>
  )
}
