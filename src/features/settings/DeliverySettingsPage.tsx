import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { ApiError } from '../../api/client'
import { deliverySettingsApi } from '../../api/endpoints'
import type { DeliveryQuote, DeliverySettings } from '../../api/types'
import { Card, ErrorAlert, Field, Icon, KeyValue, Loading, PageTitle } from '../../components/ui/basics'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, formatDistance, formatMoney, toNumber } from '../../lib/format'

type FormState = Record<'baseFee' | 'pricePerKm' | 'minFee' | 'maxFee' | 'roundingStep' | 'maxDeliveryRadiusKm' | 'freeDeliveryThreshold', string>

function toForm(s: DeliverySettings): FormState {
  const n = (v: unknown) => (toNumber(v) === null ? '' : String(toNumber(v)))
  return {
    baseFee: n(s.baseFee),
    pricePerKm: n(s.pricePerKm),
    minFee: n(s.minFee),
    maxFee: n(s.maxFee),
    roundingStep: n(s.roundingStep),
    maxDeliveryRadiusKm: n(s.maxDeliveryRadiusKm),
    freeDeliveryThreshold: n(s.freeDeliveryThreshold),
  }
}

const FIELDS: { key: keyof FormState; label: string; unit: string; hint?: string; min: number }[] = [
  { key: 'baseFee', label: 'Taxa base', unit: 'Kz', min: 0 },
  { key: 'pricePerKm', label: 'Preço por km', unit: 'Kz/km', min: 0 },
  { key: 'minFee', label: 'Taxa mínima', unit: 'Kz', min: 0 },
  { key: 'maxFee', label: 'Taxa máxima', unit: 'Kz', min: 0 },
  { key: 'roundingStep', label: 'Arredondar (para cima) a', unit: 'Kz', min: 0.01 },
  { key: 'maxDeliveryRadiusKm', label: 'Raio máximo de entrega', unit: 'km', min: 0.01 },
  { key: 'freeDeliveryThreshold', label: 'Entrega grátis a partir de', unit: 'Kz', hint: 'Por loja, após descontos. Vazio = desactivado.', min: 0 },
]

/** Spec 8.1: fee = clamp(ceil((base + perKm × km) / step) × step, min, max); free when subtotal ≥ threshold. */
function previewFee(f: FormState, km: number): number | null {
  const base = Number(f.baseFee)
  const perKm = Number(f.pricePerKm)
  const step = Number(f.roundingStep)
  const min = Number(f.minFee)
  const max = Number(f.maxFee)
  if (![base, perKm, step, min, max].every(Number.isFinite) || step <= 0) return null
  const raw = base + perKm * km
  return Math.min(Math.max(Math.ceil(raw / step) * step, min), max)
}

export function DeliverySettingsPage() {
  const query = useQuery({ queryKey: ['delivery-settings'], queryFn: deliverySettingsApi.get })
  if (query.isLoading) return <Loading />
  if (query.error || !query.data) return <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
  // Keyed by version: after a save (or a conflict refetch) the form starts again from the server values.
  return <DeliverySettingsView key={query.data.version} settings={query.data} />
}

