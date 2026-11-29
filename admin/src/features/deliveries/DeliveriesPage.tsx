import { useInfiniteQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { deliveriesApi } from '../../api/endpoints'
import type { DeliveryListFilter, DeliveryStatus } from '../../api/types'
import { Empty, ErrorAlert, Icon, LoadMore, Loading, PageTitle, Tabs } from '../../components/ui/basics'
import { useUrlFilters } from '../../lib/hooks'
import { useDeliveryCounters } from './counters'
import { DeliveryTable } from './DeliveryTable'

const REFRESH_MS = 15_000 // spec 18.2: live table refreshed every 15 s

type View = 'attention' | 'unclaimed' | 'failed' | 'locked' | DeliveryStatus | 'all'

const VIEWS: Record<View, { label: string; filter: DeliveryListFilter }> = {
  attention: { label: 'Disponíveis', filter: { status: 'AVAILABLE' } },
  unclaimed: { label: 'Sem estafeta > 15 min', filter: { unclaimedOnly: true } },
  failed: { label: 'Falhadas', filter: { failedOnly: true } },
  locked: { label: 'Código bloqueado', filter: { codeLocked: true } },
  ASSIGNED: { label: 'Atribuídas', filter: { status: 'ASSIGNED' } },
  PICKED_UP: { label: 'Em curso', filter: { status: 'PICKED_UP' } },
  PENDING: { label: 'Em preparação', filter: { status: 'PENDING' } },
  DELIVERED: { label: 'Entregues', filter: { status: 'DELIVERED' } },
  CANCELLED: { label: 'Canceladas', filter: { status: 'CANCELLED' } },
  AVAILABLE: { label: 'Disponíveis', filter: { status: 'AVAILABLE' } },
  FAILED: { label: 'Falhadas', filter: { status: 'FAILED' } },
  all: { label: 'Todas', filter: {} },
}

const TAB_ORDER: View[] = ['attention', 'unclaimed', 'failed', 'locked', 'ASSIGNED', 'PICKED_UP', 'PENDING', 'DELIVERED', 'CANCELLED', 'all']

const FILTER_KEYS = ['view'] as const

export function DeliveriesPage() {
  const { values, set } = useUrlFilters(FILTER_KEYS)
  const view = (values.view in VIEWS ? values.view : 'attention') as View
  const [live, setLive] = useState(true)
  const counters = useDeliveryCounters(live ? REFRESH_MS : false)

  const filter = VIEWS[view].filter
  const query = useInfiniteQuery({
    queryKey: ['deliveries', 'list', filter],
    queryFn: ({ pageParam }) => deliveriesApi.list({ ...filter, cursor: pageParam, limit: 30 }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    refetchInterval: live ? REFRESH_MS : false,
  })
  const items = query.data?.pages.flatMap((p) => p.items) ?? []

  const countFor = (v: View) =>
    v === 'attention' ? counters.available : v === 'unclaimed' ? counters.unclaimed : v === 'failed' ? counters.failed : v === 'locked' ? counters.codeLocked : undefined

  return (
    <>
      <PageTitle
        title="Operações de entrega"
        subtitle="Entregas por situação. Atribua estafetas, resolva falhas e desbloqueie códigos."
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Entregas' }]}
        actions={
          <div className="d-flex align-items-center gap-2">
            <span className="text-muted fs-13">
              {query.dataUpdatedAt ? `Actualizado às ${new Date(query.dataUpdatedAt).toLocaleTimeString('pt-AO')}` : ''}
            </span>
            <button
              type="button"
              className={`btn btn-sm ${live ? 'btn-soft-success' : 'btn-soft-secondary'}`}
              onClick={() => setLive((v) => !v)}
              title="Actualização automática a cada 15 s"
            >
              <Icon name={live ? 'bx-pause-circle' : 'bx-play-circle'} className="me-1" />
              {live ? 'Em directo' : 'Pausado'}
            </button>
            <button type="button" className="btn btn-sm btn-light" onClick={() => void query.refetch()} disabled={query.isFetching}>
              <Icon name="bx-refresh" className={query.isFetching ? 'bx-spin' : ''} />
            </button>
          </div>
        }
      />
      <div className="card">
        <div className="card-header pb-0 border-bottom-0">
          <Tabs
            value={view}
            onChange={(v) => set({ view: v === 'attention' ? null : v })}
            options={TAB_ORDER.map((v) => ({ value: v, label: VIEWS[v].label, count: countFor(v) }))}
          />
        </div>
        {query.isLoading ? (
          <Loading />
        ) : query.error ? (
          <div className="p-3">
            <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
          </div>
        ) : items.length === 0 ? (
          <Empty icon="bxs-truck" title="Nenhuma entrega nesta situação" />
        ) : (
          <DeliveryTable items={items} />
        )}
        <LoadMore hasMore={!!query.hasNextPage} loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()} />
      </div>
    </>
  )
}
