import type { ReactNode } from 'react'
import { PRESETS, presetRange, type DateRange } from '../lib/dateRange'

export function DateRangeFilter({ value, onChange, children }: { value: DateRange; onChange: (r: DateRange) => void; children?: ReactNode }) {
  const activePreset = PRESETS.find((p) => {
    const r = presetRange(p.days)
    return r.from === value.from && r.to === value.to
  })
  return (
    <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
      <div className="btn-group btn-group-sm" role="group" aria-label="Período">
        {PRESETS.map((p) => (
          <button
            key={p.days}
            type="button"
            className={`btn ${activePreset?.days === p.days ? 'btn-primary' : 'btn-light'}`}
            onClick={() => onChange(presetRange(p.days))}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="d-flex align-items-center gap-1">
        <input
          type="date"
          className="form-control form-control-sm w-auto"
          value={value.from}
          max={value.to}
          onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })}
          aria-label="Desde"
        />
        <span className="text-muted">–</span>
        <input
          type="date"
          className="form-control form-control-sm w-auto"
          value={value.to}
          min={value.from}
          onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })}
          aria-label="Até"
        />
      </div>
      {children}
    </div>
  )
}
