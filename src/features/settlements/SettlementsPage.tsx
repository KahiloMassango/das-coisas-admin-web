import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../../api/client'
import { settlementsApi } from '../../api/endpoints'
import type { LedgerEntry, LedgerEntryStatus } from '../../api/types'
import { Modal } from '../../components/ui/Modal'
import { Card, Empty, ErrorAlert, Field, Icon, Loading, PageTitle, Pagination, StatusBadge } from '../../components/ui/basics'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import {
  businessDateToInstant,
  formatDateTime,
  formatMoney,
  formatPercent,
  instantToLocalInput,
  localInputToInstant,
  toNumber,
} from '../../lib/format'
import { useUrlFilters } from '../../lib/hooks'

const FILTER_KEYS = ['merchantId', 'status', 'from', 'to'] as const

/** Sum money strings in integer cents (never floats for money, spec 1.3). */
function sumMoney(values: string[]): string {
  const cents = values.reduce((acc, v) => acc + Math.round((toNumber(v) ?? 0) * 100), 0)
  return (cents / 100).toFixed(2)
}

export function SettlementsPage() {
  const { values, set, page } = useUrlFilters(FILTER_KEYS)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [payoutOpen, setPayoutOpen] = useState(false)

  const status = (values.status || '') as LedgerEntryStatus | ''
  const range = {
    from: values.from ? (businessDateToInstant(values.from) ?? undefined) : undefined,
    to: values.to ? (businessDateToInstant(values.to, true) ?? undefined) : undefined,
  }

  const totals = useQuery({
    queryKey: ['settlements', 'totals', range],
    queryFn: () => settlementsApi.list({ ...range, size: 1 }),
  })
  const filters = { merchantId: values.merchantId || undefined, status: status || undefined, ...range, page, size: 50 }
  const entries = useQuery({
    queryKey: ['settlements', 'entries', filters],
    queryFn: () => settlementsApi.list(filters),
    placeholderData: keepPreviousData,
  })

  const merchant = totals.data?.merchants.find((m) => m.merchantProfileId === values.merchantId)
  const pageEntries = useMemo(() => entries.data?.entries.items ?? [], [entries.data])
  const selectable = values.merchantId ? pageEntries.filter((e) => e.status === 'PENDING') : []
  const selectedEntries = useMemo(() => pageEntries.filter((e) => selected.has(e.id)), [pageEntries, selected])
  const selectedTotal = sumMoney(selectedEntries.map((e) => e.netAmount))

  function changeFilter(patch: Parameters<typeof set>[0]) {
    setSelected(new Set())
    set(patch)
  }

  function toggle(e: LedgerEntry) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(e.id)) next.delete(e.id)
      else next.add(e.id)
      return next
    })
  }

  const allSelected = selectable.length > 0 && selectable.every((e) => selected.has(e.id))

  return (
    <>
      <PageTitle
        title="Liquidações"
        subtitle="Entradas do razão por loja (criadas na entrega) e pagamentos às lojas. As taxas de entrega são receita da plataforma."
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Liquidações' }]}
      />

      <Card title="Totais por loja" noBody>
        {totals.isLoading ? (
          <Loading />
        ) : totals.error ? (
          <div className="p-3">
            <ErrorAlert error={totals.error} />
          </div>
        ) : totals.data?.merchants.length === 0 ? (
          <Empty icon="bx-wallet" title="Ainda não há entradas de liquidação" />
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0 table-hover table-clickable">
              <thead className="bg-light-subtle">
                <tr>
                  <th>Loja</th>
                  <th className="text-end">Por pagar</th>
                  <th className="text-end">Entradas pendentes</th>
                  <th className="text-end">Já pago</th>
                </tr>
              </thead>
              <tbody>
                {totals.data?.merchants.map((m) => (
                  <tr
                    key={m.merchantProfileId}
                    className={m.merchantProfileId === values.merchantId ? 'table-active' : undefined}
                    onClick={() => changeFilter({ merchantId: m.merchantProfileId, status: 'PENDING' })}
                  >
                    <td className="fw-medium text-dark">{m.storeName}</td>
                    <td className="text-end text-nowrap fw-semibold">{formatMoney(m.pending)}</td>
                    <td className="text-end">{m.pendingCount}</td>
                    <td className="text-end text-nowrap text-muted">{formatMoney(m.paidOut)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="card">
        <div className="card-header d-flex flex-wrap gap-2 align-items-center">
          <h4 className="card-title mb-0 me-auto">Entradas</h4>
          <select className="form-select form-select-sm w-auto" value={values.merchantId} onChange={(e) => changeFilter({ merchantId: e.target.value })}>
            <option value="">Todas as lojas</option>
            {totals.data?.merchants.map((m) => (
              <option key={m.merchantProfileId} value={m.merchantProfileId}>
                {m.storeName}
              </option>
            ))}
          </select>
          <select className="form-select form-select-sm w-auto" value={status} onChange={(e) => changeFilter({ status: e.target.value })}>
            <option value="">Todos os estados</option>
            <option value="PENDING">Por pagar</option>
            <option value="PAID_OUT">Pagas</option>
          </select>
          <input
            type="date"
            className="form-control form-control-sm w-auto"
            value={values.from}
            onChange={(e) => changeFilter({ from: e.target.value })}
            aria-label="Desde"
          />
          <input
            type="date"
            className="form-control form-control-sm w-auto"
            value={values.to}
            onChange={(e) => changeFilter({ to: e.target.value })}
            aria-label="Até"
          />
        </div>

        {values.merchantId && (
          <div className="px-3 py-2 border-bottom d-flex flex-wrap align-items-center gap-2 bg-light-subtle">
            <span className="fs-13">
              {selectedEntries.length > 0 ? (
                <>
                  <strong>{selectedEntries.length}</strong> entrada(s) seleccionada(s) · <strong>{formatMoney(selectedTotal)}</strong> líquido
                </>
              ) : (
                'Seleccione entradas por pagar desta loja para registar um pagamento.'
              )}
            </span>
            <button
              type="button"
              className="btn btn-sm btn-primary ms-auto"
              disabled={selectedEntries.length === 0}
              onClick={() => setPayoutOpen(true)}
            >
              <Icon name="bx-send" className="me-1" /> Registar pagamento
            </button>
          </div>
        )}

        {entries.isLoading ? (
          <Loading />
        ) : entries.error ? (
          <div className="p-3">
            <ErrorAlert error={entries.error} onRetry={() => void entries.refetch()} />
          </div>
        ) : pageEntries.length === 0 ? (
          <Empty icon="bx-wallet" title="Sem entradas para estes filtros" />
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0 table-centered">
              <thead className="bg-light-subtle">
                <tr>
                  {values.merchantId && (
                    <th style={{ width: 36 }}>
                      <input
                        type="checkbox"
                        className="form-check-input"
                        checked={allSelected}
                        disabled={selectable.length === 0}
                        onChange={() => setSelected(allSelected ? new Set() : new Set(selectable.map((e) => e.id)))}
                        aria-label="Seleccionar todas"
                      />
                    </th>
                  )}
                  <th>Sub-encomenda</th>
                  {!values.merchantId && <th>Loja</th>}
                  <th className="text-end">Bruto</th>
                  <th className="text-end">Comissão</th>
                  <th className="text-end">Líquido</th>
                  <th>Estado</th>
                  <th>Entregue</th>
                </tr>
              </thead>
              <tbody>
                {pageEntries.map((e) => (
                  <tr key={e.id}>
                    {values.merchantId && (
                      <td>
                        {e.status === 'PENDING' && (
                          <input type="checkbox" className="form-check-input" checked={selected.has(e.id)} onChange={() => toggle(e)} aria-label="Seleccionar" />
                        )}
                      </td>
                    )}
                    <td className="fw-medium">{e.subOrderNumber}</td>
                    {!values.merchantId && <td>{e.storeName}</td>}
                    <td className="text-end text-nowrap">{formatMoney(e.grossAmount)}</td>
                    <td className="text-end text-nowrap text-muted">
                      {formatMoney(e.commissionAmount)} <span className="fs-12">({formatPercent(e.commissionRate, 2)})</span>
                    </td>
                    <td className="text-end text-nowrap fw-semibold">{formatMoney(e.netAmount)}</td>
                    <td>
                      <StatusBadge kind="ledger" value={e.status} />
                      {e.payoutReference && <div className="text-muted fs-12">Ref. {e.payoutReference}</div>}
                    </td>
                    <td className="text-nowrap fs-13">{formatDateTime(e.deliveredAt ?? e.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {entries.data && (
          <Pagination
            page={entries.data.entries.page}
            totalPages={entries.data.entries.totalPages}
            totalItems={entries.data.entries.totalItems}
            onChange={(p) => {
              setSelected(new Set())
              set({ page: String(p) })
            }}
          />
        )}
      </div>

      {payoutOpen && values.merchantId && (
        <PayoutModal
          merchantId={values.merchantId}
          storeName={merchant?.storeName ?? ''}
          entries={selectedEntries}
          total={selectedTotal}
          onClose={() => setPayoutOpen(false)}
          onDone={() => {
            setSelected(new Set())
            setPayoutOpen(false)
          }}
        />
      )}
      <p className="text-muted fs-12">
        Ver também: <Link to="/merchants?status=APPROVED">lojas aprovadas</Link>.
      </p>
    </>
  )
}

function PayoutModal({
  merchantId,
  storeName,
  entries,
  total,
  onClose,
  onDone,
}: {
  merchantId: string
  storeName: string
  entries: LedgerEntry[]
  total: string
  onClose: () => void
  onDone: () => void
}) {
  const [reference, setReference] = useState('')
  const [paidAt, setPaidAt] = useState(() => instantToLocalInput(new Date().toISOString()))
  const [touched, setTouched] = useState(false)
  const [future, setFuture] = useState(false)
  const mutation = useApiMutation(settlementsApi.createPayout, {
    invalidate: [['settlements']],
    success: (p) => `Pagamento de ${formatMoney(p.amount)} registado.`,
    onSuccess: onDone,
  })
  const server = mutation.error instanceof ApiError ? mutation.error.fieldErrors : {}
  const paidAtIso = localInputToInstant(paidAt)
  const errors = {
    reference: server.reference ?? (touched && !reference.trim() ? 'Obrigatória.' : undefined),
    paidAt:
      server.paidAt ??
      (touched && (!paidAtIso || future) ? 'Data obrigatória e não futura.' : undefined),
  }

  return (
    <Modal
      open
      title="Registar pagamento à loja"
      onClose={onClose}
      onSubmit={() => {
        setTouched(true)
        const isFuture = !!paidAtIso && new Date(paidAtIso).getTime() > Date.now()
        setFuture(isFuture)
        if (!reference.trim() || !paidAtIso || isFuture) return
        mutation.mutate({ merchantProfileId: merchantId, ledgerEntryIds: entries.map((e) => e.id), reference: reference.trim(), paidAt: paidAtIso })
      }}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={mutation.isPending}>
            {mutation.isPending && <span className="spinner-border spinner-border-sm me-1" />}
            Registar {formatMoney(total)}
          </button>
        </>
      }
    >
      <p>
        <strong>{storeName}</strong> · {entries.length} entrada(s) · total líquido <strong>{formatMoney(total)}</strong>.
      </p>
      <p className="text-muted fs-13">
        As entradas passam a “Pagas”. Se alguma já tiver sido paga entretanto, nada é registado e a lista é actualizada.
      </p>
      {mutation.error !== null && Object.keys(server).length === 0 && <ErrorAlert error={mutation.error} />}
      <Field label="Referência da transferência" required error={errors.reference}>
        <input className={inputCls(errors.reference)} maxLength={100} value={reference} onChange={(e) => setReference(e.target.value)} autoFocus />
      </Field>
      <Field label="Data do pagamento (hora de Luanda)" required error={errors.paidAt}>
        <input type="datetime-local" className={inputCls(errors.paidAt)} value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
      </Field>
    </Modal>
  )
}
