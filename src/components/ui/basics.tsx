import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../../api/client'
import { statusLabel, type StatusKind, type Tone } from '../../lib/labels'
import { errorMessage } from './helpers'

export function Icon({ name, className = '' }: { name: string; className?: string }) {
  const set = name.startsWith('bxs-') || name.startsWith('bx-') ? 'bx' : ''
  return <i className={`${set} ${name} ${className}`.trim()} aria-hidden="true" />
}

export interface Crumb {
  label: string
  to?: string
}

export function PageTitle({ title, subtitle, crumbs, actions }: { title: string; subtitle?: ReactNode; crumbs?: Crumb[]; actions?: ReactNode }) {
  return (
    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
      <div>
        {crumbs && crumbs.length > 0 && (
          <nav aria-label="breadcrumb">
            <ol className="breadcrumb mb-1 fs-13">
              {crumbs.map((c, i) => (
                <li key={i} className={`breadcrumb-item${c.to ? '' : ' active'}`}>
                  {c.to ? <Link to={c.to}>{c.label}</Link> : c.label}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <h4 className="mb-0 fw-semibold text-dark">{title}</h4>
        {subtitle && <div className="text-muted fs-13 mt-1">{subtitle}</div>}
      </div>
      {actions && <div className="d-flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Badge({ tone, children, className = '' }: { tone: Tone; children: ReactNode; className?: string }) {
  return <span className={`badge badge-soft-${tone} px-2 py-1 fs-12 ${className}`.trim()}>{children}</span>
}

export function StatusBadge({ kind, value }: { kind: StatusKind; value: string | boolean | null | undefined }) {
  const [label, tone] = statusLabel(kind, value)
  return <Badge tone={tone}>{label}</Badge>
}

export function Spinner({ small }: { small?: boolean }) {
  return <span className={`spinner-border text-primary${small ? ' spinner-border-sm' : ''}`} role="status" aria-label="A carregar" />
}

export function Loading({ label = 'A carregar…' }: { label?: string }) {
  return (
    <div className="d-flex align-items-center justify-content-center gap-2 py-5 text-muted">
      <Spinner small /> {label}
    </div>
  )
}

export function Empty({ icon = 'bx-package', title = 'Sem resultados', children }: { icon?: string; title?: string; children?: ReactNode }) {
  return (
    <div className="text-center py-5 text-muted">
      <Icon name={icon} className="fs-1 d-block mb-2 opacity-50" />
      <div className="fw-medium">{title}</div>
      {children && <div className="fs-13 mt-1">{children}</div>}
    </div>
  )
}

export function ErrorAlert({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  if (!error) return null
  const code = error instanceof ApiError ? error.code : null
  const fields = error instanceof ApiError ? error.fieldErrors : {}
  return (
    <div className="alert alert-danger d-flex align-items-start gap-2 mb-3" role="alert">
      <Icon name="bx-error-circle" className="fs-20" />
      <div className="flex-grow-1">
        <div>{errorMessage(error)}</div>
        {Object.keys(fields).length > 0 && (
          <ul className="mb-0 mt-1 ps-3 fs-13">
            {Object.entries(fields).map(([k, v]) => (
              <li key={k}>
                <code>{k}</code>: {v}
              </li>
            ))}
          </ul>
        )}
        {code && <div className="fs-12 opacity-75 mt-1">{code}</div>}
      </div>
      {onRetry && (
        <button type="button" className="btn btn-sm btn-outline-danger" onClick={onRetry}>
          Tentar novamente
        </button>
      )}
    </div>
  )
}

export function ConflictBanner({ error, onReload }: { error: unknown; onReload: () => void }) {
  if (!(error instanceof ApiError) || error.code !== 'CONCURRENT_MODIFICATION') return null
  return (
    <div className="alert alert-warning d-flex align-items-center justify-content-between gap-2 mb-3" role="alert">
      <div className="d-flex align-items-center gap-2">
        <Icon name="bx-error" className="fs-20" />
        <span>Este registo foi alterado por outro utilizador. Recarregar?</span>
      </div>
      <button type="button" className="btn btn-sm btn-warning text-nowrap" onClick={onReload}>
        <Icon name="bx-refresh" className="me-1" /> Recarregar
      </button>
    </div>
  )
}

export function Pagination({
  page,
  totalPages,
  totalItems,
  onChange,
}: {
  page: number
  totalPages: number
  totalItems?: number
  onChange: (page: number) => void
}) {
  if (totalPages <= 1 && totalItems === undefined) return null
  const pages: number[] = []
  const start = Math.max(0, Math.min(page - 2, totalPages - 5))
  for (let i = start; i < Math.min(totalPages, start + 5); i++) pages.push(i)
  return (
    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 px-3 py-2 border-top">
      <span className="text-muted fs-13">{totalItems !== undefined ? `${totalItems} registo(s)` : ''}</span>
      {totalPages > 1 && (
        <ul className="pagination pagination-sm mb-0">
          <li className={`page-item${page === 0 ? ' disabled' : ''}`}>
            <button type="button" className="page-link" onClick={() => onChange(page - 1)} aria-label="Anterior">
              <Icon name="bx-chevron-left" />
            </button>
          </li>
          {pages.map((p) => (
            <li key={p} className={`page-item${p === page ? ' active' : ''}`}>
              <button type="button" className="page-link" onClick={() => onChange(p)}>
                {p + 1}
              </button>
            </li>
          ))}
          <li className={`page-item${page >= totalPages - 1 ? ' disabled' : ''}`}>
            <button type="button" className="page-link" onClick={() => onChange(page + 1)} aria-label="Seguinte">
              <Icon name="bx-chevron-right" />
            </button>
          </li>
        </ul>
      )}
    </div>
  )
}

export function LoadMore({ hasMore, loading, onClick }: { hasMore: boolean; loading: boolean; onClick: () => void }) {
  if (!hasMore) return null
  return (
    <div className="text-center py-2 border-top">
      <button type="button" className="btn btn-sm btn-light" onClick={onClick} disabled={loading}>
        {loading ? <Spinner small /> : 'Carregar mais'}
      </button>
    </div>
  )
}

export function Card({
  title,
  actions,
  children,
  bodyClassName = '',
  noBody,
  className = '',
}: {
  title?: ReactNode
  actions?: ReactNode
  children: ReactNode
  bodyClassName?: string
  noBody?: boolean
  className?: string
}) {
  return (
    <div className={`card ${className}`.trim()}>
      {(title || actions) && (
        <div className="card-header d-flex flex-wrap align-items-center justify-content-between gap-2">
          {title && <h4 className="card-title mb-0">{title}</h4>}
          {actions && <div className="d-flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {noBody ? children : <div className={`card-body ${bodyClassName}`.trim()}>{children}</div>}
    </div>
  )
}

export function KeyValue({ items }: { items: [label: ReactNode, value: ReactNode][] }) {
  return (
    <dl className="row mb-0 kv-list">
      {items.map(([k, v], i) => (
        <div key={i} className="col-12 d-flex justify-content-between gap-3 py-1 border-bottom border-dashed">
          <dt className="fw-normal text-muted mb-0">{k}</dt>
          <dd className="mb-0 text-end text-dark">{v ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Field({
  label,
  error,
  hint,
  required,
  children,
  className = 'mb-3',
}: {
  label: ReactNode
  error?: string
  hint?: ReactNode
  required?: boolean
  children: ReactNode
  className?: string
}) {
  return (
    <div className={className}>
      <label className="form-label">
        {label}
        {required && <span className="text-danger"> *</span>}
      </label>
      {children}
      {error && <div className="invalid-feedback d-block">{error}</div>}
      {hint && !error && <div className="form-text">{hint}</div>}
    </div>
  )
}

export function CopyButton({ value, label = 'Copiar' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      className="btn btn-sm btn-soft-primary"
      onClick={() => {
        void navigator.clipboard?.writeText(value).then(() => {
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        })
      }}
    >
      <Icon name={copied ? 'bx-check' : 'bx-copy'} /> {copied ? 'Copiado' : label}
    </button>
  )
}

export function Tabs<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (value: T) => void
  options: { value: T; label: ReactNode; count?: number | string | null }[]
}) {
  return (
    <div className="tabs-scroll">
    <ul className="nav nav-underline flex-nowrap" role="tablist">
      {options.map((o) => (
        <li key={o.value} className="nav-item">
          <button
            type="button"
            role="tab"
            aria-selected={o.value === value}
            className={`nav-link text-nowrap${o.value === value ? ' active' : ''}`}
            onClick={() => onChange(o.value)}
          >
            {o.label}
            {o.count !== undefined && o.count !== null && (
              <span className="badge bg-light text-dark ms-1">{o.count}</span>
            )}
          </button>
        </li>
      ))}
    </ul>
    </div>
  )
}

export function SearchInput({ value, onChange, placeholder = 'Pesquisar…' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="position-relative search-input">
      <Icon name="bx-search" className="position-absolute top-50 translate-middle-y ms-2 text-muted" />
      <input
        type="search"
        className="form-control form-control-sm ps-4"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}

export function StatTile({
  icon,
  label,
  value,
  tone = 'primary',
  to,
  hint,
}: {
  icon: string
  label: string
  value: ReactNode
  tone?: Tone
  to?: string
  hint?: ReactNode
}) {
  const body = (
    <div className="card-body">
      <div className="d-flex align-items-center justify-content-between gap-2">
        <div className="min-w-0">
          <p className="text-muted mb-1 text-truncate">{label}</p>
          <h3 className="text-dark mb-0 text-nowrap">{value}</h3>
          {hint && <div className="fs-12 text-muted mt-1">{hint}</div>}
        </div>
        <div className={`avatar-md bg-${tone} bg-opacity-10 rounded flex-shrink-0`}>
          <Icon name={icon} className={`avatar-title fs-32 text-${tone}`} />
        </div>
      </div>
    </div>
  )
  return to ? (
    <Link to={to} className="card text-decoration-none stat-tile h-100">
      {body}
    </Link>
  ) : (
    <div className="card h-100">{body}</div>
  )
}
