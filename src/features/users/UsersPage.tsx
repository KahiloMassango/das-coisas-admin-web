import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { usersApi } from '../../api/endpoints'
import { Badge, Empty, ErrorAlert, Icon, Loading, PageTitle, Pagination, SearchInput, StatusBadge } from '../../components/ui/basics'
import { businessDateToInstant, formatDateTime, fullName } from '../../lib/format'
import { useDebounced, useUrlFilters } from '../../lib/hooks'
import { roleLabel } from '../../lib/labels'

const FILTER_KEYS = ['role', 'isActive', 'q', 'createdFrom', 'createdTo'] as const
const ROLES = ['CLIENT', 'MERCHANT', 'COURIER', 'ADMIN', 'SUPER_USER'] as const

export function UsersPage() {
  const navigate = useNavigate()
  const { values, set, page } = useUrlFilters(FILTER_KEYS)
  const [search, setSearch] = useState(values.q)
  const q = useDebounced(search)

  useEffect(() => {
    if (q !== values.q) set({ q })
  }, [q, values.q, set])

  const filters = {
    role: values.role || undefined,
    isActive: values.isActive === 'true' ? true : values.isActive === 'false' ? false : undefined,
    q: q || undefined,
    createdFrom: values.createdFrom ? (businessDateToInstant(values.createdFrom) ?? undefined) : undefined,
    createdTo: values.createdTo ? (businessDateToInstant(values.createdTo, true) ?? undefined) : undefined,
    page,
    size: 20,
  }

  const query = useQuery({
    queryKey: ['users', 'list', filters],
    queryFn: () => usersApi.list(filters),
    placeholderData: keepPreviousData,
  })

  return (
    <>
      <PageTitle
        title="Utilizadores"
        subtitle="Directório unificado de contas da plataforma (compradores, comerciantes, estafetas e administradores)."
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Utilizadores' }]}
      />

      <div className="card">
        <div className="card-header d-flex flex-wrap gap-2 align-items-center">
          <select className="form-select form-select-sm w-auto" value={values.role} onChange={(e) => set({ role: e.target.value })}>
            <option value="">Todos os perfis</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {roleLabel(r)}
              </option>
            ))}
          </select>
          <select className="form-select form-select-sm w-auto" value={values.isActive} onChange={(e) => set({ isActive: e.target.value })}>
            <option value="">Todos os estados</option>
            <option value="true">Activos</option>
            <option value="false">Inactivos</option>
          </select>
          <input
            type="date"
            className="form-control form-control-sm w-auto"
            value={values.createdFrom}
            onChange={(e) => set({ createdFrom: e.target.value })}
            aria-label="Registado desde"
            title="Registado desde"
          />
          <input
            type="date"
            className="form-control form-control-sm w-auto"
            value={values.createdTo}
            onChange={(e) => set({ createdTo: e.target.value })}
            aria-label="Registado até"
            title="Registado até"
          />
          <div className="ms-auto">
            <SearchInput value={search} onChange={setSearch} placeholder="Nome, telefone, email ou UUID…" />
          </div>
        </div>

        {query.isLoading ? (
          <Loading />
        ) : query.error ? (
          <div className="p-3">
            <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
          </div>
        ) : query.data?.items.length === 0 ? (
          <Empty icon="bx-user" title="Nenhum utilizador encontrado" />
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0 table-hover table-centered table-clickable">
              <thead className="bg-light-subtle">
                <tr>
                  <th>Nome</th>
                  <th>Telefone</th>
                  <th>Email</th>
                  <th>Perfis</th>
                  <th>Verificação</th>
                  <th>Estado</th>
                  <th>Último acesso</th>
                  <th>Registado em</th>
                </tr>
              </thead>
              <tbody>
                {query.data?.items.map((u) => (
                  <tr key={u.id} onClick={() => navigate(`/users/${u.id}`)}>
                    <td className="fw-medium text-dark">{fullName(u.firstName, u.lastName)}</td>
                    <td className="text-nowrap">{u.phoneNumber}</td>
                    <td>{u.email ?? '—'}</td>
                    <td>
                      <div className="d-flex flex-wrap gap-1">
                        {u.roles.map((r) => (
                          <Badge key={r} tone="secondary">
                            {roleLabel(r)}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="fs-13 text-nowrap">
                      <span className={u.phoneVerified ? 'text-success' : 'text-muted'}>
                        <Icon name={u.phoneVerified ? 'bx-check' : 'bx-x'} /> telefone
                      </span>{' '}
                      <span className={u.emailVerified ? 'text-success' : 'text-muted'}>
                        <Icon name={u.emailVerified ? 'bx-check' : 'bx-x'} /> email
                      </span>
                    </td>
                    <td>
                      <StatusBadge kind="active" value={u.isActive} />
                    </td>
                    <td className="text-nowrap fs-13">{formatDateTime(u.lastLogin)}</td>
                    <td className="text-nowrap fs-13">{formatDateTime(u.createdAt)}</td>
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
    </>
  )
}
