import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ordersApi } from '../../api/endpoints'
import type { OrderDetail, OrderMerchantOrder } from '../../api/types'
import { ConfirmModal } from '../../components/ui/Modal'
import { Badge, Card, ErrorAlert, Icon, KeyValue, Loading, PageTitle, StatusBadge } from '../../components/ui/basics'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, formatDistance, formatMoney, formatPercent, fullName, toNumber } from '../../lib/format'
import { cancelReasonLabel, failureReasonLabel, paymentMethodLabel, refundReasonLabel } from '../../lib/labels'
import { StatusTimeline } from '../../components/StatusTimeline'

export function OrderDetailPage() {
  const { id = '' } = useParams()
  const [cancelTarget, setCancelTarget] = useState<OrderMerchantOrder | null>(null)
  const query = useQuery({ queryKey: ['orders', 'detail', id], queryFn: () => ordersApi.get(id) })

  const cancel = useApiMutation(({ moId, note }: { moId: string; note: string }) => ordersApi.cancelMerchantOrder(moId, note), {
    invalidate: [['orders'], ['deliveries'], ['refunds']],
    success: 'Sub-encomenda cancelada. Stock reposto e reembolso criado.',
    onSuccess: () => setCancelTarget(null),
  })

  if (query.isLoading) return <Loading />
  if (query.error || !query.data) return <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
  const o = query.data

  return (
    <>
      <PageTitle
        title={`Encomenda ${o.orderNumber}`}
        subtitle={
          <span className="d-inline-flex gap-2 flex-wrap">
            <StatusBadge kind="orderPayment" value={o.paymentStatus} />
            <StatusBadge kind="orderFulfillment" value={o.fulfillmentStatus} />
            <span>Criada {formatDateTime(o.createdAt)}</span>
          </span>
        }
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Encomendas', to: '/orders' }, { label: o.orderNumber }]}
      />

      <div className="row">
        <div className="col-xl-8">
          {o.merchantOrders.map((mo) => (
            <MerchantOrderCard key={mo.id} mo={mo} onCancel={() => { cancel.reset(); setCancelTarget(mo) }} />
          ))}
          <PaymentsCard order={o} />
          <RefundsCard order={o} />
        </div>
        <div className="col-xl-4">
          <Card title="Totais">
            <KeyValue
              items={[
                ['Subtotal', formatMoney(o.itemsSubtotal)],
                ['Desconto', o.couponCode ? `−${formatMoney(o.discountTotal)} (${o.couponCode})` : `−${formatMoney(o.discountTotal)}`],
                ['Entrega', formatMoney(o.deliveryFeeTotal)],
                [<strong key="t">Total</strong>, <strong key="v">{formatMoney(o.grandTotal)}</strong>],
                ['Reembolsado', <span key="r" className={(toNumber(o.refundedTotal) ?? 0) > 0 ? 'text-danger' : ''}>{formatMoney(o.refundedTotal)}</span>],
              ]}
            />
          </Card>
          <Card title="Cliente">
            <KeyValue
              items={[
                ['Nome', fullName(o.buyer?.firstName, o.buyer?.lastName)],
                ['Telefone', o.buyer?.phoneNumber],
                ['Email', o.buyer?.email],
              ]}
            />
          </Card>
          <Card title="Endereço de entrega">
            {o.deliveryAddress ? (
              <KeyValue
                items={[
                  ['Destinatário', o.deliveryAddress.recipientName],
                  ['Telefone', o.deliveryAddress.recipientPhone],
                  ['Província', o.deliveryAddress.province],
                  ['Município', o.deliveryAddress.municipality],
                  ['Bairro', o.deliveryAddress.neighborhood],
                  ['Rua', o.deliveryAddress.street],
                  ['Edifício', o.deliveryAddress.building],
                  ['Referência', o.deliveryAddress.reference],
                ]}
              />
            ) : (
              <p className="text-muted mb-0">—</p>
            )}
          </Card>
          <Card title="Datas">
            <KeyValue
              items={[
                ['Pagamento expira', formatDateTime(o.expiresAt)],
                ['Paga em', formatDateTime(o.paidAt)],
                ['Expirou em', formatDateTime(o.expiredAt)],
                ['Actualizada', formatDateTime(o.updatedAt)],
              ]}
            />
          </Card>
        </div>
      </div>

      <ConfirmModal
        open={!!cancelTarget}
        title={`Cancelar sub-encomenda ${cancelTarget?.subOrderNumber ?? ''}`}
        tone="danger"
        confirmLabel="Cancelar sub-encomenda"
        message={
          cancelTarget && (
            <>
              <p className="mb-2">
                A sub-encomenda da loja <strong>{cancelTarget.storeName}</strong> é cancelada, o stock é reposto e o cliente é
                reembolsado em <strong>{formatMoney(cancelTarget.total)}</strong> (subtotal − desconto + entrega).
              </p>
              <p className="mb-0 text-muted fs-13">Só é possível antes da recolha pelo estafeta.</p>
            </>
          )
        }
        textLabel="Nota para o histórico"
        textRequired
        pending={cancel.isPending}
        error={cancel.error}
        onClose={() => setCancelTarget(null)}
        onConfirm={(note) => cancelTarget && cancel.mutate({ moId: cancelTarget.id, note })}
      />
    </>
  )
}

