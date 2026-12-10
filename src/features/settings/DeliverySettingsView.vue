<script setup>
import { computed, ref } from 'vue'
import { ApiError } from '../../api/client'
import { deliverySettingsApi } from '../../api/endpoints'
import { Card, ErrorAlert, Field, PageTitle } from '../../components/ui'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, formatMoney, toNumber } from '../../lib/format'
import QuoteSimulator from './QuoteSimulator.vue'

function toForm(s) {
  const n = (v) => (toNumber(v) === null ? '' : String(toNumber(v)))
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

const FIELDS = [
  { key: 'baseFee', label: 'Taxa base', unit: 'Kz', min: 0 },
  { key: 'pricePerKm', label: 'Preço por km', unit: 'Kz/km', min: 0 },
  { key: 'minFee', label: 'Taxa mínima', unit: 'Kz', min: 0 },
  { key: 'maxFee', label: 'Taxa máxima', unit: 'Kz', min: 0 },
  { key: 'roundingStep', label: 'Arredondar (para cima) a', unit: 'Kz', min: 0.01 },
  { key: 'maxDeliveryRadiusKm', label: 'Raio máximo de entrega', unit: 'km', min: 0.01 },
  {
    key: 'freeDeliveryThreshold',
    label: 'Entrega grátis a partir de',
    unit: 'Kz',
    hint: 'Por loja, após descontos. Vazio = desactivado.',
    min: 0,
  },
]

const PREVIEW_KMS = [1, 3, 5, 8, 10, 15]

/** Spec 8.1: fee = clamp(ceil((base + perKm × km) / step) × step, min, max); free when subtotal ≥ threshold. */
function previewFee(f, km) {
  const base = Number(f.baseFee)
  const perKm = Number(f.pricePerKm)
  const step = Number(f.roundingStep)
  const min = Number(f.minFee)
  const max = Number(f.maxFee)
  if (![base, perKm, step, min, max].every(Number.isFinite) || step <= 0) return null
  const raw = base + perKm * km
  return Math.min(Math.max(Math.ceil(raw / step) * step, min), max)
}

const props = defineProps({
  settings: { type: Object, required: true },
})

const form = ref(toForm(props.settings))

const save = useApiMutation(
  (f) =>
    deliverySettingsApi.update({
      baseFee: Number(f.baseFee).toFixed(2),
      pricePerKm: Number(f.pricePerKm).toFixed(2),
      minFee: Number(f.minFee).toFixed(2),
      maxFee: Number(f.maxFee).toFixed(2),
      roundingStep: Number(f.roundingStep).toFixed(2),
      maxDeliveryRadiusKm: Number(f.maxDeliveryRadiusKm).toFixed(2),
      freeDeliveryThreshold: f.freeDeliveryThreshold.trim() === '' ? null : Number(f.freeDeliveryThreshold).toFixed(2),
      version: props.settings.version,
    }),
  {
    invalidate: [['delivery-settings']],
    success: 'Parâmetros de entrega guardados. Aplicam-se a novos carrinhos e checkouts.',
  },
)

const server = computed(() => (save.error.value instanceof ApiError ? save.error.value.fieldErrors : {}))
const local = computed(() => {
  const out = {}
  for (const f of FIELDS) {
    const raw = form.value[f.key].trim()
    if (raw === '') {
      if (f.key !== 'freeDeliveryThreshold') out[f.key] = 'Obrigatório.'
    } else if (!(Number(raw) >= f.min)) {
      out[f.key] = `Mínimo ${f.min}.`
    }
  }
  if (!out.minFee && !out.maxFee && Number(form.value.minFee) > Number(form.value.maxFee)) {
    out.maxFee = 'Deve ser ≥ taxa mínima.'
  }
  return out
})
const dirty = computed(() => JSON.stringify(form.value) !== JSON.stringify(toForm(props.settings)))

function onSubmit() {
  if (Object.keys(local.value).length === 0) save.mutate(form.value)
}
</script>

<template>
  <PageTitle
    title="Preços de entrega"
    subtitle="Parâmetros globais da taxa de entrega (por loja/sub-encomenda) e simulador de cotações."
    :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Configuração' }, { label: 'Preços de entrega' }]"
  />
  <div class="row">
    <div class="col-xl-6">
      <Card title="Parâmetros">
        <form novalidate @submit.prevent="onSubmit">
          <ErrorAlert
            v-if="save.error.value !== null && save.error.value !== undefined && Object.keys(server).length === 0"
            :error="save.error.value"
          />
          <div class="row">
            <div v-for="f in FIELDS" :key="f.key" class="col-sm-6">
              <Field :label="f.label" :error="server[f.key] ?? local[f.key]" :hint="f.hint">
                <div class="input-group">
                  <input
                    v-model="form[f.key]"
                    type="number"
                    step="0.01"
                    :min="f.min"
                    :class="inputCls(server[f.key] ?? local[f.key])"
                  />
                  <span class="input-group-text">{{ f.unit }}</span>
                </div>
              </Field>
            </div>
          </div>
          <div class="d-flex flex-wrap align-items-center gap-2">
            <button
              type="submit"
              class="btn btn-primary"
              :disabled="!dirty || save.isPending.value || Object.keys(local).length > 0"
            >
              <span v-if="save.isPending.value" class="spinner-border spinner-border-sm me-1" />
              Guardar
            </button>
            <button type="button" class="btn btn-light" :disabled="!dirty" @click="form = toForm(settings)">
              Repor
            </button>
            <span class="text-muted fs-12 ms-auto">
              Versão {{ settings.version }} · actualizado {{ formatDateTime(settings.updatedAt) }}
            </span>
          </div>
        </form>
      </Card>
      <Card title="Pré-visualização da tabela (valores do formulário)">
        <div class="table-responsive">
          <table class="table table-sm mb-0">
            <thead>
              <tr>
                <th v-for="km in PREVIEW_KMS" :key="km" class="text-end">{{ km }} km</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td
                  v-for="km in PREVIEW_KMS"
                  :key="km"
                  :class="`text-end text-nowrap${Number(form.maxDeliveryRadiusKm) > 0 && km > Number(form.maxDeliveryRadiusKm) ? ' text-muted' : ''}`"
                >
                  <template v-if="Number(form.maxDeliveryRadiusKm) > 0 && km > Number(form.maxDeliveryRadiusKm)">
                    fora do raio
                  </template>
                  <template v-else>
                    {{ previewFee(form, km) === null ? '—' : formatMoney(previewFee(form, km)) }}
                  </template>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="text-muted fs-12 mb-0 mt-2">
          Distância em linha recta (haversine) entre loja e endereço. Exemplo da especificação: 6,4 km → 500 + 150 × 6,4 = 1 460 → 1 500 Kz.
        </p>
      </Card>
    </div>
    <div class="col-xl-6">
      <QuoteSimulator />
    </div>
  </div>
</template>
