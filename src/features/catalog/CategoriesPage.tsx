import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { ApiError, request } from '../../api/client'
import { attributesApi, categoriesApi } from '../../api/endpoints'
import type { CategoryNode, CategoryRequest, Uuid } from '../../api/types'
import { ConfirmModal, Modal } from '../../components/ui/Modal'
import { Badge, Card, Empty, ErrorAlert, Field, Icon, Loading, PageTitle, StatusBadge } from '../../components/ui/basics'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'

/** Effective attributes of a category (own ∪ parent), from the public catalog API (no admin GET exists). */
interface EffectiveAttribute {
  id: Uuid
  code: string
  displayName: string
  isVisual: boolean
  isRequired: boolean
}
const effectiveAttributes = (categoryId: Uuid) => request<EffectiveAttribute[]>(`/categories/${categoryId}/attributes`)

interface LinkRow {
  attributeId: Uuid
  isRequired: boolean
}

function flatten(nodes: CategoryNode[]): CategoryNode[] {
  return nodes.flatMap((n) => [n, ...flatten(n.children ?? [])])
}

export function CategoriesPage() {
  const tree = useQuery({ queryKey: ['categories', 'tree'], queryFn: categoriesApi.tree })
  const [selectedId, setSelectedId] = useState<Uuid | null>(null)
  const [editing, setEditing] = useState<{ category: CategoryNode | null; parentId: Uuid | null } | null>(null)
  const [deleting, setDeleting] = useState<CategoryNode | null>(null)

  const all = useMemo(() => flatten(tree.data ?? []), [tree.data])
  const selected = all.find((c) => c.id === selectedId) ?? null

  const remove = useApiMutation((id: Uuid) => categoriesApi.remove(id), {
    invalidate: [['categories']],
    success: 'Categoria eliminada.',
    onSuccess: () => {
      setDeleting(null)
      setSelectedId(null)
    },
  })

  return (
    <>
      <PageTitle
        title="Categorias"
        subtitle="Taxonomia global: categorias principais e sub-categorias (profundidade máxima 2) e atributos de variantes."
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Catálogo' }, { label: 'Categorias' }]}
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setEditing({ category: null, parentId: null })}>
            <Icon name="bx-plus" className="me-1" /> Nova categoria
          </button>
        }
      />
      <div className="row">
        <div className="col-lg-5">
          <Card title="Árvore" noBody>
            {tree.isLoading ? (
              <Loading />
            ) : tree.error ? (
              <div className="p-3">
                <ErrorAlert error={tree.error} onRetry={() => void tree.refetch()} />
              </div>
            ) : (tree.data ?? []).length === 0 ? (
              <Empty icon="bx-category" title="Ainda não há categorias" />
            ) : (
              <div className="list-group list-group-flush">
                {[...(tree.data ?? [])]
                  .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
                  .map((root) => (
                    <div key={root.id}>
                      <CategoryRow node={root} depth={0} active={root.id === selectedId} onSelect={setSelectedId} />
                      {[...(root.children ?? [])]
                        .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
                        .map((child) => (
                          <CategoryRow key={child.id} node={child} depth={1} active={child.id === selectedId} onSelect={setSelectedId} />
                        ))}
                    </div>
                  ))}
              </div>
            )}
          </Card>
        </div>
        <div className="col-lg-7">
          {selected ? (
            <>
              <Card
                title={
                  <span className="d-inline-flex align-items-center gap-2">
                    {selected.name} <StatusBadge kind="active" value={selected.isActive} />
                  </span>
                }
                actions={
                  <>
                    {!selected.parentId && (
                      <button type="button" className="btn btn-sm btn-soft-primary" onClick={() => setEditing({ category: null, parentId: selected.id })}>
                        <Icon name="bx-plus" /> Sub-categoria
                      </button>
                    )}
                    <button type="button" className="btn btn-sm btn-soft-primary" onClick={() => setEditing({ category: selected, parentId: selected.parentId })}>
                      <Icon name="bx-edit" /> Editar
                    </button>
                    <button type="button" className="btn btn-sm btn-soft-danger" onClick={() => { remove.reset(); setDeleting(selected) }}>
                      <Icon name="bx-trash" /> Eliminar
                    </button>
                  </>
                }
              >
                <div className="row fs-13">
                  <div className="col-sm-6">
                    <span className="text-muted">Slug:</span> <code>{selected.slug}</code>
                  </div>
                  <div className="col-sm-6">
                    <span className="text-muted">Ordem:</span> {selected.sortOrder}
                  </div>
                  <div className="col-12 mt-1">
                    <span className="text-muted">Pai:</span> {all.find((c) => c.id === selected.parentId)?.name ?? '— (categoria principal)'}
                  </div>
                </div>
              </Card>
              <AttributeLinksEditor key={selected.id} category={selected} parent={all.find((c) => c.id === selected.parentId) ?? null} />
            </>
          ) : (
            <div className="card">
              <Empty icon="bx-pointer" title="Seleccione uma categoria">
                Veja os detalhes e configure os atributos (Cor, Tamanho…) usados pelas variantes dos produtos.
              </Empty>
            </div>
          )}
        </div>
      </div>

      {editing && (
        <CategoryFormModal
          category={editing.category}
          parentId={editing.parentId}
          roots={(tree.data ?? []).filter((r) => r.id !== editing.category?.id)}
          onClose={() => setEditing(null)}
          onSaved={(id) => {
            setEditing(null)
            setSelectedId(id)
          }}
        />
      )}
      <ConfirmModal
        open={!!deleting}
        title="Eliminar categoria"
        tone="danger"
        confirmLabel="Eliminar"
        message={
          <>
            Eliminar <strong>{deleting?.name}</strong>? Só é possível quando a categoria não tem produtos. Em alternativa, desactive-a.
          </>
        }
        pending={remove.isPending}
        error={remove.error}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </>
  )
}