function MerchantOrderCard({ mo, onCancel }: { mo: OrderMerchantOrder; onCancel: () => void }) {
  const [showHistory, setShowHistory] = useState(false)
  const d = mo.delivery
  return (
    <Card
      title={
        <span className="d-inline-flex flex-wrap align-items-center gap-2">
          <Icon name="bx-store" />
          <Link to={`/merchants/${mo.merchantProfileId}`}>{mo.storeName}</Link>
          <span className="text-muted fs-13">{mo.subOrderNumber}</span>
          <StatusBadge kind="merchantOrder" value={mo.status} />
        </span>
      }
      actions={
        mo.canAdminCancel ? (
          <button type="button" className="btn btn-sm btn-soft-danger" onClick={onCancel}>
            <Icon name="bx-x" /> Cancelar
          </button>
        ) : undefined
      }
      noBody
    >
      <div className="table-responsive">
        <table className="table mb-0 align-middle">
          <thead className="bg-light-subtle">
            <tr>
              <th>Produto</th>
              <th className="text-end">Preço</th>
              <th className="text-end">Qtd.</th>
              <th className="text-end">Total</th>
            </tr>
          </thead>
          <tbody>
            {mo.items.map((it) => (
              <tr key={it.id}>
                <td>
                  <div className="d-flex align-items-center gap-2">
                    {it.imageUrl ? (
                      <img src={it.imageUrl} alt="" className="avatar-sm rounded object-fit-cover" />
                    ) : (
                      <span className="avatar-sm rounded bg-light d-flex align-items-center justify-content-center">
                        <Icon name="bx-image" className="text-muted" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="fw-medium text-dark">{it.productName}</div>
                      <div className="text-muted fs-12">
                        {it.variantLabel ?? 'Padrão'}
                        {it.sku && ` · ${it.sku}`}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="text-end text-nowrap">
                  {it.regularUnitPrice !== it.unitPrice && (toNumber(it.regularUnitPrice) ?? 0) > (toNumber(it.unitPrice) ?? 0) && (
                    <div className="text-muted text-decoration-line-through fs-12">{formatMoney(it.regularUnitPrice)}</div>
                  )}
                  {formatMoney(it.unitPrice)}
                </td>
                <td className="text-end">{it.quantity}</td>
                <td className="text-end text-nowrap">{formatMoney(it.totalPrice)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card-body border-top">
        <div className="row g-3">
          <div className="col-md-6">
            <h6 className="text-muted text-uppercase fs-12 mb-2">Valores</h6>
            <KeyValue
              items={[
                ['Subtotal', formatMoney(mo.subtotal)],
                [`Desconto${mo.discountFundedBy ? ` (${mo.discountFundedBy === 'PLATFORM' ? 'plataforma' : 'loja'})` : ''}`, `−${formatMoney(mo.discountAmount)}`],
                ['Entrega', formatMoney(mo.deliveryFee)],
                ['Total', <strong key="t">{formatMoney(mo.total)}</strong>],
                [`Comissão (${formatPercent(mo.commissionRate, 2)})`, formatMoney(mo.commissionAmount)],
                ['A pagar à loja', formatMoney(mo.merchantPayout)],
              ]}
            />
          </div>
          <div className="col-md-6">
            <h6 className="text-muted text-uppercase fs-12 mb-2">Entrega</h6>
            {d ? (
              <KeyValue
                items={[
                  ['Estado', <Link key="d" to={`/deliveries/${d.id}`}><StatusBadge kind="delivery" value={d.status} /></Link>],
                  ['Estafeta', d.courierProfileId ? <Link key="c" to={`/couriers/${d.courierProfileId}`}>{d.courierName}</Link> : '—'],
                  ['Distância · taxa', `${formatDistance(d.distanceMeters)} · ${formatMoney(d.fee)}`],
                  ['Código', <span key="code" className="font-monospace">{d.deliveryCode ?? '—'}{d.codeLocked && <Badge tone="danger" className="ms-1">bloqueado</Badge>}</span>],
                  ['Falha', d.failureReason ? `${failureReasonLabel(d.failureReason)}${d.failureNote ? ` — ${d.failureNote}` : ''}` : '—'],
                ]}
              />
            ) : (
              <p className="text-muted mb-0">Sem entrega associada.</p>
            )}
          </div>
        </div>
        {mo.cancelReason && (
          <div className="alert alert-dark mt-3 mb-0 fs-13">
            Cancelada: {cancelReasonLabel(mo.cancelReason)}
            {mo.cancelNote && ` — “${mo.cancelNote}”`} ({formatDateTime(mo.cancelledAt)})
          </div>
        )}
        <button type="button" className="btn btn-link px-0 mt-2" onClick={() => setShowHistory((v) => !v)}>
          <Icon name={showHistory ? 'bx-chevron-up' : 'bx-chevron-down'} /> Histórico de estados ({mo.statusHistory.length})
        </button>
        {showHistory && (
          <div className="mt-2">
            <StatusTimeline entries={mo.statusHistory} kind="merchantOrder" />
          </div>
        )}
      </div>
    </Card>
  )
}

function PaymentsCard({ order }: { order: OrderDetail }) {
  return (
    <Card title={`Pagamentos · ${paymentMethodLabel(order.paymentMethod)}`} noBody>
      {order.payments.length === 0 ? (
        <div className="card-body text-muted">Sem tentativas de pagamento.</div>
      ) : (
        <div className="table-responsive">
          <table className="table mb-0 align-middle">
            <thead className="bg-light-subtle">
              <tr>
                <th>#</th>
                <th>Método</th>
                <th>Estado</th>
                <th className="text-end">Valor</th>
                <th>Detalhe</th>
                <th>Data</th>
              </tr>
            </thead>
            <tbody>
              {order.payments.map((p) => (
                <tr key={p.id}>
                  <td>{p.attemptNumber}</td>
                  <td>{paymentMethodLabel(p.method)}</td>
                  <td>
                    <StatusBadge kind="payment" value={p.status} />
                  </td>
                  <td className="text-end text-nowrap">{formatMoney(p.amount)}</td>
                  <td className="fs-13">
                    {p.referenceNumber && (
                      <div>
                        Entidade {p.referenceEntity} · Ref. <span className="font-monospace">{p.referenceNumber}</span>
                      </div>
                    )}
                    {p.maskedPhoneNumber && <div>Telefone {p.maskedPhoneNumber}</div>}
                    {p.failureMessage && <div className="text-danger">{p.failureCode}: {p.failureMessage}</div>}
                    {p.providerPaymentId && <div className="text-muted fs-12">{p.provider} · {p.providerPaymentId}</div>}
                  </td>
                  <td className="text-nowrap fs-13">
                    {formatDateTime(p.createdAt)}
                    {p.paidAt && <div className="text-success fs-12">Pago {formatDateTime(p.paidAt)}</div>}
                    {!p.paidAt && p.expiresAt && <div className="text-muted fs-12">Expira {formatDateTime(p.expiresAt)}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}

function RefundsCard({ order }: { order: OrderDetail }) {
  if (order.refunds.length === 0) return null
  return (
    <Card title="Reembolsos" noBody actions={<Link to="/refunds" className="btn btn-sm btn-light">Ver todos</Link>}>
      <div className="table-responsive">
        <table className="table mb-0 align-middle">
          <thead className="bg-light-subtle">
            <tr>
              <th>Sub-encomenda</th>
              <th>Motivo</th>
              <th>Estado</th>
              <th className="text-end">Valor</th>
              <th>Referência</th>
              <th>Data</th>
            </tr>
          </thead>
          <tbody>
            {order.refunds.map((r) => (
              <tr key={r.id}>
                <td>{r.subOrderNumber ?? '—'}</td>
                <td>{refundReasonLabel(r.reason)}</td>
                <td>
                  <Link to={`/refunds/${r.id}`}>
                    <StatusBadge kind="refund" value={r.status} />
                  </Link>
                </td>
                <td className="text-end text-nowrap">{formatMoney(r.amount)}</td>
                <td className="fs-13">{r.manualReference ?? r.providerRefundId ?? '—'}</td>
                <td className="text-nowrap fs-13">{formatDateTime(r.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
