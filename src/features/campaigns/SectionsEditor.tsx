import { useMemo, useState } from 'react'
import type { CampaignSection, LayoutVariant } from '../../api/types'
import { Card, ErrorAlert, Icon, Tabs } from '../../components/ui/basics'
import { SECTION_TYPES, sectionLabel, variantLabel } from '../../lib/labels'

const VARIANTS: LayoutVariant[] = ['ALL', 'CONTROL', 'VARIANT_B']

interface Row {
  key: string
  sectionType: string
  title: string
}

type Draft = Record<LayoutVariant, Row[]>

let seq = 0
const nextKey = () => `r${++seq}`

function toDraft(sections: CampaignSection[]): Draft {
  const d: Draft = { ALL: [], CONTROL: [], VARIANT_B: [] }
  for (const s of [...sections].sort((a, b) => a.position - b.position)) {
    ;(d[s.variant] ?? d.ALL).push({ key: nextKey(), sectionType: s.sectionType, title: s.title ?? '' })
  }
  return d
}

function fromDraft(d: Draft): CampaignSection[] {
  return VARIANTS.flatMap((variant) =>
    d[variant].map((r, position) => ({ variant, sectionType: r.sectionType, position, title: r.title.trim() || null })),
  )
}

/** Remounted (keyed) by the container when the saved sections change. Sections per variant (`ALL` rows apply to every subject; `CONTROL` / `VARIANT_B` only to that A/B group, spec 9.6). */
export function SectionsEditor({
  sections,
  editable,
  pending,
  error,
  onSave,
}: {
  sections: CampaignSection[]
  editable: boolean
  pending: boolean
  error: unknown
  onSave: (sections: CampaignSection[]) => void
}) {
  const [variant, setVariant] = useState<LayoutVariant>('ALL')
  const [draft, setDraft] = useState<Draft>(() => toDraft(sections))
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)
  const [adding, setAdding] = useState('')

  const original = useMemo(() => JSON.stringify(fromDraft(toDraft(sections))), [sections])
  const dirty = JSON.stringify(fromDraft(draft)) !== original

  const rows = draft[variant]
  const used = new Set(rows.map((r) => r.sectionType))
  const setRows = (next: Row[]) => setDraft((d) => ({ ...d, [variant]: next }))

  const move = (from: number, to: number) => {
    if (to < 0 || to >= rows.length || from === to) return
    const next = [...rows]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    setRows(next)
  }

  return (
    <Card
      title="Secções"
      actions={
        editable && (
          <>
            <button type="button" className="btn btn-sm btn-light" disabled={!dirty || pending} onClick={() => setDraft(toDraft(sections))}>
              Repor
            </button>
            <button type="button" className="btn btn-sm btn-primary" disabled={!dirty || pending} onClick={() => onSave(fromDraft(draft))}>
              {pending && <span className="spinner-border spinner-border-sm me-1" />}
              Guardar secções
            </button>
          </>
        )
      }
    >
      <div className="mb-3">
        <Tabs
          value={variant}
          onChange={setVariant}
          options={VARIANTS.map((v) => ({ value: v, label: variantLabel(v), count: draft[v].length }))}
        />
      </div>
      <p className="text-muted fs-13">
        {variant === 'ALL'
          ? 'Secções mostradas a todos os utilizadores.'
          : `Secções da experiência A/B (${variantLabel(variant)}). Quando existem, substituem as de “Todas” para esse grupo.`}{' '}
        A ordem define a posição na página inicial. Cada tipo só pode aparecer uma vez por variante.
      </p>
      {error !== null && error !== undefined && <ErrorAlert error={error} />}
      {rows.length === 0 && <div className="text-muted text-center py-3 border rounded mb-3">Sem secções nesta variante.</div>}
      <div className="d-flex flex-column gap-2 mb-3">
        {rows.map((r, i) => (
          <div
            key={r.key}
            className={`section-row d-flex align-items-center gap-2${dragIndex === i ? ' dragging' : ''}${overIndex === i && dragIndex !== i ? ' drag-over' : ''}`}
            draggable={editable}
            onDragStart={(e) => {
              setDragIndex(i)
              e.dataTransfer.effectAllowed = 'move'
            }}
            onDragOver={(e) => {
              if (dragIndex === null) return
              e.preventDefault()
              setOverIndex(i)
            }}
            onDragLeave={() => setOverIndex((o) => (o === i ? null : o))}
            onDrop={(e) => {
              e.preventDefault()
              if (dragIndex !== null) move(dragIndex, i)
              setDragIndex(null)
              setOverIndex(null)
            }}
            onDragEnd={() => {
              setDragIndex(null)
              setOverIndex(null)
            }}
          >
            {editable && <Icon name="bx-grid-vertical" className="drag-handle text-muted fs-18" />}
            <span className="badge bg-light text-dark">{i + 1}</span>
            <div className="flex-grow-1 min-w-0">
              <div className="fw-medium">{sectionLabel(r.sectionType)}</div>
              <code className="fs-11 text-muted">{r.sectionType}</code>
            </div>
            <input
              className="form-control form-control-sm"
              style={{ maxWidth: 220 }}
              placeholder="Título (opcional)"
              maxLength={80}
              value={r.title}
              disabled={!editable}
              onChange={(e) => setRows(rows.map((x) => (x.key === r.key ? { ...x, title: e.target.value } : x)))}
              aria-label="Título da secção"
            />
            {editable && (
              <div className="btn-group btn-group-sm">
                <button type="button" className="btn btn-light" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label="Subir">
                  <Icon name="bx-chevron-up" />
                </button>
                <button type="button" className="btn btn-light" disabled={i === rows.length - 1} onClick={() => move(i, i + 1)} aria-label="Descer">
                  <Icon name="bx-chevron-down" />
                </button>
                <button type="button" className="btn btn-soft-danger" onClick={() => setRows(rows.filter((x) => x.key !== r.key))} aria-label="Remover">
                  <Icon name="bx-trash" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      {editable && (
        <div className="d-flex gap-2">
          <select className="form-select form-select-sm" value={adding} onChange={(e) => setAdding(e.target.value)}>
            <option value="">Adicionar secção…</option>
            {SECTION_TYPES.filter((t) => !used.has(t)).map((t) => (
              <option key={t} value={t}>
                {sectionLabel(t)}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-sm btn-soft-primary text-nowrap"
            disabled={!adding}
            onClick={() => {
              setRows([...rows, { key: nextKey(), sectionType: adding, title: '' }])
              setAdding('')
            }}
          >
            <Icon name="bx-plus" /> Adicionar
          </button>
        </div>
      )}
      {editable && dirty && <div className="text-warning fs-12 mt-2">Alterações por guardar.</div>}
    </Card>
  )
}
