import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { clientsApi } from '../../api/endpoints'
import type { ClientUser } from '../../api/types'
import { ConfirmModal } from '../../components/ui/Modal'
import { Badge, Empty, ErrorAlert, Icon, Loading, PageTitle, Pagination, StatusBadge } from '../../components/ui/basics'
import { useApiMutation } from '../../components/ui/mutation'
import { useUrlFilters } from '../../lib/hooks'

const FILTER_KEYS = [] as const

function roleNames(u: ClientUser): string[] {
  return (u.roles ?? []).map((r) => (typeof r === 'string' ? r : (r.name ?? ''))).filter(Boolean)
}

/** Buyer accounts via the legacy users module (`GET /clients`, `PATCH /clients/{id}/deactivate`; soft delete only). */
export function BuyersPage() {
  const { set, page } = useUrlFilters(FILTER_KEYS)
  const [target, setTarget] = useState<ClientUser | null>(null)
  const query = useQuery({ queryKey: ['clients', page], queryFn: () => clientsApi.list(page, 20), placeholderData: keepPreviousData })
  const mutation = useApiMutation((id: string) => clientsApi.deactivate(id), {
    invalidate: [['clients']],
    success: 'Conta desactivada.',
    onSuccess: () => setTarget(null),
  })

  return (
    <>
      <PageTitle
        title="Clientes"
        subtitle="Contas de compradores registadas na Store App."
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Clientes' }]}
      />
      <div className="card">
        {query.isLoading ? (
          <Loading />
        ) : query.error ? (
          <div className="p-3">
            <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
          </div>
        ) : query.data?.items.length === 0 ? (
          <Empty icon="bx-group" title="Ainda não há clientes" />
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0 table-centered">
              <thead className="bg-light-subtle">
                <tr>
                  <th>Nome</th>
                  <th>Telefone</th>
                  <th>Email</th>
                  <th>Perfis</th>
                  <th>Verificação</th>
                  <th>Estado</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {query.data?.items.map((u) => (
                  <tr key={u.id}>
                    <td className="fw-medium text-dark">{u.name ?? '—'}</td>
                    <td>{u.phoneNumber ?? '—'}</td>
                    <td>{u.email ?? '—'}</td>
                    <td>
                      <div className="d-flex flex-wrap gap-1">
                        {roleNames(u).map((r) => (
                          <Badge key={r} tone="secondary">
                            {r}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="fs-13">
                      <span className={u.verifiedPhoneNumber ? 'text-success' : 'text-muted'}>
                        <Icon name={u.verifiedPhoneNumber ? 'bx-check' : 'bx-x'} /> telefone
                      </span>{' '}
                      <span className={u.verifiedEmail ? 'text-success' : 'text-muted'}>
                        <Icon name={u.verifiedEmail ? 'bx-check' : 'bx-x'} /> email
                      </span>
                    </td>
                    <td>
                      <StatusBadge kind="active" value={u.active} />
                    </td>
                    <td className="text-end">
                      {u.active && (
                        <button type="button" className="btn btn-sm btn-soft-danger" onClick={() => { mutation.reset(); setTarget(u) }}>
                          <Icon name="bx-block" /> Desactivar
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
        title="Desactivar conta"
        tone="danger"
        confirmLabel="Desactivar"
        message={
          <>
            A conta de <strong>{target?.name}</strong> deixa de poder iniciar sessão. Os dados e encomendas são mantidos (sem eliminação).
          </>
        }
        pending={mutation.isPending}
        error={mutation.error}
        onClose={() => setTarget(null)}
        onConfirm={() => target && mutation.mutate(target.id)}
      />
    </>
  )
}