function CategoryRow({ node, depth, active, onSelect }: { node: CategoryNode; depth: number; active: boolean; onSelect: (id: Uuid) => void }) {
  return (
    <button
      type="button"
      className={`list-group-item list-group-item-action d-flex align-items-center gap-2${active ? ' active' : ''}`}
      style={{ paddingLeft: depth ? 40 : undefined }}
      onClick={() => onSelect(node.id)}
    >
      {node.iconUrl ? (
        <img src={node.iconUrl} alt="" width={22} height={22} className="rounded object-fit-cover" />
      ) : (
        <Icon name={depth ? 'bx-subdirectory-right' : 'bx-folder'} className="fs-18 opacity-75" />
      )}
      <span className="flex-grow-1 text-start">
        <span className={depth ? '' : 'fw-semibold'}>{node.name}</span>
        {!depth && (node.children?.length ?? 0) > 0 && <span className="fs-12 opacity-75 ms-1">({node.children.length})</span>}
      </span>
      {!node.isActive && <Badge tone="secondary">Inactiva</Badge>}
    </button>
  )
}

function CategoryFormModal({
  category,
  parentId,
  roots,
  onClose,
  onSaved,
}: {
  category: CategoryNode | null
  parentId: Uuid | null
  roots: CategoryNode[]
  onClose: () => void
  onSaved: (id: Uuid) => void
}) {
  const hasChildren = (category?.children?.length ?? 0) > 0
  const [form, setForm] = useState({
    parentId: parentId ?? '',
    name: category?.name ?? '',
    slug: category?.slug ?? '',
    iconUrl: category?.iconUrl ?? '',
    isActive: category?.isActive ?? true,
    sortOrder: String(category?.sortOrder ?? 0),
  })
  const [touched, setTouched] = useState(false)
  const mutation = useApiMutation(
    (body: CategoryRequest) => (category ? categoriesApi.update(category.id, body) : categoriesApi.create(body)),
    {
      invalidate: [['categories'], ['category-attributes']],
      success: category ? 'Categoria actualizada.' : 'Categoria criada.',
      onSuccess: (c) => onSaved(c.id),
    },
  )
  const server = mutation.error instanceof ApiError ? mutation.error.fieldErrors : {}
  const nameErr = server.name ?? (touched && !form.name.trim() ? 'Obrigatório.' : undefined)

  return (
    <Modal
      open
      title={category ? `Editar ${category.name}` : parentId ? 'Nova sub-categoria' : 'Nova categoria'}
      onClose={onClose}
      onSubmit={() => {
        setTouched(true)
        if (!form.name.trim()) return
        mutation.mutate({
          parentId: form.parentId || null,
          name: form.name.trim(),
          slug: form.slug.trim() || null,
          iconUrl: form.iconUrl.trim() || null,
          isActive: form.isActive,
          sortOrder: Number(form.sortOrder) || 0,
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
      <Field label="Nome" required error={nameErr}>
        <input className={inputCls(nameErr)} maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
      </Field>
      <Field
        label="Categoria pai"
        error={server.parentId}
        hint={hasChildren ? 'Tem sub-categorias: não pode passar a sub-categoria (máximo 2 níveis).' : 'Vazio = categoria principal.'}
      >
        <select
          className={inputCls(server.parentId, 'form-select')}
          value={form.parentId}
          disabled={hasChildren}
          onChange={(e) => setForm({ ...form, parentId: e.target.value })}
        >
          <option value="">— Categoria principal —</option>
          {roots.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </Field>
      <div className="row">
        <div className="col-sm-8">
          <Field label="Slug" error={server.slug} hint="Opcional; gerado a partir do nome quando vazio.">
            <input className={inputCls(server.slug)} maxLength={120} value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
          </Field>
        </div>
        <div className="col-sm-4">
          <Field label="Ordem" error={server.sortOrder}>
            <input type="number" className={inputCls(server.sortOrder)} value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
          </Field>
        </div>
      </div>
      <Field label="URL do ícone" error={server.iconUrl}>
        <input className={inputCls(server.iconUrl)} maxLength={500} value={form.iconUrl} onChange={(e) => setForm({ ...form, iconUrl: e.target.value })} placeholder="https://…" />
      </Field>
      <div className="form-check form-switch">
        <input id="cat-active" type="checkbox" className="form-check-input" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
        <label className="form-check-label" htmlFor="cat-active">
          Activa (visível na loja)
        </label>
      </div>
    </Modal>
  )
}

function AttributeLinksEditor({ category, parent }: { category: CategoryNode; parent: CategoryNode | null }) {
  const qc = useQueryClient()
  const attributes = useQuery({ queryKey: ['attributes'], queryFn: attributesApi.list })
  const own = useQuery({ queryKey: ['category-attributes', category.id], queryFn: () => effectiveAttributes(category.id) })
  const inherited = useQuery({
    queryKey: ['category-attributes', parent?.id],
    queryFn: () => effectiveAttributes(parent!.id),
    enabled: !!parent,
  })

  const inheritedIds = useMemo(() => new Set((inherited.data ?? []).map((a) => a.id)), [inherited.data])
  const [rows, setRows] = useState<LinkRow[] | null>(null)
  const [adding, setAdding] = useState('')

  // Own links = effective links minus the parent's. When the server value changes (load, save), the draft is
  // reset during render (React's "adjust state when a prop changes" pattern) instead of in an effect.
  const initialRows = useMemo<LinkRow[] | null>(
    () =>
      own.data && (!parent || inherited.data)
        ? own.data.filter((a) => !inheritedIds.has(a.id)).map((a) => ({ attributeId: a.id, isRequired: a.isRequired }))
        : null,
    [own.data, inherited.data, inheritedIds, parent],
  )
  const seedKey = initialRows ? JSON.stringify(initialRows) : null
  const [seed, setSeed] = useState<string | null>(null)
  if (seedKey !== null && seedKey !== seed) {
    setSeed(seedKey)
    setRows(initialRows)
  }

  const save = useApiMutation(
    (links: LinkRow[]) => categoriesApi.replaceAttributes(category.id, links.map((l, i) => ({ ...l, sortOrder: i }))),
    {
      success: 'Atributos da categoria guardados.',
      onSuccess: () => void qc.invalidateQueries({ queryKey: ['category-attributes'] }),
    },
  )

  const byId = new Map((attributes.data ?? []).map((a) => [a.id, a]))
  const available = (attributes.data ?? []).filter((a) => !rows?.some((r) => r.attributeId === a.id) && !inheritedIds.has(a.id))
  const visualCount = (rows ?? []).filter((r) => byId.get(r.attributeId)?.isVisual).length + (inherited.data ?? []).filter((a) => a.isVisual).length

  const move = (i: number, delta: number) =>
    setRows((rs) => {
      if (!rs) return rs
      const next = [...rs]
      const j = i + delta
      if (j < 0 || j >= next.length) return rs
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })

  const loading = own.isLoading || attributes.isLoading || (parent && inherited.isLoading)

  return (
    <Card
      title="Atributos de variantes"
      actions={
        <button type="button" className="btn btn-sm btn-primary" disabled={!rows || save.isPending} onClick={() => rows && save.mutate(rows)}>
          {save.isPending && <span className="spinner-border spinner-border-sm me-1" />}
          Guardar atributos
        </button>
      }
    >
      <p className="text-muted fs-13">
        Atributos permitidos = os desta categoria ∪ os da categoria pai. As variantes têm de indicar um valor para cada atributo
        obrigatório. A alteração é rejeitada se tornar inválidas variantes activas existentes.
      </p>
      {own.error ? <ErrorAlert error={own.error} /> : null}
      {save.error !== null && <ErrorAlert error={save.error} />}
      {visualCount > 1 && (
        <div className="alert alert-warning fs-13">No máximo um atributo visual (ex.: Cor) por categoria — usado para agrupar imagens.</div>
      )}
      {loading || !rows ? (
        <Loading />
      ) : (
        <>
          {(inherited.data ?? []).length > 0 && (
            <div className="mb-3">
              <div className="text-muted fs-12 text-uppercase mb-1">Herdados de {parent?.name}</div>
              {(inherited.data ?? []).map((a) => (
                <div key={a.id} className="d-flex align-items-center gap-2 py-1 opacity-75">
                  <Icon name="bx-lock" className="text-muted" />
                  <span className="fw-medium">{a.displayName}</span>
                  <code className="fs-12">{a.code}</code>
                  {a.isVisual && <Badge tone="info">visual</Badge>}
                  <span className="ms-auto fs-13">{a.isRequired ? 'Obrigatório' : 'Opcional'}</span>
                </div>
              ))}
            </div>
          )}
          {rows.length === 0 ? (
            <p className="text-muted mb-3">Sem atributos próprios. Produtos sem opções têm uma variante única (“Padrão”).</p>
          ) : (
            <div className="d-flex flex-column gap-2 mb-3">
              {rows.map((r, i) => {
                const a = byId.get(r.attributeId)
                return (
                  <div key={r.attributeId} className="section-row d-flex align-items-center gap-2">
                    <div className="btn-group-vertical btn-group-sm">
                      <button type="button" className="btn btn-light py-0" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Subir">
                        <Icon name="bx-chevron-up" />
                      </button>
                      <button type="button" className="btn btn-light py-0" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label="Descer">
                        <Icon name="bx-chevron-down" />
                      </button>
                    </div>
                    <div className="flex-grow-1">
                      <span className="fw-medium">{a?.displayName ?? r.attributeId}</span> <code className="fs-12">{a?.code}</code>
                      {a?.isVisual && <Badge tone="info" className="ms-1">visual</Badge>}
                    </div>
                    <div className="form-check form-switch mb-0">
                      <input
                        id={`req-${r.attributeId}`}
                        type="checkbox"
                        className="form-check-input"
                        checked={r.isRequired}
                        onChange={(e) => setRows(rows.map((x) => (x.attributeId === r.attributeId ? { ...x, isRequired: e.target.checked } : x)))}
                      />
                      <label className="form-check-label fs-13" htmlFor={`req-${r.attributeId}`}>
                        Obrigatório
                      </label>
                    </div>
                    <button type="button" className="btn btn-sm btn-soft-danger" onClick={() => setRows(rows.filter((x) => x.attributeId !== r.attributeId))} aria-label="Remover">
                      <Icon name="bx-x" />
                    </button>
                  </div>
                )
              })}
            </div>
          )}
          <div className="d-flex gap-2">
            <select className="form-select form-select-sm" value={adding} onChange={(e) => setAdding(e.target.value)}>
              <option value="">Adicionar atributo…</option>
              {available.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.displayName} ({a.code}){a.isVisual ? ' · visual' : ''}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-sm btn-soft-primary text-nowrap"
              disabled={!adding}
              onClick={() => {
                setRows([...rows, { attributeId: adding, isRequired: true }])
                setAdding('')
              }}
            >
              <Icon name="bx-plus" /> Adicionar
            </button>
          </div>
        </>
      )}
    </Card>
  )
}
