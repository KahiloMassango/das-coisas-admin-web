import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError } from '../../api/client'
import { couriersApi, deliveriesApi } from '../../api/endpoints'
import type { CourierSummary, DeliveryDetail } from '../../api/types'
import { StatusTimeline } from '../../components/StatusTimeline'
import { ConfirmModal, Modal } from '../../components/ui/Modal'
import { Badge, Card, Empty, ErrorAlert, Icon, KeyValue, Loading, PageTitle, SearchInput, Spinner, StatusBadge } from '../../components/ui/basics'
import { errorMessage } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { useToast } from '../../components/ui/toast'
import { formatDateTime, formatDistance, formatMoney, fullName } from '../../lib/format'
import { useDebounced } from '../../lib/hooks'
import { failureReasonLabel, vehicleLabel } from '../../lib/labels'
import { UNCLAIMED_ALERT_MINUTES } from './DeliveryTable'

type Dialog = 'assign' | 'unassign' | 'resolve' | 'unlock' | null

export function DeliveryDetailPage() {
  const { id = '' } = useParams()
  const [dialog, setDialog] = useState<Dialog>(null)
  const query = useQuery({
    queryKey: ['deliveries', 'detail', id],
    queryFn: () => deliveriesApi.get(id),
    refetchInterval: 15_000,
  })

  const unassign = useApiMutation((note: string) => deliveriesApi.unassign(id, note), {
    invalidate: [['deliveries'], ['couriers'], ['orders']],
    success: 'Estafeta removido. A entrega voltou ao pool.',
    onSuccess: () => setDialog(null),
  })
  const unlock = useApiMutation((note: string) => deliveriesApi.unlockCode(id, note), {
    invalidate: [['deliveries'], ['orders']],
    success: 'Código desbloqueado. As tentativas foram reiniciadas.',
    onSuccess: () => setDialog(null),
  })

  if (query.isLoading) return <Loading />
  if (query.error || !query.data) return <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
  const d = query.data
  const can = (a: string) => d.allowedActions.includes(a as never)

  return (
    <>
      <PageTitle
        title={`Entrega ${d.subOrderNumber}`}
        subtitle={
          <span className="d-inline-flex flex-wrap gap-2 align-items-center">
            <StatusBadge kind="delivery" value={d.status} />
            {d.codeLocked && <Badge tone="danger">Código bloqueado</Badge>}
            {d.attemptNumber > 1 && <Badge tone="info">Tentativa {d.attemptNumber}</Badge>}
            <span>
              Encomenda <Link to={`/orders/${d.orderId}`}>{d.orderNumber}</Link>
            </span>
          </span>
        }
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Entregas', to: '/deliveries' }, { label: d.subOrderNumber }]}
        actions={
          <>
            {can('ASSIGN') && (
              <button type="button" className="btn btn-primary" onClick={() => setDialog('assign')}>
                <Icon name="bx-user-check" className="me-1" /> Atribuir estafeta
              </button>
            )}
            {can('UNASSIGN') && (
              <button type="button" className="btn btn-warning" onClick={() => { unassign.reset(); setDialog('unassign') }}>
                <Icon name="bx-user-x" className="me-1" /> Remover estafeta
              </button>
            )}
            {can('RESOLVE_FAILURE') && (
              <button type="button" className="btn btn-danger" onClick={() => setDialog('resolve')}>
                <Icon name="bx-error" className="me-1" /> Resolver falha
              </button>
            )}
            {can('UNLOCK_CODE') && (
              <button type="button" className="btn btn-dark" onClick={() => { unlock.reset(); setDialog('unlock') }}>
                <Icon name="bx-lock-open" className="me-1" /> Desbloquear código
              </button>
            )}
          </>
        }
      />

      {d.status === 'AVAILABLE' && d.unclaimedMinutes !== null && d.unclaimedMinutes >= UNCLAIMED_ALERT_MINUTES && (
        <div className="alert alert-warning">
          <Icon name="bx-time" className="me-1" /> Disponível há <strong>{d.unclaimedMinutes} min</strong> sem estafeta.
          {d.unclaimedAlertedAt && ` Alerta enviado às ${formatDateTime(d.unclaimedAlertedAt)}.`}
        </div>
      )}
      {d.status === 'FAILED' && (
        <div className="alert alert-danger">
          <strong>Entrega falhada:</strong> {failureReasonLabel(d.failureReason)}
          {d.failureNote && <> — “{d.failureNote}”</>} ({formatDateTime(d.failedAt)}). Escolha nova tentativa ou cancelamento.
        </div>
      )}

      <div className="row">
        <div className="col-xl-8">
          <div className="row">
            <div className="col-md-6">
              <Card title="Recolha (loja)" className="h-100">
                {d.pickup ? (
                  <KeyValue
                    items={[
                      ['Loja', d.pickup.storeName],
                      ['Telefone', d.pickup.phoneNumber],
                      ['Bairro', d.pickup.neighborhood],
                      ['Rua', d.pickup.street],
                      ['Referência', d.pickup.reference],
                      ['Mapa', <MapLink key="m" lat={d.pickup.latitude} lng={d.pickup.longitude} />],
                    ]}
                  />
                ) : (
                  <p className="text-muted mb-0">—</p>
                )}
              </Card>
            </div>
            <div className="col-md-6">
              <Card title="Entrega (cliente)" className="h-100">
                {d.dropoff ? (
                  <KeyValue
                    items={[
                      ['Destinatário', d.dropoff.recipientName],
                      ['Telefone', d.dropoff.recipientPhone],
                      ['Bairro', d.dropoff.neighborhood],
                      ['Rua', d.dropoff.street],
                      ['Edifício', d.dropoff.building],
                      ['Referência', d.dropoff.reference],
                      ['Mapa', <MapLink key="m" lat={d.dropoff.latitude} lng={d.dropoff.longitude} />],
                    ]}
                  />
                ) : (
                  <p className="text-muted mb-0">—</p>
                )}
              </Card>
            </div>
          </div>
          <Card title="Artigos" noBody>
            <div className="table-responsive">
              <table className="table mb-0 align-middle">
                <thead className="bg-light-subtle">
                  <tr>
                    <th>Produto</th>
                    <th>Variante</th>
                    <th className="text-end">Qtd.</th>
                  </tr>
                </thead>
                <tbody>
                  {d.items.map((it, i) => (
                    <tr key={i}>
                      <td>{it.name}</td>
                      <td>{it.variantLabel ?? 'Padrão'}</td>
                      <td className="text-end">{it.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Card title="Histórico de estados">
            <StatusTimeline entries={d.statusHistory} />
          </Card>
        </div>
        <div className="col-xl-4">
          <Card title="Código de entrega">
            <div className="d-flex align-items-center justify-content-between">
              <span className="delivery-code">{d.deliveryCode ?? '—'}</span>
              {d.codeLocked ? <Badge tone="danger">Bloqueado</Badge> : <Badge tone="success">Activo</Badge>}
            </div>
            <p className="text-muted fs-13 mb-0 mt-2">
              Tentativas erradas: {d.codeFailedAttempts}. Nunca partilhe o código com o estafeta — o cliente mostra-o na entrega.
            </p>
          </Card>
          <Card title="Estafeta">
            {d.courier ? (
              <KeyValue
                items={[
                  ['Nome', <Link key="c" to={`/couriers/${d.courier.id}`}>{fullName(d.courier.firstName, d.courier.lastName)}</Link>],
                  ['Telefone', d.courier.phoneNumber],
                  ['Veículo', `${vehicleLabel(d.courier.vehicleType)}${d.courier.vehiclePlate ? ` · ${d.courier.vehiclePlate}` : ''}`],
                ]}
              />
            ) : (
              <p className="text-muted mb-0">Nenhum estafeta atribuído.</p>
            )}
          </Card>
          <Card title="Resumo">
            <KeyValue
              items={[
                ['Distância', formatDistance(d.distanceMeters)],
                ['Taxa de entrega', formatMoney(d.fee)],
                ['Criada', formatDateTime(d.createdAt)],
                ['Disponível', formatDateTime(d.availableAt)],
                ['Atribuída', formatDateTime(d.assignedAt)],
                ['Recolhida', formatDateTime(d.pickedUpAt)],
                ['Entregue', formatDateTime(d.deliveredAt)],
                ['Falhou', formatDateTime(d.failedAt)],
              ]}
            />
          </Card>
        </div>
      </div>

      {dialog === 'assign' && <AssignCourierModal delivery={d} onClose={() => setDialog(null)} />}
      {dialog === 'resolve' && <ResolveFailureModal delivery={d} onClose={() => setDialog(null)} />}
      <ConfirmModal
        open={dialog === 'unassign'}
        title="Remover estafeta"
        message="A entrega volta ao pool de entregas disponíveis e o estafeta é notificado."
        tone="warning"
        confirmLabel="Remover"
        textLabel="Nota (opcional)"
        pending={unassign.isPending}
        error={unassign.error}
        onClose={() => setDialog(null)}
        onConfirm={(note) => unassign.mutate(note)}
      />
      <ConfirmModal
        open={dialog === 'unlock'}
        title="Desbloquear código de entrega"
        message="Reinicia as tentativas do código. Confirme a identidade do cliente antes de desbloquear."
        tone="dark"
        confirmLabel="Desbloquear"
        textLabel="Nota (opcional)"
        pending={unlock.isPending}
        error={unlock.error}
        onClose={() => setDialog(null)}
        onConfirm={(note) => unlock.mutate(note)}
      />
    </>
  )
}

function MapLink({ lat, lng }: { lat: unknown; lng: unknown }) {
  if (lat === null || lat === undefined || lng === null || lng === undefined) return <>—</>
  return (
    <a href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`} target="_blank" rel="noreferrer">
      Abrir <Icon name="bx-link-external" />
    </a>
  )
}

function AssignCourierModal({ delivery, onClose }: { delivery: DeliveryDetail; onClose: () => void }) {
  const toast = useToast()
  const [search, setSearch] = useState('')
  const q = useDebounced(search)
  const [selected, setSelected] = useState<CourierSummary | null>(null)
  const couriers = useQuery({
    queryKey: ['couriers', 'list', { status: 'ACTIVE', availability: 'ON_DUTY', q, size: 50 }],
    queryFn: () => couriersApi.list({ status: 'ACTIVE', availability: 'ON_DUTY', q: q || undefined, size: 50 }),
  })
  const mutation = useApiMutation((courierId: string) => deliveriesApi.assign(delivery.id, courierId), {
    invalidate: [['deliveries'], ['couriers'], ['orders']],
    onSuccess: (res) => {
      if (res.warnings.includes('COURIER_MAX_ACTIVE_EXCEEDED')) {
        toast.push('Estafeta atribuído. Atenção: ultrapassou o limite de entregas activas.', 'warning')
      } else {
        toast.push('Estafeta atribuído.')
      }
      onClose()
    },
  })

  return (
    <Modal
      open
      size="lg"
      title={`Atribuir estafeta — ${delivery.subOrderNumber}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!selected || mutation.isPending}
            onClick={() => selected && mutation.mutate(selected.id)}
          >
            {mutation.isPending && <span className="spinner-border spinner-border-sm me-1" />}
            Atribuir {selected ? `a ${selected.firstName}` : ''}
          </button>
        </>
      }
    >
      <p className="text-muted fs-13">
        Apenas estafetas activos e em serviço. O limite de entregas activas é ignorado pelo administrador (fica registado um aviso).
      </p>
      {mutation.error !== null && <ErrorAlert error={mutation.error} />}
      <div className="mb-2">
        <SearchInput value={search} onChange={setSearch} placeholder="Nome ou telefone…" />
      </div>
      {couriers.isLoading ? (
        <div className="py-4 text-center">
          <Spinner />
        </div>
      ) : couriers.error ? (
        <ErrorAlert error={couriers.error} />
      ) : couriers.data?.items.length === 0 ? (
        <Empty icon="bx-cycling" title="Nenhum estafeta em serviço" />
      ) : (
        <div className="list-group">
          {couriers.data?.items.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`list-group-item list-group-item-action d-flex justify-content-between align-items-center${selected?.id === c.id ? ' active' : ''}`}
              onClick={() => setSelected(c)}
            >
              <span>
                <span className="fw-medium">{fullName(c.firstName, c.lastName)}</span>
                <span className="d-block fs-12 opacity-75">
                  {c.phoneNumber} · {vehicleLabel(c.vehicleType)}
                </span>
              </span>
              <span className="fs-12 opacity-75">Visto {formatDateTime(c.lastLocationAt)}</span>
            </button>
          ))}
        </div>
      )}
    </Modal>
  )
}