function DeliverySettingsView({ settings }: { settings: DeliverySettings }) {
  const [form, setForm] = useState<FormState>(() => toForm(settings))

  const save = useApiMutation(
    (f: FormState) =>
      deliverySettingsApi.update({
        baseFee: Number(f.baseFee).toFixed(2),
        pricePerKm: Number(f.pricePerKm).toFixed(2),
        minFee: Number(f.minFee).toFixed(2),
        maxFee: Number(f.maxFee).toFixed(2),
        roundingStep: Number(f.roundingStep).toFixed(2),
        maxDeliveryRadiusKm: Number(f.maxDeliveryRadiusKm).toFixed(2),
        freeDeliveryThreshold: f.freeDeliveryThreshold.trim() === '' ? null : Number(f.freeDeliveryThreshold).toFixed(2),
        version: settings.version,
      }),
    { invalidate: [['delivery-settings']], success: 'Parâmetros de entrega guardados. Aplicam-se a novos carrinhos e checkouts.' },
  )

  const server = save.error instanceof ApiError ? save.error.fieldErrors : {}
  const local: Partial<Record<keyof FormState, string>> = {}
  for (const f of FIELDS) {
    const raw = form[f.key].trim()
    if (raw === '') {
      if (f.key !== 'freeDeliveryThreshold') local[f.key] = 'Obrigatório.'
    } else if (!(Number(raw) >= f.min)) local[f.key] = `Mínimo ${f.min}.`
  }
  if (!local.minFee && !local.maxFee && Number(form.minFee) > Number(form.maxFee)) local.maxFee = 'Deve ser ≥ taxa mínima.'
  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(settings))

  return (
    <>
      <PageTitle
        title="Preços de entrega"
        subtitle="Parâmetros globais da taxa de entrega (por loja/sub-encomenda) e simulador de cotações."
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Configuração' }, { label: 'Preços de entrega' }]}
      />
      <div className="row">
        <div className="col-xl-6">
          <Card title="Parâmetros">
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault()
                if (Object.keys(local).length === 0) save.mutate(form)
              }}
            >
              {save.error !== null && Object.keys(server).length === 0 && <ErrorAlert error={save.error} />}
              <div className="row">
                {FIELDS.map((f) => {
                  const err = server[f.key] ?? local[f.key]
                  return (
                    <div key={f.key} className="col-sm-6">
                      <Field label={f.label} error={err} hint={f.hint}>
                        <div className="input-group">
                          <input
                            type="number"
                            step="0.01"
                            min={f.min}
                            className={inputCls(err)}
                            value={form[f.key]}
                            onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                          />
                          <span className="input-group-text">{f.unit}</span>
                        </div>
                      </Field>
                    </div>
                  )
                })}
              </div>
              <div className="d-flex flex-wrap align-items-center gap-2">
                <button type="submit" className="btn btn-primary" disabled={!dirty || save.isPending || Object.keys(local).length > 0}>
                  {save.isPending && <span className="spinner-border spinner-border-sm me-1" />}
                  Guardar
                </button>
                <button type="button" className="btn btn-light" disabled={!dirty} onClick={() => setForm(toForm(settings))}>
                  Repor
                </button>
                <span className="text-muted fs-12 ms-auto">
                  Versão {settings.version} · actualizado {formatDateTime(settings.updatedAt)}
                </span>
              </div>
            </form>
          </Card>
          <Card title="Pré-visualização da tabela (valores do formulário)">
            <div className="table-responsive">
              <table className="table table-sm mb-0">
                <thead>
                  <tr>
                    {[1, 3, 5, 8, 10, 15].map((km) => (
                      <th key={km} className="text-end">
                        {km} km
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    {[1, 3, 5, 8, 10, 15].map((km) => {
                      const out = Number(form.maxDeliveryRadiusKm) > 0 && km > Number(form.maxDeliveryRadiusKm)
                      const fee = previewFee(form, km)
                      return (
                        <td key={km} className={`text-end text-nowrap${out ? ' text-muted' : ''}`}>
                          {out ? 'fora do raio' : fee === null ? '—' : formatMoney(fee)}
                        </td>
                      )
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-muted fs-12 mb-0 mt-2">
              Distância em linha recta (haversine) entre loja e endereço. Exemplo da especificação: 6,4 km → 500 + 150 × 6,4 = 1 460 → 1 500 Kz.
            </p>
          </Card>
        </div>
        <div className="col-xl-6">
          <QuoteSimulator />
        </div>
      </div>
    </>
  )
}

function QuoteSimulator() {
  // Defaults: a store in Talatona and a drop-off in Kilamba (Luanda).
  const [q, setQ] = useState({ storeLat: '-8.9163', storeLng: '13.1829', dropoffLat: '-8.9958', dropoffLng: '13.2755', subtotal: '15000' })
  const [result, setResult] = useState<DeliveryQuote | null>(null)
  const mutation = useApiMutation(deliverySettingsApi.quote, { onSuccess: setResult })
  const server = mutation.error instanceof ApiError ? mutation.error.fieldErrors : {}
  const fields: [keyof typeof q, string][] = [
    ['storeLat', 'Loja — latitude'],
    ['storeLng', 'Loja — longitude'],
    ['dropoffLat', 'Cliente — latitude'],
    ['dropoffLng', 'Cliente — longitude'],
  ]

  return (
    <Card title="Simulador de cotação">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          mutation.mutate({ ...q, subtotal: Number(q.subtotal || 0).toFixed(2) })
        }}
      >
        <p className="text-muted fs-13">Usa os parâmetros guardados (não os valores por guardar do formulário).</p>
        {mutation.error !== null && Object.keys(server).length === 0 && <ErrorAlert error={mutation.error} />}
        <div className="row">
          {fields.map(([k, label]) => (
            <div key={k} className="col-sm-6">
              <Field label={label} error={server[k]}>
                <input type="number" step="0.000001" className={inputCls(server[k])} value={q[k]} onChange={(e) => setQ({ ...q, [k]: e.target.value })} />
              </Field>
            </div>
          ))}
          <div className="col-sm-6">
            <Field label="Subtotal da loja (após desconto)" error={server.subtotal}>
              <div className="input-group">
                <input type="number" step="0.01" min="0" className={inputCls(server.subtotal)} value={q.subtotal} onChange={(e) => setQ({ ...q, subtotal: e.target.value })} />
                <span className="input-group-text">Kz</span>
              </div>
            </Field>
          </div>
          <div className="col-sm-6 d-flex align-items-end mb-3">
            <button type="submit" className="btn btn-soft-primary w-100" disabled={mutation.isPending}>
              <Icon name="bx-calculator" className="me-1" /> Calcular
            </button>
          </div>
        </div>
      </form>
      {result && (
        <div className={`border rounded p-3 ${result.outOfRange ? 'border-danger' : 'border-success'}`}>
          {result.outOfRange ? (
            <div className="text-danger fw-medium">
              <Icon name="bx-error" /> Fora do raio de entrega ({formatDistance(result.distanceMeters)}).
            </div>
          ) : (
            <>
              <div className="d-flex align-items-baseline gap-2 mb-2">
                <h3 className="mb-0">{formatMoney(result.fee)}</h3>
                {result.freeDelivery && <span className="badge badge-soft-success">Entrega grátis</span>}
              </div>
              <KeyValue
                items={[
                  ['Distância', formatDistance(result.distanceMeters)],
                  ['Taxa antes da entrega grátis', formatMoney(result.feeBeforeFreeDelivery)],
                  ['Falta para entrega grátis', formatMoney(result.remainingForFreeDelivery)],
                ]}
              />
            </>
          )}
        </div>
      )}
    </Card>
  )
}
