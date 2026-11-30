import { useId, useState, type ReactNode } from 'react'

/** Clean tick step (1, 2, 5 × 10^n) so axis labels are round numbers. */
function niceStep(max: number, ticks = 4): number {
  if (max <= 0) return 1
  const raw = max / ticks
  const mag = 10 ** Math.floor(Math.log10(raw))
  const norm = raw / mag
  return (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag
}

function compact(n: number): string {
  if (n >= 10_000) return new Intl.NumberFormat('pt-AO', { notation: 'compact', maximumFractionDigits: 1 }).format(n)
  return new Intl.NumberFormat('pt-AO').format(n)
}

/** Column path: 4px rounded data end at the top, square at the baseline. */
function columnPath(x: number, y: number, w: number, h: number, r = 4): string {
  if (h <= 0) return ''
  const rr = Math.min(r, w / 2, h)
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`
}

export interface ColumnDatum {
  key: string
  label: string
  value: number
  /** Formatted value for the tooltip. */
  display?: string
}

/**
 * Single-series column chart (e.g. DAU per day). No legend: the card title names the series.
 * Every column has a full-height hit target with hover + keyboard focus tooltips; `tableLabel` adds a table view.
 */
export function ColumnChart({
  data,
  height = 220,
  tickEvery,
  tableLabel,
  valueLabel = 'Valor',
  refetching,
}: {
  data: ColumnDatum[]
  height?: number
  /** Show an x-axis label every N columns (default: ~7 labels). */
  tickEvery?: number
  tableLabel?: string
  valueLabel?: string
  refetching?: boolean
}) {
  const [active, setActive] = useState<number | null>(null)
  const [showTable, setShowTable] = useState(false)
  const titleId = useId()

  const W = 640
  const H = height
  const m = { top: 12, right: 8, bottom: 26, left: 44 }
  const innerW = W - m.left - m.right
  const innerH = H - m.top - m.bottom
  const max = Math.max(0, ...data.map((d) => d.value))
  const step = niceStep(max)
  const top = Math.max(step, Math.ceil(max / step) * step)
  const ticks: number[] = []
  for (let t = 0; t <= top + 1e-9; t += step) ticks.push(t)
  const band = data.length ? innerW / data.length : innerW
  const barW = Math.max(2, Math.min(24, band - 2)) // ≤ 24px, 2px surface gap between neighbours
  const every = tickEvery ?? Math.max(1, Math.ceil(data.length / 7))
  const y = (v: number) => m.top + innerH - (v / top) * innerH

  if (data.length === 0) return <div className="text-muted text-center py-5">Sem dados no período.</div>

  const a = active !== null ? data[active] : null
  return (
    <div>
      <div className={`chart-wrap${refetching ? ' is-refetching' : ''}`}>
        <svg className="chart-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={titleId} onMouseLeave={() => setActive(null)}>
          <title id={titleId}>{tableLabel ?? valueLabel}</title>
          {ticks.map((t) => (
            <g key={t}>
              {t > 0 && <line className="grid-line" x1={m.left} x2={W - m.right} y1={y(t)} y2={y(t)} />}
              <text className="axis-label" x={m.left - 6} y={y(t) + 4} textAnchor="end">
                {compact(t)}
              </text>
            </g>
          ))}
          <line className="baseline" x1={m.left} x2={W - m.right} y1={y(0)} y2={y(0)} />
          {data.map((d, i) => {
            const x = m.left + i * band + (band - barW) / 2
            const yy = y(d.value)
            return (
              <g key={d.key}>
                <path className={`bar${active === i ? ' is-active' : ''}`} d={columnPath(x, yy, barW, y(0) - yy)} />
                <rect
                  className="hit"
                  x={m.left + i * band}
                  y={m.top}
                  width={band}
                  height={innerH}
                  tabIndex={0}
                  aria-label={`${d.label}: ${d.display ?? d.value}`}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                />
                {i % every === 0 && (
                  <text className="axis-label" x={m.left + i * band + band / 2} y={H - 8} textAnchor="middle">
                    {d.label}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
        {a && active !== null && (
          <div
            className="chart-tooltip"
            style={{ left: `${((m.left + active * band + band / 2) / W) * 100}%`, top: `${(y(a.value) / H) * 100}%` }}
          >
            <span className="value">{a.display ?? a.value}</span>
            <span className="label">{a.label}</span>
          </div>
        )}
      </div>
      {tableLabel && (
        <>
          <button type="button" className="btn btn-link btn-sm px-0" onClick={() => setShowTable((v) => !v)} aria-expanded={showTable}>
            {showTable ? 'Ocultar tabela' : 'Ver como tabela'}
          </button>
          {showTable && (
            <div className="table-responsive" style={{ maxHeight: 240 }}>
              <table className="table table-sm mb-0">
                <caption className="visually-hidden">{tableLabel}</caption>
                <thead>
                  <tr>
                    <th>Dia</th>
                    <th className="text-end">{valueLabel}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((d) => (
                    <tr key={d.key}>
                      <td>{d.label}</td>
                      <td className="text-end num">{d.display ?? d.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export interface HBarDatum {
  key: string
  label: ReactNode
  value: number
  /** Text shown at the bar tip (value and, e.g., a rate). */
  display: ReactNode
}

/** Ranked / ordered horizontal bars on one baseline (funnel steps, failure reasons). Values are printed, so no table is needed. */
export function HBarList({ data, max }: { data: HBarDatum[]; max?: number }) {
  const top = max ?? Math.max(0, ...data.map((d) => d.value))
  if (data.length === 0) return <div className="text-muted">Sem dados.</div>
  return (
    <div className="hbar-list">
      {data.map((d) => (
        <div key={d.key} className="d-contents">
          <div className="fs-13">{d.label}</div>
          <div className="hbar-track">
            <div className="hbar-fill" style={{ width: top > 0 ? `${Math.max(0.5, (d.value / top) * 100)}%` : '0%' }} />
          </div>
          <div className="hbar-value fs-13">{d.display}</div>
        </div>
      ))}
    </div>
  )
}
