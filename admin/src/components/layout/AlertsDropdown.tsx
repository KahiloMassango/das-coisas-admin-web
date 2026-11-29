import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { notificationsApi } from '../../api/endpoints'
import type { AppNotification } from '../../api/types'
import { formatDateTime } from '../../lib/format'
import { alertKindLabel } from '../../lib/labels'
import { Icon, Spinner } from '../ui/basics'
import { useDropdown } from './useDropdown'

const KIND_ICON: Record<string, [string, string]> = {
  UNCLAIMED_DELIVERY: ['bx-time', 'warning'],
  CODE_LOCKED: ['bx-lock', 'danger'],
  DELIVERY_FAILED: ['bx-error', 'danger'],
  REFUND_MANUAL_REQUIRED: ['bx-undo', 'warning'],
  REFUND_FAILED: ['bx-error-circle', 'danger'],
}

const notificationsKey = ['notifications'] as const

/** ADMIN_ALERT inbox (GET /me/notifications, decision #88). Deep links are Admin Web paths (/deliveries/{id}, /refunds/{id}). */
export function AlertsDropdown() {
  const dd = useDropdown()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: notificationsKey,
    queryFn: () => notificationsApi.list(undefined, 30),
    refetchInterval: 60_000,
  })
  const items = data?.items ?? []
  const unread = items.filter((n) => !n.readAt).length

  async function open(n: AppNotification) {
    dd.setOpen(false)
    if (!n.readAt) {
      try {
        await notificationsApi.markRead(n.id)
      } finally {
        void qc.invalidateQueries({ queryKey: notificationsKey })
      }
    }
    if (n.deepLink && n.deepLink.startsWith('/')) navigate(n.deepLink)
  }

  async function markAll() {
    await notificationsApi.markAllRead()
    void qc.invalidateQueries({ queryKey: notificationsKey })
  }

  return (
    <div className="dropdown topbar-item" ref={dd.ref}>
      <button
        type="button"
        className="topbar-button position-relative"
        onClick={dd.toggle}
        aria-expanded={dd.open}
        aria-label="Alertas"
      >
        <Icon name="bx-bell" className="fs-24 align-middle" />
        {unread > 0 && (
          <span className="position-absolute topbar-badge fs-10 translate-middle badge bg-danger rounded-pill">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      <div className={`dropdown-menu py-0 dropdown-lg dropdown-menu-end${dd.open ? ' show' : ''}`} style={{ right: 0, top: '100%' }}>
        <div className="p-3 border-bottom border-dashed d-flex align-items-center justify-content-between">
          <h6 className="m-0 fs-16 fw-semibold">Alertas</h6>
          {unread > 0 && (
            <button type="button" className="btn btn-link btn-sm p-0 text-dark text-decoration-underline" onClick={() => void markAll()}>
              Marcar todos como lidos
            </button>
          )}
        </div>
        <div className="alerts-scroll">
          {isLoading && (
            <div className="p-3 text-center">
              <Spinner small />
            </div>
          )}
          {!isLoading && items.length === 0 && <div className="p-3 text-center text-muted">Sem alertas.</div>}
          {items.map((n) => {
            const kind = typeof n.data?.kind === 'string' ? n.data.kind : ''
            const [icon, tone] = KIND_ICON[kind] ?? ['bx-bell', 'primary']
            return (
              <button
                type="button"
                key={n.id}
                className={`dropdown-item py-3 border-bottom text-wrap d-flex gap-2${n.readAt ? '' : ' bg-light-subtle'}`}
                onClick={() => void open(n)}
              >
                <span className={`avatar-sm flex-shrink-0 rounded-circle bg-${tone} bg-opacity-10 d-flex align-items-center justify-content-center`}>
                  <Icon name={icon} className={`fs-20 text-${tone}`} />
                </span>
                <span className="flex-grow-1 text-start">
                  <span className="d-block fw-medium">
                    {n.title || alertKindLabel(kind)}
                    {!n.readAt && <span className="badge bg-primary ms-1 fs-10">novo</span>}
                  </span>
                  <span className="d-block text-muted fs-13">{n.body}</span>
                  <span className="d-block text-muted fs-12 mt-1">{formatDateTime(n.createdAt)}</span>
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
