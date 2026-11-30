import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useParams } from 'react-router'
import { ApiError } from '../../api/client'
import { couriersApi } from '../../api/endpoints'
import type { CourierStatus, DeliveryStatus } from '../../api/types'
import { ConfirmModal } from '../../components/ui/Modal'
import { Card, Empty, ErrorAlert, Icon, KeyValue, LoadMore, Loading, PageTitle, StatTile, StatusBadge } from '../../components/ui/basics'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, fullName } from '../../lib/format'
import { statusMaps, vehicleLabel } from '../../lib/labels'
import { DeliveryTable } from '../deliveries/DeliveryTable'

export function CourierDetailPage() {
  const { id = '' } = useParams()
  const [confirm, setConfirm] = useState<{ to: CourierStatus; force: boolean } | null>(null)
  const [historyStatus, setHistoryStatus] = useState<DeliveryStatus | ''>('')

  const query = useQuery({ queryKey: ['couriers', 'detail', id], queryFn: () => couriersApi.get(id) })
  const history = useInfiniteQuery({
    queryKey: ['couriers', 'deliveries', id, historyStatus],
    queryFn: ({ pageParam }) => couriersApi.deliveries(id, { status: historyStatus || undefined, cursor: pageParam, limit: 20 }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })

  const mutation = useApiMutation(
    ({ to, force }: { to: CourierStatus; force: boolean }) => couriersApi.updateStatus(id, to, force || undefined),
    {
      invalidate: [['couriers'], ['deliveries']],
      success: (c) => (c.status === 'SUSPENDED' ? 'Estafeta suspenso.' : 'Estafeta reactivado.'),
      onSuccess: () => setConfirm(null),
    },
  )

  if (query.isLoading) return <Loading />
  if (query.error || !query.data) return <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
  const c = query.data

  // 409 with activeDeliveryCount → offer to suspend anyway and return the deliveries to the pool.
  const activeConflict =
    mutation.error instanceof ApiError && mutation.error.code === 'INVALID_STATUS_TRANSITION' && 'activeDeliveryCount' in mutation.error.details
      ? Number(mutation.error.details.activeDeliveryCount)
      : null

  const items = history.data?.pages.flatMap((p) => p.items) ?? []

  return (
    <>
      <PageTitle
        title={fullName(c.firstName, c.lastName)}
        subtitle={
          <span className="d-inline-flex gap-2">
            <StatusBadge kind="courier" value={c.status} />
            <StatusBadge kind="availability" value={c.availability} />
            {c.mustChangePassword && <span className="badge badge-soft-warning">Ainda não alterou a palavra-passe temporária</span>}
          </span>
        }
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Estafetas', to: '/couriers' }, { label: c.firstName }]}
        actions={
          c.status === 'ACTIVE' ? (
            <button type="button" className="btn btn-danger" onClick={() => { mutation.reset(); setConfirm({ to: 'SUSPENDED', force: false }) }}>
              <Icon name="bx-block" className="me-1" /> Suspender
            </button>
          ) : (
            <button type="button" className="btn btn-success" onClick={() => { mutation.reset(); setConfirm({ to: 'ACTIVE', force: false }) }}>
              <Icon name="bx-play-circle" className="me-1" /> Reactivar
            </button>
          )
        }
      />

      <div className="row">
        <div className="col-md-4">
          <StatTile
            icon="bxs-truck"
            label="Entregas activas"
            value={`${c.activeDeliveryCount} / ${c.maxActiveDeliveries}`}
            tone={c.activeDeliveryCount >= c.maxActiveDeliveries ? 'warning' : 'primary'}
          />
        </div>
        <div className="col-md-4">
          <StatTile icon="bx-check-circle" label="Entregues hoje" value={c.deliveredToday} tone="success" />
        </div>
        <div className="col-md-4">
          <StatTile
            icon="bx-map"
            label="Última localização"
            value={<span className="fs-16">{formatDateTime(c.lastLocationAt)}</span>}
            tone="info"
            hint={
              c.lastLatitude !== null && c.lastLongitude !== null ? (
                <a
                  href={`https://www.openstreetmap.org/?mlat=${c.lastLatitude}&mlon=${c.lastLongitude}#map=16/${c.lastLatitude}/${c.lastLongitude}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Ver no mapa <Icon name="bx-link-external" />
                </a>
              ) : undefined
            }
          />
        </div>
      </div>

      <div className="row">
        <div className="col-xl-4">
          <Card title="Dados">
            <KeyValue
              items={[
                ['Telefone', c.phoneNumber],
                ['Veículo', vehicleLabel(c.vehicleType)],
                ['Matrícula', c.vehiclePlate],
                ['Criado em', formatDateTime(c.createdAt)],
                ['Actualizado em', formatDateTime(c.updatedAt)],
              ]}
            />
          </Card>
        </div>
        <div className="col-xl-8">
          <Card
            title="Histórico de entregas"
            noBody
            actions={
              <select
                className="form-select form-select-sm w-auto"
                value={historyStatus}
                onChange={(e) => setHistoryStatus(e.target.value as DeliveryStatus | '')}
              >
                <option value="">Todos os estados</option>
                {Object.entries(statusMaps.delivery).map(([k, [label]]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            }
          >
            {history.isLoading ? (
              <Loading />
            ) : history.error ? (
              <div className="p-3">
                <ErrorAlert error={history.error} />
              </div>
            ) : items.length === 0 ? (
              <Empty icon="bxs-truck" title="Sem entregas" />
            ) : (
              <DeliveryTable items={items} hideCourier />
            )}
            <LoadMore hasMore={!!history.hasNextPage} loading={history.isFetchingNextPage} onClick={() => void history.fetchNextPage()} />
          </Card>
        </div>
      </div>

      <ConfirmModal
        open={!!confirm}
        title={confirm?.to === 'SUSPENDED' ? 'Suspender estafeta' : 'Reactivar estafeta'}
        tone={confirm?.to === 'SUSPENDED' ? 'danger' : 'success'}
        confirmLabel={activeConflict ? 'Suspender e devolver ao pool' : confirm?.to === 'SUSPENDED' ? 'Suspender' : 'Reactivar'}
        message={
          activeConflict ? (
            <div className="alert alert-warning mb-0">
              O estafeta tem <strong>{activeConflict}</strong> entrega(s) activa(s). Ao continuar, as entregas ainda não recolhidas
              voltam ao pool e o estafeta é suspenso.
            </div>
          ) : confirm?.to === 'SUSPENDED' ? (
            'O estafeta deixa de poder iniciar sessão e aceitar entregas.'
          ) : (
            'O estafeta volta a poder iniciar sessão e aceitar entregas.'
          )
        }
        pending={mutation.isPending}
        error={activeConflict ? null : mutation.error}
        onClose={() => setConfirm(null)}
        onConfirm={() => confirm && mutation.mutate({ to: confirm.to, force: confirm.force || activeConflict !== null })}
      />
    </>
  )
}
