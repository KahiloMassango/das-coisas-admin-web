import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { reviewsApi } from '../../api/endpoints'
import type { AdminReview, ReviewStatus } from '../../api/types'
import { ConfirmModal } from '../../components/ui/Modal'
import { Empty, ErrorAlert, Icon, Loading, PageTitle, Pagination, StatusBadge, Tabs } from '../../components/ui/basics'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime } from '../../lib/format'
import { useUrlFilters } from '../../lib/hooks'

const FILTER_KEYS = ['status', 'rating', 'merchantId', 'productId'] as const

function Stars({ rating }: { rating: number }) {
  return (
    <span className="text-warning text-nowrap" aria-label={`${rating} estrelas`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name={i <= rating ? 'bxs-star' : 'bx-star'} />
      ))}
    </span>
  )
}

export function ReviewsPage() {
  const { values, set, page } = useUrlFilters(FILTER_KEYS)
  const status = (values.status || '') as ReviewStatus | ''
  const [target, setTarget] = useState<{ review: AdminReview; to: ReviewStatus } | null>(null)

  const filters = {
    status: status || undefined,
    rating: values.rating ? Number(values.rating) : undefined,
    merchantId: values.merchantId || undefined,
    productId: values.productId || undefined,
    page,
    size: 20,
  }
  const query = useQuery({ queryKey: ['reviews', 'list', filters], queryFn: () => reviewsApi.list(filters), placeholderData: keepPreviousData })

  const mutation = useApiMutation(
    ({ id, to, reason }: { id: string; to: ReviewStatus; reason: string }) => reviewsApi.changeStatus(id, to, reason),
    {
      invalidate: [['reviews']],
      success: (r) => (r.status === 'HIDDEN' ? 'Avaliação ocultada.' : 'Avaliação publicada novamente.'),
      onSuccess: () => setTarget(null),
    },
  )

  return (
    <>
      <PageTitle
        title="Avaliações"
        subtitle="Moderação das avaliações de produtos (apenas estrelas). Avaliações ocultas deixam de contar na média."
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Avaliações' }]}
      />
      <div className="card">
        <div className="card-header d-flex flex-wrap align-items-end gap-2 pb-0 border-bottom-0">
          <Tabs
            value={status}
            onChange={(v) => set({ status: v })}
            options={[
              { value: '', label: 'Todas' },
              { value: 'PUBLISHED', label: 'Publicadas' },
              { value: 'HIDDEN', label: 'Ocultas' },
            ]}
          />
          <div className="ms-auto mb-2 d-flex gap-2 align-items-center">
            {(values.merchantId || values.productId) && (
              <button type="button" className="btn btn-sm btn-light" onClick={() => set({ merchantId: null, productId: null })}>
                <Icon name="bx-x" /> Limpar filtro de loja/produto
              </button>
            )}
            <select className="form-select form-select-sm w-auto" value={values.rating} onChange={(e) => set({ rating: e.target.value })}>
              <option value="">Todas as estrelas</option>
              {[1, 2, 3, 4, 5].map((r) => (
                <option key={r} value={r}>
                  {r} estrela{r > 1 ? 's' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
        {query.isLoading ? (
          <Loading />
        ) : query.error ? (
          <div className="p-3">
            <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
          </div>
        ) : query.data?.items.length === 0 ? (
          <Empty icon="bx-star" title="Sem avaliações" />
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0 table-centered">
              <thead className="bg-light-subtle">
                <tr>
                  <th>Produto</th>
                  <th>Loja</th>
                  <th>Autor</th>
                  <th>Avaliação</th>
                  <th>Estado</th>
                  <th>Data</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {query.data?.items.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <button type="button" className="btn btn-link p-0 text-start fw-medium" onClick={() => set({ productId: r.productId })}>
                        {r.productName}
                      </button>
                      {r.variantLabel && <div className="text-muted fs-12">{r.variantLabel}</div>}
                    </td>
                    <td>
                      <Link to={`/merchants/${r.merchantProfileId}`}>{r.storeName}</Link>
                    </td>
                    <td>{r.authorName ?? '—'}</td>
                    <td>
                      <Stars rating={r.rating} />
                    </td>
                    <td>
                      <StatusBadge kind="review" value={r.status} />
                      {r.hiddenReason && <div className="text-muted fs-12">{r.hiddenReason}</div>}
                    </td>
                    <td className="text-nowrap fs-13">{formatDateTime(r.createdAt)}</td>
                    <td className="text-end">
                      {r.status === 'PUBLISHED' ? (
                        <button type="button" className="btn btn-sm btn-soft-danger" onClick={() => { mutation.reset(); setTarget({ review: r, to: 'HIDDEN' }) }}>
                          <Icon name="bx-hide" /> Ocultar
                        </button>
                      ) : (
                        <button type="button" className="btn btn-sm btn-soft-success" onClick={() => { mutation.reset(); setTarget({ review: r, to: 'PUBLISHED' }) }}>
                          <Icon name="bx-show" /> Publicar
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
        open={!!target}
        title={target?.to === 'HIDDEN' ? 'Ocultar avaliação' : 'Publicar avaliação'}
        tone={target?.to === 'HIDDEN' ? 'danger' : 'success'}
        confirmLabel={target?.to === 'HIDDEN' ? 'Ocultar' : 'Publicar'}
        message={
          target && (
            <>
              {target.review.rating}★ de {target.review.authorName ?? 'cliente'} em <strong>{target.review.productName}</strong>.
            </>
          )
        }
        textLabel={target?.to === 'HIDDEN' ? 'Motivo' : undefined}
        textRequired
        textMaxLength={200}
        pending={mutation.isPending}
        error={mutation.error}
        onClose={() => setTarget(null)}
        onConfirm={(reason) => target && mutation.mutate({ id: target.review.id, to: target.to, reason })}
      />
    </>
  )
}
