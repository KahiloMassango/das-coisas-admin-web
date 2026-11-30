import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { ApiError } from '../../api/client'
import { couponsApi } from '../../api/endpoints'
import type { Coupon, CouponRequest, CouponType } from '../../api/types'
import { Modal } from '../../components/ui/Modal'
import { Empty, ErrorAlert, Field, Icon, Loading, PageTitle, Pagination, SearchInput, StatusBadge, Badge } from '../../components/ui/basics'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, formatMoney, instantToLocalInput, localInputToInstant, toNumber } from '../../lib/format'
import { useDebounced, useUrlFilters } from '../../lib/hooks'

const FILTER_KEYS = ['active', 'q'] as const

function couponValue(c: Coupon): string {
  return c.type === 'PERCENTAGE' ? `${toNumber(c.value)} %` : formatMoney(c.value)
}

function windowState(c: Coupon): ['Agendado' | 'Em vigor' | 'Expirado', 'info' | 'success' | 'dark'] {
  const now = Date.now()
  if (now < new Date(c.startsAt).getTime()) return ['Agendado', 'info']
  if (now >= new Date(c.endsAt).getTime()) return ['Expirado', 'dark']
  return ['Em vigor', 'success']
}

export function CouponsPage() {
  const { values, set, page } = useUrlFilters(FILTER_KEYS)
  const [search, setSearch] = useState(values.q)
  const q = useDebounced(search)
  const [editing, setEditing] = useState<Coupon | 'new' | null>(null)

  useEffect(() => {
    if (q !== values.q) set({ q })
  }, [q, values.q, set])

  const filters = { isActive: values.active === '' ? undefined : values.active === 'true', q: q || undefined, page, size: 20 }
  const query = useQuery({ queryKey: ['coupons', 'list', filters], queryFn: () => couponsApi.list(filters), placeholderData: keepPreviousData })

  return (
    <>
      <PageTitle
        title="Cupões da plataforma"
        subtitle="Descontos financiados pela plataforma, válidos em todas as lojas."
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Cupões' }]}
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
            <Icon name="bx-plus" className="me-1" /> Novo cupão
          </button>
        }
      />
      <div className="card">
        <div className="card-header d-flex flex-wrap gap-2 align-items-center">
          <select className="form-select form-select-sm w-auto" value={values.active} onChange={(e) => set({ active: e.target.value })}>
            <option value="">Todos</option>
            <option value="true">Activos</option>
            <option value="false">Inactivos</option>
          </select>
          <div className="ms-auto">
            <SearchInput value={search} onChange={setSearch} placeholder="Código…" />
          </div>
        </div>
        {query.isLoading ? (
          <Loading />
        ) : query.error ? (
          <div className="p-3">
            <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
          </div>
        ) : query.data?.items.length === 0 ? (
          <Empty icon="bx-purchase-tag" title="Nenhum cupão" />
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0 table-hover table-centered table-clickable">
              <thead className="bg-light-subtle">
                <tr>
                  <th>Código</th>
                  <th>Desconto</th>
                  <th>Subtotal mínimo</th>
                  <th>Validade</th>
                  <th>Utilizações</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {query.data?.items.map((c) => {
                  const [wLabel, wTone] = windowState(c)
                  return (
                    <tr key={c.id} onClick={() => setEditing(c)}>
                      <td>
                        <code className="fs-14 fw-semibold">{c.code}</code>
                      </td>
                      <td>
                        <div className="fw-medium">{couponValue(c)}</div>
                        {c.maxDiscount && <div className="text-muted fs-12">máx. {formatMoney(c.maxDiscount)}</div>}
                      </td>
                      <td>{c.minSubtotal ? formatMoney(c.minSubtotal) : '—'}</td>
                      <td className="fs-13 text-nowrap">
                        <div>{formatDateTime(c.startsAt)}</div>
                        <div className="text-muted">até {formatDateTime(c.endsAt)}</div>
                      </td>
                      <td>
                        {c.usedCount}
                        {c.usageLimitTotal ? ` / ${c.usageLimitTotal}` : ''}
                        <div className="text-muted fs-12">{c.usageLimitPerUser} por cliente</div>
                      </td>
                      <td>
                        <div className="d-flex flex-wrap gap-1">
                          <StatusBadge kind="active" value={c.isActive} />
                          {c.isActive && <Badge tone={wTone}>{wLabel}</Badge>}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {query.data && (
          <Pagination
            page={query.data.page}
            totalPages={query.data.totalPages}
            totalItems={query.data.totalItems}
            onChange={(p) => set({ page: String(p) })}
          />
        )}
      </div>
      {editing && <CouponFormModal coupon={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function CouponFormModal({ coupon, onClose }: { coupon: Coupon | null; onClose: () => void }) {
  const [form, setForm] = useState(() => ({
    code: coupon?.code ?? '',
    type: (coupon?.type ?? 'PERCENTAGE') as CouponType,
    value: coupon ? String(toNumber(coupon.value) ?? '') : '',
    maxDiscount: coupon?.maxDiscount ? String(toNumber(coupon.maxDiscount)) : '',
    minSubtotal: coupon?.minSubtotal ? String(toNumber(coupon.minSubtotal)) : '',
    startsAt: instantToLocalInput(coupon?.startsAt ?? new Date().toISOString()),
    endsAt: instantToLocalInput(coupon?.endsAt ?? new Date(Date.now() + 7 * 86_400_000).toISOString()),
    usageLimitTotal: coupon?.usageLimitTotal ? String(coupon.usageLimitTotal) : '',
    usageLimitPerUser: String(coupon?.usageLimitPerUser ?? 1),
    isActive: coupon?.isActive ?? true,
  }))
  const [touched, setTouched] = useState(false)
  const mutation = useApiMutation(
    (body: CouponRequest) => (coupon ? couponsApi.update(coupon.id, body) : couponsApi.create(body)),
    { invalidate: [['coupons']], success: coupon ? 'Cupão actualizado.' : 'Cupão criado.', onSuccess: onClose },
  )
  const server = mutation.error instanceof ApiError ? mutation.error.fieldErrors : {}

  const num = (s: string) => (s.trim() === '' ? null : Number(s.replace(',', '.')))
  const startsAt = localInputToInstant(form.startsAt)
  const endsAt = localInputToInstant(form.endsAt)
  const v = num(form.value)
  const local: Record<string, string | undefined> = {
    code: !coupon && !/^[A-Z0-9_-]{3,30}$/.test(form.code) ? '3 a 30 caracteres: letras maiúsculas, dígitos, - ou _.' : undefined,
    value:
      v === null || !(v > 0) ? 'Deve ser maior que zero.' : form.type === 'PERCENTAGE' && v > 100 ? 'A percentagem não pode exceder 100.' : undefined,
    maxDiscount: form.type === 'PERCENTAGE' && num(form.maxDiscount) !== null && !(num(form.maxDiscount)! > 0) ? 'Deve ser maior que zero.' : undefined,
    minSubtotal: num(form.minSubtotal) !== null && num(form.minSubtotal)! < 0 ? 'Não pode ser negativo.' : undefined,
    startsAt: !startsAt ? 'Obrigatória.' : undefined,
    endsAt: !endsAt ? 'Obrigatória.' : startsAt && endsAt <= startsAt ? 'Deve ser posterior ao início.' : undefined,
    usageLimitPerUser: !(Number(form.usageLimitPerUser) >= 1) ? 'Pelo menos 1.' : undefined,
  }
  const err = (k: string) => server[k] ?? (touched ? local[k] : undefined)
  const upd = (k: keyof typeof form, val: string | boolean) => setForm((f) => ({ ...f, [k]: val }))

  return (
    <Modal
      open
      size="lg"
      title={coupon ? `Cupão ${coupon.code}` : 'Novo cupão da plataforma'}
      onClose={onClose}
      onSubmit={() => {
        setTouched(true)
        if (Object.values(local).some(Boolean)) return
        const money = (s: string) => (num(s) === null ? null : num(s)!.toFixed(2))
        mutation.mutate({
          ...(coupon ? { version: coupon.version } : { code: form.code }),
          type: form.type,
          value: v!.toFixed(2),
          maxDiscount: form.type === 'PERCENTAGE' ? money(form.maxDiscount) : null,
          minSubtotal: money(form.minSubtotal),
          startsAt: startsAt!,
          endsAt: endsAt!,
          usageLimitTotal: form.usageLimitTotal ? Number(form.usageLimitTotal) : null,
          usageLimitPerUser: Number(form.usageLimitPerUser),
          isActive: form.isActive,
        })
      }}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={mutation.isPending}>
            Guardar
          </button>
        </>
      }
    >
      {mutation.error !== null && Object.keys(server).length === 0 && <ErrorAlert error={mutation.error} />}
      {coupon && (
        <p className="text-muted fs-13">
          Utilizado {coupon.usedCount} vez(es). O código não pode ser alterado; para desactivar, desligue “Activo”.
        </p>
      )}
      <div className="row">
        <div className="col-md-6">
          <Field label="Código" required={!coupon} error={err('code')}>
            <input
              className={inputCls(err('code'))}
              value={form.code}
              disabled={!!coupon}
              maxLength={30}
              onChange={(e) => upd('code', e.target.value.toUpperCase().replace(/\s+/g, ''))}
              autoFocus={!coupon}
            />
          </Field>
        </div>
        <div className="col-md-6">
          <Field label="Tipo" required>
            <select className="form-select" value={form.type} onChange={(e) => upd('type', e.target.value)}>
              <option value="PERCENTAGE">Percentagem</option>
              <option value="FIXED_AMOUNT">Valor fixo (Kz)</option>
            </select>
          </Field>
        </div>
        <div className="col-md-4">
          <Field label={form.type === 'PERCENTAGE' ? 'Percentagem' : 'Valor (Kz)'} required error={err('value')}>
            <input type="number" step="0.01" min="0" className={inputCls(err('value'))} value={form.value} onChange={(e) => upd('value', e.target.value)} />
          </Field>
        </div>
        <div className="col-md-4">
          <Field label="Desconto máximo (Kz)" error={err('maxDiscount')} hint={form.type === 'FIXED_AMOUNT' ? 'Só para percentagem.' : 'Opcional.'}>
            <input
              type="number"
              step="0.01"
              min="0"
              className={inputCls(err('maxDiscount'))}
              value={form.type === 'PERCENTAGE' ? form.maxDiscount : ''}
              disabled={form.type !== 'PERCENTAGE'}
              onChange={(e) => upd('maxDiscount', e.target.value)}
            />
          </Field>
        </div>
        <div className="col-md-4">
          <Field label="Subtotal mínimo (Kz)" error={err('minSubtotal')} hint="Opcional.">
            <input type="number" step="0.01" min="0" className={inputCls(err('minSubtotal'))} value={form.minSubtotal} onChange={(e) => upd('minSubtotal', e.target.value)} />
          </Field>
        </div>
        <div className="col-md-6">
          <Field label="Início (hora de Luanda)" required error={err('startsAt')}>
            <input type="datetime-local" className={inputCls(err('startsAt'))} value={form.startsAt} onChange={(e) => upd('startsAt', e.target.value)} />
          </Field>
        </div>
        <div className="col-md-6">
          <Field label="Fim (exclusivo)" required error={err('endsAt')}>
            <input type="datetime-local" className={inputCls(err('endsAt'))} value={form.endsAt} onChange={(e) => upd('endsAt', e.target.value)} />
          </Field>
        </div>
        <div className="col-md-6">
          <Field label="Limite total de utilizações" error={err('usageLimitTotal')} hint="Vazio = ilimitado.">
            <input type="number" min="1" className={inputCls(err('usageLimitTotal'))} value={form.usageLimitTotal} onChange={(e) => upd('usageLimitTotal', e.target.value)} />
          </Field>
        </div>
        <div className="col-md-6">
          <Field label="Limite por cliente" required error={err('usageLimitPerUser')}>
            <input type="number" min="1" className={inputCls(err('usageLimitPerUser'))} value={form.usageLimitPerUser} onChange={(e) => upd('usageLimitPerUser', e.target.value)} />
          </Field>
        </div>
      </div>
      <div className="form-check form-switch">
        <input id="coupon-active" type="checkbox" className="form-check-input" checked={form.isActive} onChange={(e) => upd('isActive', e.target.checked)} />
        <label className="form-check-label" htmlFor="coupon-active">
          Activo
        </label>
      </div>
    </Modal>
  )
}
