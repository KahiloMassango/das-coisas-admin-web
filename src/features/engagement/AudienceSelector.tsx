import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { categoriesApi, usersApi } from '../../api/endpoints'
import type { AdminNotificationAudience, CategoryNode, InAppMessageAudience, NotificationTargetFilter } from '../../api/types'
import { Badge, Field, Icon, Spinner } from '../../components/ui/basics'
import { inputCls } from '../../components/ui/helpers'
import { fullName } from '../../lib/format'
import { useDebounced } from '../../lib/hooks'
import { appLabel, audienceLabel, roleLabel } from '../../lib/labels'

const DEEP_LINK_PREFIXES = [
  { label: 'Produto', prefix: 'ldc://product/' },
  { label: 'Categoria', prefix: 'ldc://category/' },
  { label: 'Loja', prefix: 'ldc://merchant/' },
  { label: 'Campanha', prefix: 'ldc://campaign/' },
  { label: 'Pesquisa', prefix: 'ldc://search/' },
]

export function DeepLinkField({
  label = 'Deep link (opcional)',
  value,
  onChange,
  error,
  placeholder = 'ldc://product/… ou ldc://campaign/…',
}: {
  label?: string
  value: string
  onChange: (v: string) => void
  error?: string
  placeholder?: string
}) {
  return (
    <Field
      label={label}
      error={error}
      hint={
        <span className="d-inline-flex flex-wrap gap-1 mt-1">
          {DEEP_LINK_PREFIXES.map((p) => (
            <button
              key={p.prefix}
              type="button"
              className="btn btn-xs btn-light border py-0 px-2 fs-11"
              onClick={() => onChange(p.prefix)}
            >
              {p.label}
            </button>
          ))}
        </span>
      }
    >
      <input
        className={inputCls(error)}
        maxLength={300}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  )
}

function flattenCategories(nodes: CategoryNode[], depth = 0): { id: string; label: string }[] {
  const out: { id: string; label: string }[] = []
  for (const n of nodes) {
    out.push({ id: n.id, label: `${'— '.repeat(depth)}${n.name}` })
    if (n.children.length > 0) out.push(...flattenCategories(n.children, depth + 1))
  }
  return out
}

export function cleanTargetFilter(
  audience: AdminNotificationAudience | InAppMessageAudience,
  filter: NotificationTargetFilter,
): NotificationTargetFilter | undefined {
  if (audience === 'SPECIFIC_USERS') {
    const userIds = (filter.userIds ?? []).filter(Boolean)
    return userIds.length > 0 ? { userIds } : undefined
  }
  if (audience === 'SEGMENT') {
    const cleaned: NotificationTargetFilter = {}
    if (filter.role) cleaned.role = filter.role
    if (filter.app) cleaned.app = filter.app
    if (filter.inactiveDaysMin !== undefined && filter.inactiveDaysMin > 0) cleaned.inactiveDaysMin = filter.inactiveDaysMin
    if (filter.interestCategoryIds && filter.interestCategoryIds.length > 0) cleaned.interestCategoryIds = filter.interestCategoryIds
    if (filter.provinceIds && filter.provinceIds.length > 0) cleaned.provinceIds = filter.provinceIds
    return Object.keys(cleaned).length > 0 ? cleaned : undefined
  }
  return undefined
}

