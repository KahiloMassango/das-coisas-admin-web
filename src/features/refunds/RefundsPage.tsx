import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { refundsApi } from '../../api/endpoints'
import type { AdminRefund, RefundStatus } from '../../api/types'
import { ConfirmModal } from '../../components/ui/Modal'
import { Empty, ErrorAlert, Icon, Loading, PageTitle, Pagination, StatusBadge, Tabs } from '../../components/ui/basics'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, formatMoney } from '../../lib/format'
import { useUrlFilters } from '../../lib/hooks'
import { refundReasonLabel } from '../../lib/labels'

const TABS: { value: RefundStatus | 'ALL'; label: string }[] = [
  { value: 'MANUAL_REQUIRED', label: 'Acção manual' },
  { value: 'FAILED', label: 'Falhados' },
  { value: 'PENDING', label: 'Pendentes' },
  { value: 'SUCCEEDED', label: 'Concluídos' },
  { value: 'MANUAL_COMPLETED', label: 'Concluídos manualmente' },
  { value: 'ALL', label: 'Todos' },
]

const FILTER_KEYS = ['status'] as const

export function RefundsPage() {
  const { id: highlightId } = useParams()
  const { values, set, page } = useUrlFilters(FILTER_KEYS)
  // Deep links from alerts (/refunds/{id}) open the full list so the refund is visible whatever its status.
  const status = (values.status || (highlightId ? 'ALL' : 'MANUAL_REQUIRED')) as RefundStatus | 'ALL'
  const [manual, setManual] = useState<AdminRefund | null>(null)
  const [retry, setRetry] = useState<AdminRefund | null>(null)

  const counts = {
    MANUAL_REQUIRED: useQuery({
      queryKey: ['refunds', 'list', { status: 'MANUAL_REQUIRED', size: 1 }],
      queryFn: () => refundsApi.list({ status: 'MANUAL_REQUIRED', size: 1 }),
    }).data?.totalItems,
    FAILED: useQuery({
      queryKey: ['refunds', 'list', { status: 'FAILED', size: 1 }],
      queryFn: () => refundsApi.list({ status: 'FAILED', size: 1 }),
    }).data?.totalItems,
  }

  const filters = { status: status === 'ALL' ? undefined : status, page, size: 20 }
  const query = useQuery({
    queryKey: ['refunds', 'list', filters],
    queryFn: () => refundsApi.list(filters),
    placeholderData: keepPreviousData,
  })

  const manualMutation = useApiMutation(({ id, ref }: { id: string; ref: string }) => refundsApi.manualComplete(id, ref), {
    invalidate: [['refunds'], ['orders']],
    success: 'Reembolso marcado como concluído manualmente.',
    onSuccess: () => setManual(null),
  })
  const retryMutation = useApiMutation((id: string) => refundsApi.retry(id), {
    invalidate: [['refunds'], ['orders']],
    success: 'Reembolso colocado novamente em processamento.',
    onSuccess: () => setRetry(null),
  })

  const highlighted = highlightId ? query.data?.items.find((r) => r.id === highlightId) : undefined

  return (
    <>
      <PageTitle
        title="Reembolsos"
        subtitle="Reembolsos que exigem acção manual (gateway sem suporte) ou que falharam após 5 tentativas."
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Reembolsos' }]}
      />
      <div className="alert alert-light border fs-13">
        <Icon name="bx-info-circle" className="me-1" />
        Os pagamentos de cada encomenda estão no detalhe da encomenda. O backend ainda não expõe uma listagem global de
        pagamentos (<code>GET /admin/payments</code>).
      </div>
      {highlightId && !query.isLoading && !highlighted && (
        <div className="alert alert-warning fs-13">O reembolso indicado não está nesta página da listagem.</div>
      )}
      <div className="card">
        <div className="card-header pb-0 border-bottom-0">
          <Tabs
            value={status}
            onChange={(v) => set({ status: v })}
            options={TABS.map((t) => ({ ...t, count: t.value === 'MANUAL_REQUIRED' ? counts.MANUAL_REQUIRED : t.value === 'FAILED' ? counts.FAILED : undefined }))}
          />
        </div>
        {query.isLoading ? (
          <Loading />
        ) : query.error ? (
          <div className="p-3">
            <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
          </div>
        ) : query.data?.items.length === 0 ? (
          <Empty icon="bx-undo" title="Sem reembolsos nesta situação" />
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0 table-centered">
              <thead className="bg-light-subtle">
                <tr>
                  <th>Encomenda</th>
                  <th>Motivo</th>
                  <th className="text-end">Valor</th>
                  <th>Estado</th>
                  <th>Tentativas</th>
                  <th>Referência / erro</th>
                  <th>Criado</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {query.data?.items.map((r) => (
                  <tr key={r.id} className={r.id === highlightId ? 'table-warning' : undefined}>
                    <td>
                      <Link to={`/orders/${r.orderId}`} className="fw-medium">
                        {r.orderNumber}
                      </Link>
                      <div className="text-muted fs-12">{r.subOrderNumber ?? 'Encomenda inteira'}</div>
                    </td>
                    <td>{refundReasonLabel(r.reason)}</td>
                    <td className="text-end text-nowrap fw-medium">{formatMoney(r.amount)}</td>
                    <td>
                      <StatusBadge kind="refund" value={r.status} />
                    </td>
                    <td className="fs-13">
                      {r.attempts}
                      {r.nextAttemptAt && r.status === 'PENDING' && <div className="text-muted fs-12">Próxima: {formatDateTime(r.nextAttemptAt)}</div>}
                    </td>
                    <td className="fs-13">
                      {r.manualReference && <div>Manual: {r.manualReference}</div>}
                      {r.providerRefundId && <div className="text-muted">{r.providerRefundId}</div>}
                      {r.failureMessage && <div className="text-danger">{r.failureMessage}</div>}
                      {!r.manualReference && !r.providerRefundId && !r.failureMessage && '—'}
                    </td>
                    <td className="text-nowrap fs-13">{formatDateTime(r.createdAt)}</td>
                    <td className="text-end text-nowrap">
                      {r.status === 'MANUAL_REQUIRED' && (
                        <button type="button" className="btn btn-sm btn-primary" onClick={() => { manualMutation.reset(); setManual(r) }}>
                          <Icon name="bx-check" /> Concluir manualmente
                        </button>
                      )}
                      {r.status === 'FAILED' && (
                        <button type="button" className="btn btn-sm btn-soft-primary" onClick={() => { retryMutation.reset(); setRetry(r) }}>
                          <Icon name="bx-refresh" /> Tentar novamente
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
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

      <ConfirmModal
        open={!!manual}
        title="Concluir reembolso manualmente"
        message={
          manual && (
            <>
              Confirme que devolveu <strong>{formatMoney(manual.amount)}</strong> ao cliente da encomenda <strong>{manual.orderNumber}</strong>{' '}
              por outro meio (ex.: transferência) e indique a referência da operação.
            </>
          )
        }
        textLabel="Referência da operação"
        textRequired
        textMaxLength={100}
        confirmLabel="Marcar como concluído"
        pending={manualMutation.isPending}
        error={manualMutation.error}
        onClose={() => setManual(null)}
        onConfirm={(ref) => manual && manualMutation.mutate({ id: manual.id, ref })}
      />
      <ConfirmModal
        open={!!retry}
        title="Tentar reembolso novamente"
        message={retry && <>O reembolso de {formatMoney(retry.amount)} volta à fila de processamento automático.</>}
        confirmLabel="Tentar novamente"
        pending={retryMutation.isPending}
        error={retryMutation.error}
        onClose={() => setRetry(null)}
        onConfirm={() => retry && retryMutation.mutate(retry.id)}
      />
    </>
  )
}
