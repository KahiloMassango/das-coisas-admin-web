import { useState } from 'react'
import { Icon } from '../../components/ui/basics'

function parseList(raw: string): string[] {
  const trimmed = raw.trim()
  if (!trimmed) return []
  try {
    const parsed = JSON.parse(trimmed) as unknown
    if (Array.isArray(parsed)) return parsed.map((v) => String(v))
  } catch {
    // Fallback for comma-separated plain text
  }
  return trimmed
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function StringListInput({
  value,
  onChange,
  invalid,
}: {
  value: string
  onChange: (serialized: string) => void
  invalid?: boolean
}) {
  const [draftItem, setDraftItem] = useState('')
  const items = parseList(value)

  function commit(next: string[]) {
    onChange(JSON.stringify(next))
  }

  function addItem() {
    const clean = draftItem.trim()
    if (!clean) return
    commit([...items, clean])
    setDraftItem('')
  }

  function removeAt(idx: number) {
    commit(items.filter((_, i) => i !== idx))
  }

  function moveAt(idx: number, delta: number) {
    const target = idx + delta
    if (target < 0 || target >= items.length) return
    const next = [...items]
    ;[next[idx], next[target]] = [next[target], next[idx]]
    commit(next)
  }

  return (
    <div className={`border rounded p-2 ${invalid ? 'border-danger' : ''}`}>
      <div className="input-group input-group-sm mb-2">
        <input
          className="form-control"
          placeholder="Adicionar item…"
          value={draftItem}
          onChange={(e) => setDraftItem(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              addItem()
            }
          }}
        />
        <button type="button" className="btn btn-soft-primary" onClick={addItem} disabled={!draftItem.trim()}>
          <Icon name="bx-plus" /> Adicionar
        </button>
      </div>
      {items.length === 0 ? (
        <div className="text-muted fs-12">Lista vazia (<code>[]</code>).</div>
      ) : (
        <div className="d-flex flex-wrap gap-1">
          {items.map((item, idx) => (
            <span key={`${idx}:${item}`} className="badge badge-soft-secondary d-inline-flex align-items-center gap-1 py-1 px-2 fs-12">
              <span>{item}</span>
              {idx > 0 && (
                <button
                  type="button"
                  className="btn btn-link p-0 text-muted fs-12"
                  aria-label="Mover para trás"
                  onClick={() => moveAt(idx, -1)}
                >
                  <Icon name="bx-chevron-left" />
                </button>
              )}
              {idx < items.length - 1 && (
                <button
                  type="button"
                  className="btn btn-link p-0 text-muted fs-12"
                  aria-label="Mover para a frente"
                  onClick={() => moveAt(idx, 1)}
                >
                  <Icon name="bx-chevron-right" />
                </button>
              )}
              <button
                type="button"
                className="btn-close ms-1"
                style={{ fontSize: '0.55rem' }}
                aria-label="Remover item"
                onClick={() => removeAt(idx)}
              />
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