export function AudienceSelector<T extends AdminNotificationAudience | InAppMessageAudience>({
  audiences,
  audience,
  onAudienceChange,
  filter,
  onFilterChange,
  error,
}: {
  audiences: readonly T[]
  audience: T
  onAudienceChange: (a: T) => void
  filter: NotificationTargetFilter
  onFilterChange: (f: NotificationTargetFilter) => void
  error?: string
}) {
  const [userSearch, setUserSearch] = useState('')
  const [selectedLabels, setSelectedLabels] = useState<Record<string, string>>({})
  const [provinceInput, setProvinceInput] = useState('')
  const debouncedSearch = useDebounced(userSearch, 300)

  const usersQuery = useQuery({
    queryKey: ['users', 'picker', debouncedSearch],
    queryFn: () => usersApi.list({ q: debouncedSearch.trim(), size: 8 }),
    enabled: audience === 'SPECIFIC_USERS' && debouncedSearch.trim().length >= 2,
  })

  const categoriesQuery = useQuery({
    queryKey: ['categories', 'tree'],
    queryFn: categoriesApi.tree,
    enabled: audience === 'SEGMENT',
    staleTime: 300_000,
  })

  const categories = useMemo(() => flattenCategories(categoriesQuery.data ?? []), [categoriesQuery.data])
  const selectedUserIds = filter.userIds ?? []
  const selectedCategoryIds = filter.interestCategoryIds ?? []
  const selectedProvinceIds = filter.provinceIds ?? []

  function addUser(id: string, label: string) {
    if (!id || selectedUserIds.includes(id)) return
    setSelectedLabels((prev) => ({ ...prev, [id]: label }))
    onFilterChange({ ...filter, userIds: [...selectedUserIds, id] })
    setUserSearch('')
  }

  function removeUser(id: string) {
    onFilterChange({ ...filter, userIds: selectedUserIds.filter((x) => x !== id) })
  }

  function toggleCategory(id: string) {
    const next = selectedCategoryIds.includes(id)
      ? selectedCategoryIds.filter((x) => x !== id)
      : [...selectedCategoryIds, id]
    onFilterChange({ ...filter, interestCategoryIds: next })
  }

  function addProvinceIds() {
    const parts = provinceInput
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
    if (parts.length === 0) return
    const merged = Array.from(new Set([...selectedProvinceIds, ...parts]))
    onFilterChange({ ...filter, provinceIds: merged })
    setProvinceInput('')
  }

  return (
    <div className="mb-3">
      <Field label="Audiência alvo" required error={error}>
        <select
          className={inputCls(error, 'form-select')}
          value={audience}
          onChange={(e) => onAudienceChange(e.target.value as T)}
        >
          {audiences.map((a) => (
            <option key={a} value={a}>
              {audienceLabel(a)}
            </option>
          ))}
        </select>
      </Field>

      {audience === 'SPECIFIC_USERS' && (
        <div className="border rounded p-3 bg-light-subtle">
          <label className="form-label fs-13">Seleccionar utilizadores ({selectedUserIds.length})</label>
          <div className="input-group input-group-sm mb-2">
            <input
              className="form-control"
              placeholder="Pesquisar por nome, telefone, email ou UUID…"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
            />
            {/^[0-9a-f-]{36}$/i.test(userSearch.trim()) && (
              <button
                type="button"
                className="btn btn-soft-primary"
                onClick={() => addUser(userSearch.trim(), userSearch.trim())}
              >
                Adicionar UUID
              </button>
            )}
          </div>

          {usersQuery.isFetching && (
            <div className="fs-12 text-muted mb-2">
              <Spinner small /> A pesquisar utilizadores…
            </div>
          )}

          {usersQuery.data && usersQuery.data.items.length > 0 && (
            <div className="list-group list-group-flush border rounded mb-2" style={{ maxHeight: 180, overflowY: 'auto' }}>
              {usersQuery.data.items.map((u) => {
                const name = fullName(u.firstName, u.lastName)
                const label = `${name === '—' ? u.phoneNumber : name} (${u.phoneNumber})`
                const already = selectedUserIds.includes(u.id)
                return (
                  <button
                    key={u.id}
                    type="button"
                    disabled={already}
                    className="list-group-item list-group-item-action py-1 px-2 d-flex justify-content-between align-items-center fs-13"
                    onClick={() => addUser(u.id, label)}
                  >
                    <span>{label}</span>
                    {already ? <Badge tone="secondary">Seleccionado</Badge> : <Icon name="bx-plus" />}
                  </button>
                )
              })}
            </div>
          )}

          {selectedUserIds.length > 0 ? (
            <div className="d-flex flex-wrap gap-1">
              {selectedUserIds.map((uid) => (
                <span key={uid} className="badge badge-soft-primary d-inline-flex align-items-center gap-1 py-1 px-2">
                  <span>{selectedLabels[uid] ?? uid.slice(0, 8)}</span>
                  <button
                    type="button"
                    className="btn-close"
                    style={{ fontSize: '0.55rem' }}
                    aria-label="Remover utilizador"
                    onClick={() => removeUser(uid)}
                  />
                </span>
              ))}
            </div>
          ) : (
            <div className="text-muted fs-12">Pesquise pelo menos 2 caracteres para adicionar utilizadores.</div>
          )}
        </div>
      )}

      {audience === 'SEGMENT' && (
        <div className="border rounded p-3 bg-light-subtle">
          <div className="row g-2 mb-2">
            <div className="col-md-4">
              <label className="form-label fs-13 mb-1">Perfil</label>
              <select
                className="form-select form-select-sm"
                value={filter.role ?? ''}
                onChange={(e) => onFilterChange({ ...filter, role: (e.target.value || undefined) as NotificationTargetFilter['role'] })}
              >
                <option value="">Qualquer perfil</option>
                <option value="CLIENT">{roleLabel('CLIENT')}</option>
                <option value="MERCHANT">{roleLabel('MERCHANT')}</option>
                <option value="COURIER">{roleLabel('COURIER')}</option>
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label fs-13 mb-1">Aplicação</label>
              <select
                className="form-select form-select-sm"
                value={filter.app ?? ''}
                onChange={(e) => onFilterChange({ ...filter, app: (e.target.value || undefined) as NotificationTargetFilter['app'] })}
              >
                <option value="">Qualquer app</option>
                <option value="STORE_APP">{appLabel('STORE_APP')}</option>
                <option value="DELIVERY_APP">{appLabel('DELIVERY_APP')}</option>
                <option value="STORE_ADMIN_WEB">{appLabel('STORE_ADMIN_WEB')}</option>
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label fs-13 mb-1">Dias sem actividade (mín.)</label>
              <input
                type="number"
                min={0}
                className="form-control form-control-sm"
                placeholder="Ex.: 14"
                value={filter.inactiveDaysMin ?? ''}
                onChange={(e) =>
                  onFilterChange({
                    ...filter,
                    inactiveDaysMin: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)),
                  })
                }
              />
            </div>
          </div>

          <div className="mb-2">
            <label className="form-label fs-13 mb-1">Categorias de interesse ({selectedCategoryIds.length})</label>
            {categoriesQuery.isLoading ? (
              <div className="fs-12 text-muted">A carregar categorias…</div>
            ) : (
              <div className="border rounded bg-body p-2" style={{ maxHeight: 130, overflowY: 'auto' }}>
                <div className="row g-1">
                  {categories.map((cat) => (
                    <div key={cat.id} className="col-sm-6">
                      <label className="form-check form-check-sm mb-0 fs-12 cursor-pointer">
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={selectedCategoryIds.includes(cat.id)}
                          onChange={() => toggleCategory(cat.id)}
                        />
                        <span className="form-check-label">{cat.label}</span>
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="form-label fs-13 mb-1">IDs de províncias (opcional)</label>
            <div className="input-group input-group-sm mb-1">
              <input
                className="form-control"
                placeholder="UUID(s) separados por vírgula…"
                value={provinceInput}
                onChange={(e) => setProvinceInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addProvinceIds()
                  }
                }}
              />
              <button type="button" className="btn btn-soft-primary" onClick={addProvinceIds}>
                Adicionar
              </button>
            </div>
            {selectedProvinceIds.length > 0 && (
              <div className="d-flex flex-wrap gap-1 mt-1">
                {selectedProvinceIds.map((pid) => (
                  <span key={pid} className="badge badge-soft-secondary d-inline-flex align-items-center gap-1">
                    <code>{pid.slice(0, 8)}</code>
                    <button
                      type="button"
                      className="btn-close"
                      style={{ fontSize: '0.55rem' }}
                      aria-label="Remover província"
                      onClick={() => onFilterChange({ ...filter, provinceIds: selectedProvinceIds.filter((x) => x !== pid) })}
                    />
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
