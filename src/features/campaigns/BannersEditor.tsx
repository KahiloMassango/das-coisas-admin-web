import { useMemo, useState } from 'react'
import type { CampaignBanner } from '../../api/types'
import { Card, ErrorAlert, Icon } from '../../components/ui/basics'

/** Spec 9.8: banner deep links must match this pattern (validation error otherwise). */
export const DEEP_LINK_RE = /^ldc:\/\/(product|category|merchant|campaign|search)\/.+/

interface Row {
  key: string
  imageUrl: string
  deepLink: string
  altText: string
}

let seq = 0
const toRows = (banners: CampaignBanner[]): Row[] =>
  [...banners].sort((a, b) => a.position - b.position).map((b) => ({ key: `b${++seq}`, imageUrl: b.imageUrl, deepLink: b.deepLink, altText: b.altText }))
const fromRows = (rows: Row[]): CampaignBanner[] =>
  rows.map((r, position) => ({ imageUrl: r.imageUrl.trim(), deepLink: r.deepLink.trim(), altText: r.altText.trim(), position }))

export function BannersEditor({
  banners,
  editable,
  pending,
  error,
  onSave,
}: {
  banners: CampaignBanner[]
  editable: boolean
  pending: boolean
  error: unknown
  onSave: (banners: CampaignBanner[]) => void
}) {
  const [rows, setRows] = useState<Row[]>(() => toRows(banners))
  const [touched, setTouched] = useState(false)
  const original = useMemo(() => JSON.stringify(fromRows(toRows(banners))), [banners])
  const dirty = JSON.stringify(fromRows(rows)) !== original

  const problems = rows.map((r) => ({
    imageUrl: !r.imageUrl.trim() ? 'Obrigatório.' : undefined,
    deepLink: !DEEP_LINK_RE.test(r.deepLink.trim()) ? 'ldc://product|category|merchant|campaign|search/…' : undefined,
    altText: !r.altText.trim() ? 'Obrigatório.' : undefined,
  }))
  const invalid = problems.some((p) => p.imageUrl || p.deepLink || p.altText)

  const update = (key: string, patch: Partial<Row>) => setRows(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  const move = (i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= rows.length) return
    const next = [...rows]
    ;[next[i], next[j]] = [next[j], next[i]]
    setRows(next)
  }

  return (
    <Card
      title="Banners"
      actions={
        editable && (
          <>
            <button type="button" className="btn btn-sm btn-light" disabled={!dirty || pending} onClick={() => setRows(toRows(banners))}>
              Repor
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              disabled={!dirty || pending}
              onClick={() => {
                setTouched(true)
                if (!invalid) onSave(fromRows(rows))
              }}
            >
              {pending && <span className="spinner-border spinner-border-sm me-1" />}
              Guardar banners
            </button>
          </>
        )
      }
    >
      <p className="text-muted fs-13">
        Mostrados pela secção “Banners da campanha”. Imagem 16:7 com pelo menos 1080 px de largura. Deep link no formato{' '}
        <code>ldc://product/…</code>, <code>ldc://category/…</code>, <code>ldc://merchant/…</code>, <code>ldc://campaign/…</code> ou{' '}
        <code>ldc://search/…</code>.
      </p>
      {error !== null && error !== undefined && <ErrorAlert error={error} />}
      {rows.length === 0 && <div className="text-muted text-center py-3 border rounded mb-3">Sem banners.</div>}
      <div className="d-flex flex-column gap-3 mb-3">
        {rows.map((r, i) => {
          const p: Partial<(typeof problems)[number]> = touched ? problems[i] : {}
          return (
            <div key={r.key} className="section-row">
              <div className="d-flex gap-3">
                <div className="flex-shrink-0" style={{ width: 128 }}>
                  <div className="ratio rounded overflow-hidden bg-light" style={{ ['--bs-aspect-ratio' as string]: `${(7 / 16) * 100}%` }}>
                    {r.imageUrl ? (
                      <img src={r.imageUrl} alt={r.altText} className="object-fit-cover" />
                    ) : (
                      <div className="d-flex align-items-center justify-content-center text-muted">
                        <Icon name="bx-image" className="fs-24" />
                      </div>
                    )}
                  </div>
                  <div className="text-center fs-12 text-muted mt-1">#{i + 1}</div>
                </div>
                <div className="flex-grow-1 min-w-0">
                  <input
                    className={`form-control form-control-sm mb-2${p.imageUrl ? ' is-invalid' : ''}`}
                    placeholder="URL da imagem (https://…)"
                    maxLength={500}
                    value={r.imageUrl}
                    disabled={!editable}
                    onChange={(e) => update(r.key, { imageUrl: e.target.value })}
                  />
                  <input
                    className={`form-control form-control-sm mb-2${p.deepLink ? ' is-invalid' : ''}`}
                    placeholder="ldc://campaign/black-friday"
                    maxLength={300}
                    value={r.deepLink}
                    disabled={!editable}
                    onChange={(e) => update(r.key, { deepLink: e.target.value })}
                  />
                  {p.deepLink && <div className="invalid-feedback d-block mt-n1 mb-2">{p.deepLink}</div>}
                  <input
                    className={`form-control form-control-sm${p.altText ? ' is-invalid' : ''}`}
                    placeholder="Texto alternativo (acessibilidade)"
                    maxLength={120}
                    value={r.altText}
                    disabled={!editable}
                    onChange={(e) => update(r.key, { altText: e.target.value })}
                  />
                </div>
                {editable && (
                  <div className="btn-group-vertical btn-group-sm align-self-start">
                    <button type="button" className="btn btn-light" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Subir">
                      <Icon name="bx-chevron-up" />
                    </button>
                    <button type="button" className="btn btn-light" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label="Descer">
                      <Icon name="bx-chevron-down" />
                    </button>
                    <button type="button" className="btn btn-soft-danger" onClick={() => setRows(rows.filter((x) => x.key !== r.key))} aria-label="Remover">
                      <Icon name="bx-trash" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
      {editable && (
        <button
          type="button"
          className="btn btn-sm btn-soft-primary"
          onClick={() => setRows([...rows, { key: `b${++seq}`, imageUrl: '', deepLink: 'ldc://campaign/', altText: '' }])}
        >
          <Icon name="bx-plus" /> Adicionar banner
        </button>
      )}
      {editable && dirty && <div className="text-warning fs-12 mt-2">Alterações por guardar.</div>}
    </Card>
  )
}