function ResolveFailureModal({ delivery, onClose }: { delivery: DeliveryDetail; onClose: () => void }) {
  const [action, setAction] = useState<'REATTEMPT' | 'CANCEL'>('REATTEMPT')
  const [refundDeliveryFee, setRefundDeliveryFee] = useState(false)
  const [restock, setRestock] = useState(true)
  const [note, setNote] = useState('')
  const mutation = useApiMutation(
    () =>
      deliveriesApi.resolveFailure(
        delivery.id,
        action === 'REATTEMPT' ? { action, note: note.trim() || undefined } : { action, refundDeliveryFee, restock, note: note.trim() || undefined },
      ),
    {
      invalidate: [['deliveries'], ['orders'], ['refunds']],
      success: action === 'REATTEMPT' ? 'Nova tentativa registada. O mesmo estafeta mantém a encomenda.' : 'Sub-encomenda cancelada. Reembolso criado.',
      onSuccess: onClose,
    },
  )
  const fieldErr = mutation.error instanceof ApiError ? mutation.error.fieldErrors : {}

  return (
    <Modal
      open
      title={`Resolver falha — ${delivery.subOrderNumber}`}
      onClose={onClose}
      onSubmit={() => mutation.mutate(undefined)}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className={`btn ${action === 'CANCEL' ? 'btn-danger' : 'btn-primary'}`} disabled={mutation.isPending}>
            {mutation.isPending && <span className="spinner-border spinner-border-sm me-1" />}
            {action === 'CANCEL' ? 'Cancelar sub-encomenda' : 'Registar nova tentativa'}
          </button>
        </>
      }
    >
      <div className="alert alert-light border mb-3 fs-13">
        Motivo indicado pelo estafeta: <strong>{failureReasonLabel(delivery.failureReason)}</strong>
        {delivery.failureNote && <> — “{delivery.failureNote}”</>}
      </div>
      <div className="d-flex flex-column gap-2 mb-3">
        <label className={`border rounded p-3 cursor-pointer${action === 'REATTEMPT' ? ' border-primary' : ''}`}>
          <input type="radio" className="form-check-input me-2" checked={action === 'REATTEMPT'} onChange={() => setAction('REATTEMPT')} />
          <strong>Nova tentativa</strong>
          <div className="text-muted fs-13 ms-4">A entrega volta a “Recolhida”; o mesmo estafeta mantém a encomenda e o cliente é notificado.</div>
        </label>
        <label className={`border rounded p-3 cursor-pointer${action === 'CANCEL' ? ' border-danger' : ''}`}>
          <input type="radio" className="form-check-input me-2" checked={action === 'CANCEL'} onChange={() => setAction('CANCEL')} />
          <strong>Cancelar e reembolsar</strong>
          <div className="text-muted fs-13 ms-4">Reembolso = subtotal − desconto (+ taxa de entrega se escolhido).</div>
        </label>
      </div>
      {action === 'CANCEL' && (
        <div className="mb-3 ps-1">
          <div className="form-check form-switch mb-2">
            <input
              id="refund-fee"
              type="checkbox"
              className={`form-check-input${fieldErr.refundDeliveryFee ? ' is-invalid' : ''}`}
              checked={refundDeliveryFee}
              onChange={(e) => setRefundDeliveryFee(e.target.checked)}
            />
            <label className="form-check-label" htmlFor="refund-fee">
              Reembolsar a taxa de entrega ({formatMoney(delivery.fee)})
            </label>
          </div>
          <div className="form-check form-switch">
            <input
              id="restock"
              type="checkbox"
              className={`form-check-input${fieldErr.restock ? ' is-invalid' : ''}`}
              checked={restock}
              onChange={(e) => setRestock(e.target.checked)}
            />
            <label className="form-check-label" htmlFor="restock">
              Repor stock dos artigos
            </label>
          </div>
        </div>
      )}
      <label className="form-label">Nota (opcional)</label>
      <textarea className="form-control" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      {mutation.error !== null && <div className="mt-3 text-danger fs-13">{errorMessage(mutation.error)}</div>}
    </Modal>
  )
}
