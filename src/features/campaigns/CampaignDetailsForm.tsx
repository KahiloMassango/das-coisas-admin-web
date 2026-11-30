import { ApiError } from '../../api/client'
import type { CampaignTheme } from '../../api/types'
import { ErrorAlert, Field } from '../../components/ui/basics'
import { inputCls } from '../../components/ui/helpers'
import { themeLabel } from '../../lib/labels'
import { THEMES, detailsProblems, type DetailsValue } from './campaignDetails'

export function CampaignDetailsFields({
  value,
  onChange,
  touched,
  error,
  disabled,
}: {
  value: DetailsValue
  onChange: (v: DetailsValue) => void
  touched: boolean
  error: unknown
  disabled?: boolean
}) {
  const server = error instanceof ApiError ? error.fieldErrors : {}
  const local = touched ? detailsProblems(value) : {}
  const err = (k: keyof DetailsValue) => server[k] ?? local[k]
  const set = <K extends keyof DetailsValue>(k: K, v: DetailsValue[K]) => onChange({ ...value, [k]: v })

  return (
    <fieldset disabled={disabled}>
      {error !== null && error !== undefined && Object.keys(server).length === 0 && <ErrorAlert error={error} />}
      <div className="row">
        <div className="col-md-8">
          <Field label="Nome" required error={err('name')}>
            <input className={inputCls(err('name'))} maxLength={120} value={value.name} onChange={(e) => set('name', e.target.value)} />
          </Field>
        </div>
        <div className="col-md-4">
          <Field label="Tema" required error={err('theme')}>
            <select className={inputCls(err('theme'), 'form-select')} value={value.theme} onChange={(e) => set('theme', e.target.value as CampaignTheme)}>
              {THEMES.map((t) => (
                <option key={t} value={t}>
                  {themeLabel(t)}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="col-md-4">
          <Field label="Prioridade" error={err('priority')} hint="Maior ganha quando há sobreposição.">
            <input type="number" className={inputCls(err('priority'))} value={value.priority} onChange={(e) => set('priority', e.target.value)} />
          </Field>
        </div>
        <div className="col-md-4">
          <Field label="Início (Luanda)" required={!value.isDefault} error={err('startsAt')}>
            <input type="datetime-local" className={inputCls(err('startsAt'))} value={value.startsAt} onChange={(e) => set('startsAt', e.target.value)} />
          </Field>
        </div>
        <div className="col-md-4">
          <Field label="Fim (Luanda)" required={!value.isDefault} error={err('endsAt')}>
            <input type="datetime-local" className={inputCls(err('endsAt'))} value={value.endsAt} onChange={(e) => set('endsAt', e.target.value)} />
          </Field>
        </div>
      </div>
      <div className="form-check form-switch">
        <input id="camp-default" type="checkbox" className="form-check-input" checked={value.isDefault} onChange={(e) => set('isDefault', e.target.checked)} />
        <label className="form-check-label" htmlFor="camp-default">
          Layout padrão (sem datas; usado quando nenhuma campanha está activa — publicar substitui o padrão actual)
        </label>
      </div>
    </fieldset>
  )
}
