import type { DeliveryHistoryEntry } from '../api/types'
import { formatDateTime } from '../lib/format'
import { actorLabel, statusLabel } from '../lib/labels'

export function StatusTimeline({ entries, kind = 'delivery' }: { entries: DeliveryHistoryEntry[]; kind?: 'delivery' | 'merchantOrder' }) {
  if (entries.length === 0) return <p className="text-muted mb-0">Sem histórico.</p>
  return (
    <ul className="timeline-list">
      {[...entries]
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((h, i) => (
          <li key={i}>
            <div className="d-flex flex-wrap justify-content-between gap-2">
              <span className="fw-medium text-dark">
                {h.fromStatus ? `${statusLabel(kind, h.fromStatus)[0]} → ` : ''}
                {statusLabel(kind, h.toStatus)[0]}
              </span>
              <span className="text-muted fs-12">{formatDateTime(h.createdAt)}</span>
            </div>
            <div className="text-muted fs-13">
              {actorLabel(h.actorType)}
              {h.reason && ` · ${h.reason}`}
            </div>
            {h.note && <div className="fs-13">“{h.note}”</div>}
          </li>
        ))}
    </ul>
  )
}
