import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { merchantsApi } from '../../api/endpoints'
import type { MerchantStatus } from '../../api/types'
import { Empty, ErrorAlert, Loading, PageTitle, Pagination, SearchInput, StatusBadge, Tabs } from '../../components/ui/basics'
import { formatDateTime, formatPercent } from '../../lib/format'
import { useDebounced, useUrlFilters } from '../../lib/hooks'
import { personTypeLabel } from '../../lib/labels'

const TABS: { value: '' | MerchantStatus; label: string }[] = [
  { value: '', label: 'Todas' },
  { value: 'PENDING', label: 'Por aprovar' },
  { value: 'APPROVED', label: 'Aprovadas' },
  { value: 'SUSPENDED', label: 'Suspensas' },
  { value: 'REJECTED', label: 'Rejeitadas' },
]

const FILTER_KEYS = ['status', 'q'] as const

export function MerchantsPage() {
  const navigate = useNavigate()
  const { values, set, page } = useUrlFilters(FILTER_KEYS)
  const status = (values.status || '') as '' | MerchantStatus
  const [search, setSearch] = useState(values.q)
  const q = useDebounced(search)

  useEffect(() => {
    if (q !== values.q) set({ q })
  }, [q, values.q, set])

  const query = useQuery({
    queryKey: ['merchants', 'list', { status, q, page }],
    queryFn: () => merchantsApi.list({ status: status || undefined, q: q || undefined, page, size: 20 }),
    placeholderData: keepPreviousData,
  })

  return (
    <>
      <PageTitle
        title="Lojas"
        subtitle="Fila de aprovação, estado e comissão dos comerciantes."
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Lojas' }]}
      />
      <div className="card">
        <div className="card-header d-flex flex-wrap align-items-end justify-content-between gap-2 pb-0 border-bottom-0">
          <Tabs value={status} onChange={(v) => set({ status: v })} options={TABS} />
          <div className="mb-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Nome, NIF, telefone…" />
          </div>
        </div>
        {query.isLoading ? (
          <Loading />
        ) : query.error ? (
          <div className="p-3">
            <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
          </div>
        ) : query.data && query.data.items.length === 0 ? (
          <Empty icon="bx-store" title="Nenhuma loja encontrada" />
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0 table-hover table-centered table-clickable">
              <thead className="bg-light-subtle">
                <tr>
                  <th>Loja</th>
                  <th>Tipo / NIF</th>
                  <th>Contacto</th>
                  <th>Estado</th>
                  <th>Encomendas</th>
                  <th className="text-end">Comissão</th>
                  <th>Submetida</th>
                </tr>
              </thead>
              <tbody>
                {query.data?.items.map((m) => (
                  <tr key={m.id} onClick={() => navigate(`/merchants/${m.id}`)}>
                    <td>
                      <div className="fw-medium text-dark">{m.storeName}</div>
                      {m.slug && <div className="text-muted fs-12">{m.slug}</div>}
                    </td>
                    <td>
                      <div>{personTypeLabel(m.personType)}</div>
                      <div className="text-muted fs-12">{m.nif ?? '—'}</div>
                    </td>
                    <td>
                      <div>{m.phoneNumber ?? '—'}</div>
                      <div className="text-muted fs-12">{m.email ?? ''}</div>
                    </td>
                    <td>
                      <StatusBadge kind="merchant" value={m.status} />
                    </td>
                    <td>
                      {m.status === 'APPROVED' ? (
                        m.isAcceptingOrders ? (
                          <span className="text-success">A aceitar</span>
                        ) : (
                          <span className="text-muted">Pausadas</span>
                        )
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="text-end">{formatPercent(m.commissionRate, 2)}</td>
                    <td className="text-nowrap">{formatDateTime(m.submittedAt ?? m.createdAt)}</td>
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
