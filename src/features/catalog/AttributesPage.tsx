import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { ApiError } from '../../api/client'
import { attributesApi } from '../../api/endpoints'
import type { Attribute, AttributeValue } from '../../api/types'
import { Modal } from '../../components/ui/Modal'
import { Badge, Card, Empty, ErrorAlert, Field, Icon, Loading, PageTitle, StatusBadge } from '../../components/ui/basics'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'

const CODE_RE = /^[A-Z][A-Z0-9_]*$/
const HEX_RE = /^#[0-9a-fA-F]{6}$/

function hexOf(v: AttributeValue): string | null {
  const hex = v.metadata?.hex
  return typeof hex === 'string' && HEX_RE.test(hex) ? hex : null
}

export function AttributesPage() {
  const list = useQuery({ queryKey: ['attributes'], queryFn: attributesApi.list })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editing, setEditing] = useState<Attribute | 'new' | null>(null)

  const attrs = [...(list.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder || a.displayName.localeCompare(b.displayName))
  const selected = attrs.find((a) => a.id === selectedId) ?? null

  return (
    <>
      <PageTitle
        title="Atributos"
        subtitle="Atributos de variantes (Cor, Tamanho, Armazenamento…) e os seus valores. Ligue-os às categorias em Categorias."
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Catálogo' }, { label: 'Atributos' }]}
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
            <Icon name="bx-plus" className="me-1" /> Novo atributo
          </button>
        }
      />
      <div className="row">
        <div className="col-lg-5">
          <Card title="Atributos" noBody>
            {list.isLoading ? (
              <Loading />
            ) : list.error ? (
              <div className="p-3">
                <ErrorAlert error={list.error} onRetry={() => void list.refetch()} />
              </div>
            ) : attrs.length === 0 ? (
              <Empty icon="bx-palette" title="Ainda não há atributos" />
            ) : (
              <div className="list-group list-group-flush">
                {attrs.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    className={`list-group-item list-group-item-action d-flex align-items-center gap-2${a.id === selectedId ? ' active' : ''}`}
                    onClick={() => setSelectedId(a.id)}
                  >
                    <span className="flex-grow-1 text-start">
                      <span className="fw-semibold">{a.displayName}</span> <code className="fs-12 opacity-75">{a.code}</code>
                    </span>
                    {a.isVisual && <Badge tone="info">visual</Badge>}
                    <span className="fs-12 opacity-75">#{a.sortOrder}</span>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>
        <div className="col-lg-7">
          {selected ? (
            <ValuesCard attribute={selected} onEdit={() => setEditing(selected)} />
          ) : (
            <div className="card">
              <Empty icon="bx-pointer" title="Seleccione um atributo para gerir os valores" />
            </div>
          )}
        </div>
      </div>
      {editing && (
        <AttributeFormModal
          attribute={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(a) => {
            setEditing(null)
            setSelectedId(a.id)
          }}
        />
      )}
    </>
  )
}

function AttributeFormModal({ attribute, onClose, onSaved }: { attribute: Attribute | null; onClose: () => void; onSaved: (a: Attribute) => void }) {
  const [code, setCode] = useState(attribute?.code ?? '')
  const [displayName, setDisplayName] = useState(attribute?.displayName ?? '')
  const [isVisual, setIsVisual] = useState(attribute?.isVisual ?? false)
  const [sortOrder, setSortOrder] = useState(String(attribute?.sortOrder ?? 0))
  const [touched, setTouched] = useState(false)
  const mutation = useApiMutation(
    () => {
      const body = { displayName: displayName.trim(), isVisual, sortOrder: Number(sortOrder) || 0 }
      // `code` is immutable after creation (spec 16.11): only sent on create.
      return attribute ? attributesApi.update(attribute.id, body) : attributesApi.create({ ...body, code: code.trim() })
    },
    { invalidate: [['attributes'], ['category-attributes']], success: attribute ? 'Atributo actualizado.' : 'Atributo criado.', onSuccess: onSaved },
  )
  const server = mutation.error instanceof ApiError ? mutation.error.fieldErrors : {}
  const codeErr = server.code ?? (touched && !attribute && !CODE_RE.test(code.trim()) ? 'Maiúsculas, dígitos e _ (ex.: COLOR, SHOE_SIZE).' : undefined)
  const nameErr = server.displayName ?? (touched && !displayName.trim() ? 'Obrigatório.' : undefined)

  return (
    <Modal
      open
      title={attribute ? `Editar ${attribute.displayName}` : 'Novo atributo'}
      onClose={onClose}
      onSubmit={() => {
        setTouched(true)
        if ((!attribute && !CODE_RE.test(code.trim())) || !displayName.trim()) return
        mutation.mutate(undefined)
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
      <Field label="Código" required={!attribute} error={codeErr} hint={attribute ? 'O código não pode ser alterado depois de criado (usado pelas apps).' : 'Estável; usado pelas apps.'}>
        <input
          className={inputCls(codeErr)}
          maxLength={50}
          value={code}
          disabled={!!attribute}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s+/g, '_'))}
          autoFocus={!attribute}
        />
      </Field>
      <Field label="Nome apresentado" required error={nameErr} hint='Ex.: "Cor", "Tamanho".'>
        <input className={inputCls(nameErr)} maxLength={50} value={displayName} onChange={(e) => setDisplayName(e.target.value)} autoFocus={!!attribute} />
      </Field>
      <Field label="Ordem" error={server.sortOrder}>
        <input type="number" className={inputCls(server.sortOrder)} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
      </Field>
      <div className="form-check form-switch">
        <input id="attr-visual" type="checkbox" className="form-check-input" checked={isVisual} onChange={(e) => setIsVisual(e.target.checked)} />
        <label className="form-check-label" htmlFor="attr-visual">
          Visual — mostrado como amostras e usado para agrupar imagens (ex.: Cor)
        </label>
      </div>
    </Modal>
  )
}

function ValuesCard({ attribute, onEdit }: { attribute: Attribute; onEdit: () => void }) {
  const values = useQuery({ queryKey: ['attributes', attribute.id, 'values'], queryFn: () => attributesApi.values(attribute.id) })
  const [editing, setEditing] = useState<AttributeValue | 'new' | null>(null)
  const sorted = [...(values.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder || a.value.localeCompare(b.value))

  return (
    <>
      <Card
        title={
          <span>
            {attribute.displayName} <code className="fs-13">{attribute.code}</code>
          </span>
        }
        actions={
          <>
            <button type="button" className="btn btn-sm btn-soft-primary" onClick={onEdit}>
              <Icon name="bx-edit" /> Editar atributo
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => setEditing('new')}>
              <Icon name="bx-plus" /> Novo valor
            </button>
          </>
        }
        noBody
      >
        <div className="px-3 pt-2 text-muted fs-13">
          Valores em uso nunca são eliminados: desactive-os para os esconder de novas variantes (as existentes mantêm-nos).
        </div>
        {values.isLoading ? (
          <Loading />
        ) : values.error ? (
          <div className="p-3">
            <ErrorAlert error={values.error} />
          </div>
        ) : sorted.length === 0 ? (
          <Empty icon="bx-list-ul" title="Sem valores" />
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0 table-hover table-clickable">
              <thead className="bg-light-subtle">
                <tr>
                  <th>Valor</th>
                  {attribute.isVisual && <th>Cor</th>}
                  <th>Estado</th>
                  <th className="text-end">Ordem</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((v) => (
                  <tr key={v.id} onClick={() => setEditing(v)} className={v.isActive ? undefined : 'opacity-50'}>
                    <td className="fw-medium">{v.value}</td>
                    {attribute.isVisual && (
                      <td>
                        {hexOf(v) ? (
                          <span className="d-inline-flex align-items-center gap-2">
                            <span className="rounded-circle border d-inline-block" style={{ width: 18, height: 18, background: hexOf(v)! }} />
                            <code className="fs-12">{hexOf(v)}</code>
                          </span>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                    )}
                    <td>
                      <StatusBadge kind="active" value={v.isActive} />
                    </td>
                    <td className="text-end">{v.sortOrder}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {editing && <ValueFormModal attribute={attribute} value={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function ValueFormModal({ attribute, value, onClose }: { attribute: Attribute; value: AttributeValue | null; onClose: () => void }) {
  const [text, setText] = useState(value?.value ?? '')
  const [hex, setHex] = useState(value ? (hexOf(value) ?? '') : '')
  const [isActive, setIsActive] = useState(value?.isActive ?? true)
  const [sortOrder, setSortOrder] = useState(String(value?.sortOrder ?? 0))
  const [touched, setTouched] = useState(false)
  const mutation = useApiMutation(
    () => {
      const metadata: Record<string, unknown> = { ...(value?.metadata ?? {}) }
      if (attribute.isVisual && hex) metadata.hex = hex.toUpperCase()
      else delete metadata.hex
      const body = { value: text.trim(), metadata, isActive, sortOrder: Number(sortOrder) || 0 }
      return value ? attributesApi.updateValue(attribute.id, value.id, body) : attributesApi.createValue(attribute.id, body)
    },
    {
      invalidate: [['attributes', attribute.id, 'values'], ['category-attributes']],
      success: value ? 'Valor actualizado.' : 'Valor criado.',
      onSuccess: onClose,
    },
  )
  const server = mutation.error instanceof ApiError ? mutation.error.fieldErrors : {}
  const valueErr = server.value ?? (touched && !text.trim() ? 'Obrigatório.' : undefined)
  const hexErr = touched && hex && !HEX_RE.test(hex) ? 'Formato #RRGGBB.' : server.metadata

  return (
    <Modal
      open
      title={value ? `Editar valor “${value.value}”` : `Novo valor de ${attribute.displayName}`}
      onClose={onClose}
      onSubmit={() => {
        setTouched(true)
        if (!text.trim() || (hex && !HEX_RE.test(hex))) return
        mutation.mutate(undefined)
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
      <Field label="Valor" required error={valueErr} hint='Ex.: "Preto", "M", "128 GB".'>
        <input className={inputCls(valueErr)} maxLength={100} value={text} onChange={(e) => setText(e.target.value)} autoFocus />
      </Field>
      {attribute.isVisual && (
        <Field label="Cor (hex)" error={hexErr}>
          <div className="input-group">
            <input
              type="color"
              className="form-control form-control-color"
              value={HEX_RE.test(hex) ? hex : '#000000'}
              onChange={(e) => setHex(e.target.value.toUpperCase())}
              aria-label="Escolher cor"
            />
            <input className={inputCls(hexErr)} placeholder="#000000" value={hex} onChange={(e) => setHex(e.target.value.trim())} />
          </div>
        </Field>
      )}
      <Field label="Ordem" error={server.sortOrder}>
        <input type="number" className={inputCls(server.sortOrder)} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
      </Field>
      <div className="form-check form-switch">
        <input id="val-active" type="checkbox" className="form-check-input" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
        <label className="form-check-label" htmlFor="val-active">
          Activo (disponível para novas variantes)
        </label>
      </div>
    </Modal>
  )
}
