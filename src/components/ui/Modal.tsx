import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ApiError } from '../../api/client'
import { ErrorAlert } from './basics'

interface ModalProps {
  open: boolean
  title: ReactNode
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'lg' | 'xl'
  /** When set, body + footer are wrapped in a <form> so Enter submits. */
  onSubmit?: () => void
}

export function Modal({ open, title, onClose, children, footer, size, onSubmit }: ModalProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.classList.add('modal-open')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('modal-open')
    }
  }, [open, onClose])

  if (!open) return null

  const content = (
    <>
      <div className="modal-body">{children}</div>
      {footer && <div className="modal-footer">{footer}</div>}
    </>
  )

  return createPortal(
    <>
      <div
        className="modal fade show d-block"
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose()
        }}
      >
        <div className={`modal-dialog modal-dialog-centered modal-dialog-scrollable${size ? ` modal-${size}` : ''}`}>
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">{title}</h5>
              <button type="button" className="btn-close" aria-label="Fechar" onClick={onClose} />
            </div>
            {onSubmit ? (
              <form
                noValidate
                className="d-contents"
                onSubmit={(e: FormEvent) => {
                  e.preventDefault()
                  onSubmit()
                }}
              >
                {content}
              </form>
            ) : (
              content
            )}
          </div>
        </div>
      </div>
      <div className="modal-backdrop fade show" />
    </>,
    document.body,
  )
}

interface ConfirmModalProps {
  open: boolean
  title: string
  message?: ReactNode
  confirmLabel?: string
  tone?: 'primary' | 'danger' | 'warning' | 'success' | 'dark'
  /** Ask for a free-text reason/note. */
  textLabel?: string
  textRequired?: boolean
  textMaxLength?: number
  pending?: boolean
  error?: unknown
  onConfirm: (text: string) => void
  onClose: () => void
  children?: ReactNode
}

/** Mounted only while open, so the text field starts empty every time the dialog opens. */
export function ConfirmModal(props: ConfirmModalProps) {
  return props.open ? <ConfirmModalBody {...props} /> : null
}

function ConfirmModalBody({
  open,
  title,
  message,
  confirmLabel = 'Confirmar',
  tone = 'primary',
  textLabel,
  textRequired,
  textMaxLength = 500,
  pending,
  error,
  onConfirm,
  onClose,
  children,
}: ConfirmModalProps) {
  const [text, setText] = useState('')
  const [touched, setTouched] = useState(false)

  const missing = !!textLabel && !!textRequired && text.trim() === ''
  const fieldError = error instanceof ApiError ? Object.values(error.fieldErrors)[0] : undefined

  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      onSubmit={() => {
        setTouched(true)
        if (!missing) onConfirm(text.trim())
      }}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose} disabled={pending}>
            Cancelar
          </button>
          <button type="submit" className={`btn btn-${tone}`} disabled={pending}>
            {pending && <span className="spinner-border spinner-border-sm me-1" />}
            {confirmLabel}
          </button>
        </>
      }
    >
      {message && <div className="mb-3">{message}</div>}
      {children}
      {textLabel && (
        <div className="mb-2">
          <label className="form-label">
            {textLabel}
            {textRequired && <span className="text-danger"> *</span>}
          </label>
          <textarea
            className={`form-control${(touched && missing) || fieldError ? ' is-invalid' : ''}`}
            rows={3}
            maxLength={textMaxLength}
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoFocus
          />
          <div className="invalid-feedback">{fieldError ?? 'Campo obrigatório.'}</div>
        </div>
      )}
      {error !== undefined && error !== null && !fieldError && <ErrorAlert error={error} />}
    </Modal>
  )
}
