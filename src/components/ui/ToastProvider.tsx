import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { ToastContext, type ToastTone } from './toast'

interface ToastItem {
  id: number
  message: string
  tone: ToastTone
}

const ICONS: Record<ToastTone, string> = {
  success: 'bx-check-circle',
  danger: 'bx-error-circle',
  warning: 'bx-error',
  info: 'bx-info-circle',
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => setItems((all) => all.filter((t) => t.id !== id)), [])

  const push = useCallback(
    (message: string, tone: ToastTone = 'success') => {
      const id = nextId.current++
      setItems((all) => [...all.slice(-3), { id, message, tone }])
      setTimeout(() => dismiss(id), tone === 'danger' ? 8000 : 4000)
    },
    [dismiss],
  )

  const api = useMemo(() => ({ push }), [push])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-container position-fixed top-0 end-0 p-3" style={{ zIndex: 2000 }} aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast show align-items-center text-bg-${t.tone} border-0 mb-2`} role="status">
            <div className="d-flex">
              <div className="toast-body d-flex align-items-start gap-2">
                <i className={`bx ${ICONS[t.tone]} fs-18`} />
                <span>{t.message}</span>
              </div>
              <button
                type="button"
                className="btn-close btn-close-white me-2 m-auto"
                aria-label="Fechar"
                onClick={() => dismiss(t.id)}
              />
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
