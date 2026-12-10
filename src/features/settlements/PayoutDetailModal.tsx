import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { ApiError } from '../../api/client'
import { settlementsApi } from '../../api/endpoints'
import type { Payout, PayoutStatus, UpdatePayoutStatusRequest } from '../../api/types'
import { Modal } from '../../components/ui/Modal'
import { Badge, ConflictBanner, CopyButton, ErrorAlert, Field, Icon, KeyValue, Loading, StatusBadge } from '../../components/ui/basics'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, formatIban, formatMoney, instantToLocalInput, localInputToInstant, normalizeIban } from '../../lib/format'

type TargetStatus = UpdatePayoutStatusRequest['status']

interface TransitionMeta {
  to: TargetStatus
  label: string
  tone: 'info' | 'success' | 'danger' | 'dark'
  icon: string
}

function allowedTransitions(status: PayoutStatus): TransitionMeta[] {
  switch (status) {
    case 'PENDING':
      return [
        { to: 'PROCESSING', label: 'Iniciar transferência', tone: 'info', icon: 'bx-transfer' },
        { to: 'COMPLETED', label: 'Concluir', tone: 'success', icon: 'bx-check-circle' },
        { to: 'CANCELLED', label: 'Cancelar', tone: 'dark', icon: 'bx-x-circle' },
      ]
    case 'PROCESSING':
      return [
        { to: 'COMPLETED', label: 'Concluir', tone: 'success', icon: 'bx-check-circle' },
        { to: 'FAILED', label: 'Marcar como falhado', tone: 'danger', icon: 'bx-error-circle' },
        { to: 'CANCELLED', label: 'Cancelar', tone: 'dark', icon: 'bx-x-circle' },
      ]
    default:
      return []
  }
}

export function PayoutDetailModal({ payoutId, onClose }: { payoutId: string; onClose: () => void }) {
  const query = useQuery({
    queryKey: ['settlements', 'payout', payoutId],
    queryFn: () => settlementsApi.getPayout(payoutId),
  })

  return (
    <Modal open size="lg" title="Detalhe do pagamento" onClose={onClose} footer={<button type="button" className="btn btn-light" onClick={onClose}>Fechar</button>}>
      {query.isLoading ? (
        <Loading />
      ) : query.error || !query.data ? (
        <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <PayoutDetailBody key={`${query.data.id}:${query.data.version}`} payout={query.data} onReload={() => void query.refetch()} />
      )}
    </Modal>
  )
}

