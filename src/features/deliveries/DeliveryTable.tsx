import { useNavigate } from 'react-router'
import type { DeliverySummary } from '../../api/types'
import { Badge, Icon, StatusBadge } from '../../components/ui/basics'
import { formatDateTime, formatDistance, formatMoney, fullName } from '../../lib/format'
import { failureReasonLabel } from '../../lib/labels'

/** Unclaimed alert threshold (spec 13, UnclaimedDeliveryJob: 15 min). */
export const UNCLAIMED_ALERT_MINUTES = 15

function lastEventAt(d: DeliverySummary): string | null {
  return d.deliveredAt ?? d.failedAt ?? d.pickedUpAt ?? d.assignedAt ?? d.availableAt ?? d.createdAt
}

export function DeliveryTable({ items, hideCourier }: { items: DeliverySummary[]; hideCourier?: boolean }) {
  const navigate = useNavigate()
  return (
    <div className="table-responsive">
      <table className="table align-middle mb-0 table-hover table-centered table-clickable">
        <thead className="bg-light-subtle">
          <tr>
            <th>Sub-encomenda</th>
            <th>Loja → destino</th>
            <th>Estado</th>
            {!hideCourier && <th>Estafeta</th>}
            <th className="text-end">Distância · taxa</th>
            <th>Tempo</th>
          </tr>
        </thead>
        <tbody>
          {items.map((d) => {
            const unclaimed = d.status === 'AVAILABLE' && d.unclaimedMinutes !== null
            const late = unclaimed && (d.unclaimedMinutes ?? 0) >= UNCLAIMED_ALERT_MINUTES
            return (
              <tr key={d.id} onClick={() => navigate(`/deliveries/${d.id}`)}>
                <td>
                  <div className="fw-medium text-dark">{d.subOrderNumber}</div>
                  <div className="text-muted fs-12">{d.orderNumber}</div>
                </td>
                <td>
                  <div className="fw-medium">{d.storeName}</div>
                  <div className="text-muted fs-12">
                    {d.pickupNeighborhood ?? '—'} <Icon name="bx-right-arrow-alt" /> {d.dropoffNeighborhood ?? '—'}
                  </div>
                </td>
                <td>
                  <div className="d-flex flex-wrap gap-1">
                    <StatusBadge kind="delivery" value={d.status} />
                    {d.codeLocked && (
                      <Badge tone="danger">
                        <Icon name="bx-lock" /> Código bloqueado
                      </Badge>
                    )}
                    {d.attemptNumber > 1 && <Badge tone="info">Tentativa {d.attemptNumber}</Badge>}
                  </div>
                  {d.failureReason && <div className="text-danger fs-12 mt-1">{failureReasonLabel(d.failureReason)}</div>}
                </td>
                {!hideCourier && (
                  <td>{d.courier ? fullName(d.courier.firstName, d.courier.lastName) : <span className="text-muted">—</span>}</td>
                )}
                <td className="text-end text-nowrap">
                  <div>{formatDistance(d.distanceMeters)}</div>
                  <div className="text-muted fs-12">{formatMoney(d.fee)}</div>
                </td>
                <td className="text-nowrap">
                  {unclaimed ? (
                    <span className={late ? 'text-danger fw-semibold' : 'text-warning'}>
                      <Icon name="bx-time" /> {d.unclaimedMinutes} min sem estafeta
                    </span>
                  ) : (
                    <span className="text-muted fs-13">{formatDateTime(lastEventAt(d))}</span>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
