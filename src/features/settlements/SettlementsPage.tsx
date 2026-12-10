import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../../api/client'
import { settlementsApi } from '../../api/endpoints'
import type { LedgerEntry, LedgerEntryStatus, MerchantSettlementTotals, PayoutStatus } from '../../api/types'
import { Modal } from '../../components/ui/Modal'
import {
  Badge,
  Card,
  CopyButton,
  Empty,
  ErrorAlert,
  Field,
  Icon,
  Loading,
  PageTitle,
  Pagination,
  StatusBadge,
  Tabs,
} from '../../components/ui/basics'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import {
  businessDateToInstant,
  formatDateTime,
  formatIban,
  formatMoney,
  formatPercent,
  instantToLocalInput,
  localInputToInstant,
  normalizeIban,
  sumMoney,
} from '../../lib/format'
import { useUrlFilters } from '../../lib/hooks'
import { PayoutDetailModal } from './PayoutDetailModal'

const FILTER_KEYS = ['tab', 'merchantId', 'status', 'payoutStatus', 'from', 'to'] as const

export function SettlementsPage() {
  const { values, set, page } = useUrlFilters(FILTER_KEYS)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [payoutOpen, setPayoutOpen] = useState(false)
  const [detailPayoutId, setDetailPayoutId] = useState<string | null>(null)

  const activeTab = values.tab === 'payouts' ? 'payouts' : 'entries'
  const status = (values.status || '') as LedgerEntryStatus | ''
  const payoutStatus = (values.payoutStatus || '') as PayoutStatus | ''
  const range = {
    from: values.from ? (businessDateToInstant(values.from) ?? undefined) : undefined,
    to: values.to ? (businessDateToInstant(values.to, true) ?? undefined) : undefined,
  }

  const totals = useQuery({
    queryKey: ['settlements', 'totals', range],
    queryFn: () => settlementsApi.list({ ...range, size: 1 }),
  })
  const entryFilters = { merchantId: values.merchantId || undefined, status: status || undefined, ...range, page, size: 50 }
  const entries = useQuery({
    queryKey: ['settlements', 'entries', entryFilters],
    queryFn: () => settlementsApi.list(entryFilters),
    placeholderData: keepPreviousData,
    enabled: activeTab === 'entries',
  })
  const payoutFilters = { merchantId: values.merchantId || undefined, status: payoutStatus || undefined, ...range, page, size: 20 }
  const payouts = useQuery({
    queryKey: ['settlements', 'payouts', payoutFilters],
    queryFn: () => settlementsApi.listPayouts(payoutFilters),
    placeholderData: keepPreviousData,
    enabled: activeTab === 'payouts',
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
        subtitle="Entradas do razão por loja (criadas na entrega) e gestão de pagamentos às lojas. As taxas de entrega são receita da plataforma."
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
                  <th>IBAN</th>
                  <th>Titular / Banco</th>
                  <th className="text-end">Por pagar</th>
                  <th className="text-end">Entradas</th>
                  <th className="text-end">Em pagamento</th>
                  <th className="text-end">Já pago</th>
                </tr>
              </thead>
              <tbody>
                {totals.data?.merchants.map((m) => (
                  <tr
                    key={m.merchantProfileId}
                    className={m.merchantProfileId === values.merchantId ? 'table-active' : undefined}
                    onClick={() =>
                      changeFilter({
                        merchantId: m.merchantProfileId,
                        ...(activeTab === 'entries' ? { status: 'PENDING' } : {}),
                      })
                    }
                  >
                    <td className="fw-medium text-dark">{m.storeName}</td>
                    <td className="text-nowrap">
                      {m.iban ? (
                        <span className="d-inline-flex align-items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          <code className="fs-12">{formatIban(m.iban)}</code>
                          <CopyButton value={normalizeIban(m.iban)} label="Copiar IBAN" />
                        </span>
                      ) : (
                        <Badge tone="warning">IBAN não configurado</Badge>
                      )}
                    </td>
                    <td>
                      <div className="fs-13">{m.ibanHolderName || '—'}</div>
                      {m.bankName && <div className="text-muted fs-12">{m.bankName}</div>}
                    </td>
                    <td className="text-end text-nowrap fw-semibold">{formatMoney(m.pending)}</td>
                    <td className="text-end">{m.pendingCount}</td>
                    <td className="text-end text-nowrap text-info">{formatMoney(m.inPayout)}</td>
                    <td className="text-end text-nowrap text-muted">{formatMoney(m.paidOut)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="card">
        <div className="card-header d-flex flex-wrap gap-2 align-items-center pb-2">
          <div className="me-auto">
            <Tabs
              value={activeTab}
              onChange={(nextTab) => changeFilter({ tab: nextTab === 'entries' ? null : 'payouts', page: null })}
              options={[
                { value: 'entries', label: 'Entradas (Razão)' },
                { value: 'payouts', label: 'Pagamentos (Payouts)' },
              ]}
            />
          </div>

          <select className="form-select form-select-sm w-auto" value={values.merchantId} onChange={(e) => changeFilter({ merchantId: e.target.value })}>
            <option value="">Todas as lojas</option>
            {totals.data?.merchants.map((m) => (
              <option key={m.merchantProfileId} value={m.merchantProfileId}>
                {m.storeName}
              </option>
            ))}
          </select>

          {activeTab === 'entries' ? (
            <select className="form-select form-select-sm w-auto" value={status} onChange={(e) => changeFilter({ status: e.target.value })}>
              <option value="">Todos os estados</option>
              <option value="PENDING">Por pagar</option>
              <option value="IN_PAYOUT">Em pagamento</option>
              <option value="PAID_OUT">Pagas</option>
            </select>
          ) : (
            <select className="form-select form-select-sm w-auto" value={payoutStatus} onChange={(e) => changeFilter({ payoutStatus: e.target.value })}>
              <option value="">Todos os estados</option>
              <option value="PENDING">Pendente</option>
              <option value="PROCESSING">Em processamento</option>
              <option value="COMPLETED">Concluído</option>
              <option value="FAILED">Falhou</option>
              <option value="CANCELLED">Cancelado</option>
            </select>
          )}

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

        {activeTab === 'entries' ? (
          <>
            {values.merchantId && (
              <div className="px-3 py-2 border-bottom d-flex flex-wrap align-items-center gap-2 bg-light-subtle">
                <span className="fs-13">
                  {selectedEntries.length > 0 ? (
                    <>
                      <strong>{selectedEntries.length}</strong> entrada(s) seleccionada(s) · <strong>{formatMoney(selectedTotal)}</strong> líquido
                    </>
                  ) : (
                    'Seleccione entradas por pagar desta loja para criar um pagamento.'
                  )}
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-primary ms-auto"
                  disabled={selectedEntries.length === 0}
                  onClick={() => setPayoutOpen(true)}
                >
                  <Icon name="bx-send" className="me-1" /> Criar pagamento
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
          </>
        ) : (
          <>
            {payouts.isLoading ? (
              <Loading />
            ) : payouts.error ? (
              <div className="p-3">
                <ErrorAlert error={payouts.error} onRetry={() => void payouts.refetch()} />
              </div>
            ) : (payouts.data?.items.length ?? 0) === 0 ? (
              <Empty icon="bx-transfer" title="Nenhum pagamento encontrado" />
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0 table-hover table-centered table-clickable">
                  <thead className="bg-light-subtle">
                    <tr>
                      <th>Loja</th>
                      <th>IBAN</th>
                      <th className="text-end">Montante</th>
                      <th>Estado</th>
                      <th>Referência</th>
                      <th>Pago em</th>
                      <th>Criado em</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {payouts.data?.items.map((p) => (
                      <tr key={p.id} onClick={() => setDetailPayoutId(p.id)}>
                        <td>
                          <div className="fw-medium text-dark">{p.storeName}</div>
                          {p.bankName && <div className="text-muted fs-12">{p.bankName}</div>}
                        </td>
                        <td className="text-nowrap">
                          {p.iban ? <code className="fs-12">{formatIban(p.iban)}</code> : <span className="text-muted">—</span>}
                        </td>
                        <td className="text-end text-nowrap fw-semibold">{formatMoney(p.amount)}</td>
                        <td>
                          <StatusBadge kind="payout" value={p.status} />
                        </td>
                        <td>{p.transferReference || p.reference || '—'}</td>
                        <td className="text-nowrap fs-13">{formatDateTime(p.paidAt)}</td>
                        <td className="text-nowrap fs-13">{formatDateTime(p.createdAt)}</td>
                        <td className="text-end">
                          <button
                            type="button"
                            className="btn btn-sm btn-soft-primary"
                            onClick={(e) => {
                              e.stopPropagation()
                              setDetailPayoutId(p.id)
                            }}
                          >
                            Ver detalhe
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {payouts.data && (
              <Pagination
                page={payouts.data.page}
                totalPages={payouts.data.totalPages}
                totalItems={payouts.data.totalItems}
                onChange={(p) => set({ page: String(p) })}
              />
            )}
          </>
        )}
      </div>

      {payoutOpen && values.merchantId && (
        <PayoutModal
          merchantId={values.merchantId}
          merchant={merchant}
          entries={selectedEntries}
          total={selectedTotal}
          onClose={() => setPayoutOpen(false)}
          onDone={() => {
            setSelected(new Set())
            setPayoutOpen(false)
          }}
        />
      )}

      {detailPayoutId && <PayoutDetailModal payoutId={detailPayoutId} onClose={() => setDetailPayoutId(null)} />}

      <p className="text-muted fs-12">
        Ver também: <Link to="/merchants?status=APPROVED">lojas aprovadas</Link>.
      </p>
    </>
  )
}

function PayoutModal({
  merchantId,
  merchant,
  entries,
  total,
  onClose,
  onDone,
}: {
  merchantId: string
  merchant: MerchantSettlementTotals | undefined
  entries: LedgerEntry[]
  total: string
  onClose: () => void
  onDone: () => void
}) {
  const [initialStatus, setInitialStatus] = useState<'PENDING' | 'COMPLETED'>('PENDING')
  const [reference, setReference] = useState('')
  const [paidAt, setPaidAt] = useState(() => instantToLocalInput(new Date().toISOString()))
  const [notes, setNotes] = useState('')
  const [proofUrl, setProofUrl] = useState('')
  const [touched, setTouched] = useState(false)

  const mutation = useApiMutation(settlementsApi.createPayout, {
    invalidate: [['settlements']],
    success: (p) => `Pagamento de ${formatMoney(p.amount)} criado (${p.status}).`,
    onSuccess: onDone,
  })

  const server = mutation.error instanceof ApiError ? mutation.error.fieldErrors : {}
  const paidAtIso = localInputToInstant(paidAt)
  const isFuture = !!paidAtIso && new Date(paidAtIso).getTime() > Date.now()
  const isCompleted = initialStatus === 'COMPLETED'

  const errors = {
    reference: server.reference ?? (touched && isCompleted && !reference.trim() ? 'Obrigatória para concluir já.' : undefined),
    paidAt: server.paidAt ?? (touched && isCompleted && (!paidAtIso || isFuture) ? 'Data obrigatória e não futura.' : undefined),
    notes: server.notes,
    proofUrl: server.proofUrl,
  }

  const invalid = isCompleted && (!reference.trim() || !paidAtIso || isFuture)

  return (
    <Modal
      open
      size="lg"
      title="Criar pagamento à loja"
      onClose={onClose}
      onSubmit={() => {
        setTouched(true)
        if (invalid) return
        mutation.mutate({
          merchantProfileId: merchantId,
          ledgerEntryIds: entries.map((e) => e.id),
          initialStatus,
          reference: isCompleted ? reference.trim() : reference.trim() || undefined,
          paidAt: isCompleted && paidAtIso ? paidAtIso : undefined,
          notes: notes.trim() || undefined,
          proofUrl: proofUrl.trim() || undefined,
        })
      }}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={mutation.isPending}>
            {mutation.isPending && <span className="spinner-border spinner-border-sm me-1" />}
            {isCompleted ? `Registar ${formatMoney(total)}` : `Criar pendente (${formatMoney(total)})`}
          </button>
        </>
      }
    >
      <div className={`p-3 rounded border mb-3 ${merchant?.iban ? 'bg-light-subtle' : 'alert-warning bg-warning-subtle'}`}>
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
          <strong>{merchant?.storeName ?? 'Loja seleccionada'}</strong>
          {merchant?.iban ? (
            <CopyButton value={normalizeIban(merchant.iban)} label="Copiar IBAN" />
          ) : (
            <Badge tone="warning">IBAN não configurado</Badge>
          )}
        </div>
        {merchant?.iban ? (
          <div className="fs-13">
            <div>
              <strong>IBAN:</strong> <code>{formatIban(merchant.iban)}</code>
            </div>
            <div>
              <strong>Titular:</strong> {merchant.ibanHolderName || '—'} · <strong>Banco:</strong> {merchant.bankName || '—'}
            </div>
          </div>
        ) : (
          <div className="fs-13 text-warning-emphasis">
            Esta loja ainda não tem IBAN configurado. Configure os dados bancários na ficha da loja antes de efectuar a transferência.
          </div>
        )}
      </div>

      <p className="mb-3">
        <strong>{entries.length}</strong> entrada(s) seleccionada(s) · total líquido <strong>{formatMoney(total)}</strong>.
      </p>

      {mutation.error !== null && Object.keys(server).length === 0 && <ErrorAlert error={mutation.error} />}

      <div className="mb-3">
        <label className="form-label">Modo de criação</label>
        <div className="d-flex flex-column gap-2">
          <label className="form-check border rounded p-2 px-4 cursor-pointer">
            <input
              type="radio"
              name="payout-initial-status"
              className="form-check-input"
              checked={initialStatus === 'PENDING'}
              onChange={() => setInitialStatus('PENDING')}
            />
            <span className="fw-medium">Criar pagamento pendente</span>
            <span className="d-block text-muted fs-12">
              As entradas passam a “Em pagamento” sem exigir referência bancária imediata. Pode acompanhar a transferência depois.
            </span>
          </label>
          <label className="form-check border rounded p-2 px-4 cursor-pointer">
            <input
              type="radio"
              name="payout-initial-status"
              className="form-check-input"
              checked={initialStatus === 'COMPLETED'}
              onChange={() => setInitialStatus('COMPLETED')}
            />
            <span className="fw-medium">Registar pagamento já efectuado</span>
            <span className="d-block text-muted fs-12">
              As entradas passam directamente a “Pagas”. Requer referência da transferência e data de pagamento.
            </span>
          </label>
        </div>
      </div>

      <div className="row">
        <div className="col-md-6">
          <Field label={isCompleted ? 'Referência da transferência' : 'Referência (opcional)'} required={isCompleted} error={errors.reference}>
            <input className={inputCls(errors.reference)} maxLength={100} value={reference} onChange={(e) => setReference(e.target.value)} />
          </Field>
        </div>
        {isCompleted && (
          <div className="col-md-6">
            <Field label="Data do pagamento (hora de Luanda)" required error={errors.paidAt}>
              <input type="datetime-local" className={inputCls(errors.paidAt)} value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
            </Field>
          </div>
        )}
      </div>

      <Field label="URL do comprovativo (opcional)" error={errors.proofUrl}>
        <input className={inputCls(errors.proofUrl)} maxLength={500} placeholder="https://…" value={proofUrl} onChange={(e) => setProofUrl(e.target.value)} />
      </Field>

      <Field label="Notas (opcional)" error={errors.notes}>
        <textarea className={inputCls(errors.notes)} rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
    </Modal>
  )
}