function PayoutDetailBody({ payout: p, onReload }: { payout: Payout; onReload: () => void }) {
  const [target, setTarget] = useState<TargetStatus | null>(null)
  const [transferReference, setTransferReference] = useState(p.transferReference ?? p.reference ?? '')
  const [paidAt, setPaidAt] = useState(() => instantToLocalInput(p.paidAt ?? new Date().toISOString()))
  const [proofUrl, setProofUrl] = useState(p.proofUrl ?? '')
  const [failureReason, setFailureReason] = useState('')
  const [notes, setNotes] = useState(p.notes ?? '')
  const [touched, setTouched] = useState(false)

  const mutation = useApiMutation(
    (body: UpdatePayoutStatusRequest) => settlementsApi.updatePayoutStatus(p.id, body),
    {
      invalidate: [['settlements']],
      refreshOnConflict: false,
      success: 'Estado do pagamento actualizado.',
      onSuccess: () => setTarget(null),
    },
  )

  const transitions = allowedTransitions(p.status)
  const snapshotNorm = normalizeIban(p.ibanSnapshot ?? '')
  const currentNorm = normalizeIban(p.currentIban ?? '')
  const ibanChanged = snapshotNorm !== currentNorm && (!!snapshotNorm || !!currentNorm)

  const paidAtIso = localInputToInstant(paidAt)
  const isFuturePaidAt = !!paidAtIso && new Date(paidAtIso).getTime() > Date.now()
  const needsReference = target === 'COMPLETED' && !p.reference && !transferReference.trim()
  const needsFailureReason = target === 'FAILED' && !failureReason.trim()

  const server = mutation.error instanceof ApiError ? mutation.error.fieldErrors : {}
  const errors = {
    transferReference: server.transferReference ?? (touched && needsReference ? 'Obrigatória para concluir o pagamento.' : undefined),
    paidAt: server.paidAt ?? (touched && target === 'COMPLETED' && isFuturePaidAt ? 'Não pode ser futura.' : undefined),
    failureReason: server.failureReason ?? (touched && needsFailureReason ? 'Indique o motivo da falha.' : undefined),
    proofUrl: server.proofUrl,
    notes: server.notes,
  }

  function submitTransition() {
    if (!target) return
    setTouched(true)
    if (needsReference || needsFailureReason || (target === 'COMPLETED' && isFuturePaidAt)) return

    const body: UpdatePayoutStatusRequest = {
      status: target,
      version: p.version,
      notes: notes.trim() || undefined,
    }
    if (target === 'COMPLETED') {
      if (transferReference.trim()) body.transferReference = transferReference.trim()
      if (paidAtIso) body.paidAt = paidAtIso
      if (proofUrl.trim()) body.proofUrl = proofUrl.trim()
    }
    if (target === 'FAILED') {
      body.failureReason = failureReason.trim()
    }
    mutation.mutate(body)
  }

  return (
    <>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-3 mb-3 border-bottom">
        <div>
          <h5 className="mb-1">{p.storeName}</h5>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <StatusBadge kind="payout" value={p.status} />
            <span className="fw-semibold fs-16">{formatMoney(p.amount)}</span>
            <span className="text-muted fs-12">v{p.version}</span>
          </div>
        </div>
        <div className="text-end text-muted fs-12">
          <div>Criado: {formatDateTime(p.createdAt)}</div>
          {p.processedAt && <div>Processado: {formatDateTime(p.processedAt)}</div>}
          {p.paidAt && <div>Pago: {formatDateTime(p.paidAt)}</div>}
        </div>
      </div>

      {ibanChanged && (
        <div className="alert alert-warning mb-3">
          <div className="fw-semibold mb-1">
            <Icon name="bx-error" className="me-1" /> O IBAN actual da loja difere do registado neste lote
          </div>
          <div className="fs-13">
            <div>
              <strong>IBAN no lote:</strong> <code>{formatIban(p.ibanSnapshot)}</code> ({p.ibanHolderNameSnapshot ?? '—'} · {p.bankNameSnapshot ?? '—'})
            </div>
            <div>
              <strong>IBAN actual da loja:</strong> <code>{formatIban(p.currentIban)}</code> ({p.currentIbanHolderName ?? '—'} · {p.currentBankName ?? '—'})
            </div>
          </div>
        </div>
      )}

      <div className="row g-3 mb-3">
        <div className="col-md-6">
          <div className="p-3 bg-light-subtle rounded border h-100">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <strong className="fs-13 text-uppercase text-muted">Dados bancários (snapshot)</strong>
              {p.ibanSnapshot ? <CopyButton value={normalizeIban(p.ibanSnapshot)} label="Copiar IBAN" /> : <Badge tone="warning">Sem IBAN</Badge>}
            </div>
            <KeyValue
              items={[
                ['IBAN', p.ibanSnapshot ? <code key="iban">{formatIban(p.ibanSnapshot)}</code> : '—'],
                ['Titular', p.ibanHolderNameSnapshot],
                ['Banco', p.bankNameSnapshot],
              ]}
            />
          </div>
        </div>
        <div className="col-md-6">
          <div className="p-3 bg-light-subtle rounded border h-100">
            <strong className="fs-13 text-uppercase text-muted d-block mb-2">Referências e notas</strong>
            <KeyValue
              items={[
                ['Ref. inicial', p.reference],
                ['Ref. transferência', p.transferReference],
                [
                  'Comprovativo',
                  p.proofUrl ? (
                    <a href={p.proofUrl} target="_blank" rel="noreferrer">
                      Abrir ligação <Icon name="bx-link-external" />
                    </a>
                  ) : (
                    '—'
                  ),
                ],
                ['Notas', p.notes],
                ...(p.failureReason ? ([['Motivo da falha', <span key="fail" className="text-danger">{p.failureReason}</span>]] as [string, React.ReactNode][]) : []),
              ]}
            />
          </div>
        </div>
      </div>

      <div className="mb-3">
        <strong className="fs-13 d-block mb-2">Entradas do razão incluídas ({p.ledgerEntryIds.length})</strong>
        <div className="border rounded p-2 bg-light-subtle" style={{ maxHeight: 140, overflowY: 'auto' }}>
          {p.ledgerEntryIds.length === 0 ? (
            <span className="text-muted fs-12">Nenhuma entrada associada.</span>
          ) : (
            <div className="d-flex flex-wrap gap-1">
              {p.ledgerEntryIds.map((entryId) => (
                <code key={entryId} className="fs-11 bg-body border rounded px-1">
                  {entryId}
                </code>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConflictBanner
        error={mutation.error}
        onReload={() => {
          mutation.reset()
          onReload()
        }}
      />
      {mutation.error !== null &&
        !(mutation.error instanceof ApiError && mutation.error.code === 'CONCURRENT_MODIFICATION') &&
        Object.keys(server).length === 0 && <ErrorAlert error={mutation.error} />}

      {transitions.length > 0 ? (
        <div className="border rounded p-3">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
            <strong className="fs-14">Actualizar estado</strong>
            <div className="d-flex flex-wrap gap-2">
              {transitions.map((t) => (
                <button
                  key={t.to}
                  type="button"
                  className={`btn btn-sm ${target === t.to ? `btn-${t.tone}` : `btn-soft-${t.tone}`}`}
                  onClick={() => {
                    mutation.reset()
                    setTouched(false)
                    setTarget(target === t.to ? null : t.to)
                  }}
                >
                  <Icon name={t.icon} className="me-1" />
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {target && (
            <div className="pt-2 border-top mt-2">
              {(target === 'FAILED' || target === 'CANCELLED') && (
                <div className="alert alert-warning py-2 fs-13 mb-3">
                  Ao marcar este pagamento como {target === 'FAILED' ? 'falhado' : 'cancelado'}, todas as entradas em estado{' '}
                  <strong>Em pagamento</strong> regressam a <strong>Por pagar</strong>.
                </div>
              )}

              {target === 'COMPLETED' && (
                <div className="row">
                  <div className="col-md-6">
                    <Field label="Referência da transferência" required={!p.reference} error={errors.transferReference}>
                      <input
                        className={inputCls(errors.transferReference)}
                        maxLength={100}
                        value={transferReference}
                        onChange={(e) => setTransferReference(e.target.value)}
                      />
                    </Field>
                  </div>
                  <div className="col-md-6">
                    <Field label="Data do pagamento (Luanda)" error={errors.paidAt}>
                      <input type="datetime-local" className={inputCls(errors.paidAt)} value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
                    </Field>
                  </div>
                  <div className="col-12">
                    <Field label="URL do comprovativo (opcional)" error={errors.proofUrl}>
                      <input className={inputCls(errors.proofUrl)} maxLength={500} placeholder="https://…" value={proofUrl} onChange={(e) => setProofUrl(e.target.value)} />
                    </Field>
                  </div>
                </div>
              )}

              {target === 'FAILED' && (
                <Field label="Motivo da falha" required error={errors.failureReason}>
                  <textarea
                    className={inputCls(errors.failureReason)}
                    rows={2}
                    maxLength={500}
                    value={failureReason}
                    onChange={(e) => setFailureReason(e.target.value)}
                  />
                </Field>
              )}

              <Field label="Notas (opcional)" error={errors.notes}>
                <textarea className={inputCls(errors.notes)} rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </Field>

              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-sm btn-light" onClick={() => setTarget(null)} disabled={mutation.isPending}>
                  Cancelar
                </button>
                <button type="button" className="btn btn-sm btn-primary" disabled={mutation.isPending} onClick={submitTransition}>
                  {mutation.isPending && <span className="spinner-border spinner-border-sm me-1" />}
                  Confirmar transição
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="alert alert-light border mb-0 fs-13">
          Este pagamento encontra-se num estado terminal (<strong>{p.status}</strong>) e não permite novas transições.
        </div>
      )}
    </>
  )
}
