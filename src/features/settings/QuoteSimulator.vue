<script setup>
import { computed, ref } from 'vue'
import { ApiError } from '../../api/client'
import { deliverySettingsApi } from '../../api/endpoints'
import { Card, ErrorAlert, Field, Icon, KeyValue } from '../../components/ui'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDistance, formatMoney } from '../../lib/format'

const FIELDS = [
  ['storeLat', 'Loja — latitude'],
  ['storeLng', 'Loja — longitude'],
  ['dropoffLat', 'Cliente — latitude'],
  ['dropoffLng', 'Cliente — longitude'],
]

// Defaults: a store in Talatona and a drop-off in Kilamba (Luanda).
const q = ref({
  storeLat: '-8.9163',
  storeLng: '13.1829',
  dropoffLat: '-8.9958',
  dropoffLng: '13.2755',
  subtotal: '15000',
})
const result = ref(null)

const mutation = useApiMutation(deliverySettingsApi.quote, {
  onSuccess: (res) => {
    result.value = res
  },
})

const server = computed(() => (mutation.error.value instanceof ApiError ? mutation.error.value.fieldErrors : {}))

function onSubmit() {
  mutation.mutate({ ...q.value, subtotal: Number(q.value.subtotal || 0).toFixed(2) })
}
</script>

<template>
  <Card title="Simulador de cotação">
    <form novalidate @submit.prevent="onSubmit">
      <p class="text-muted fs-13">Usa os parâmetros guardados (não os valores por guardar do formulário).</p>
      <ErrorAlert
        v-if="mutation.error.value !== null && mutation.error.value !== undefined && Object.keys(server).length === 0"
        :error="mutation.error.value"
      />
      <div class="row">
        <div v-for="[k, label] in FIELDS" :key="k" class="col-sm-6">
          <Field :label="label" :error="server[k]">
            <input v-model="q[k]" type="number" step="0.000001" :class="inputCls(server[k])" />
          </Field>
        </div>
        <div class="col-sm-6">
          <Field label="Subtotal da loja (após desconto)" :error="server.subtotal">
            <div class="input-group">
              <input v-model="q.subtotal" type="number" step="0.01" min="0" :class="inputCls(server.subtotal)" />
              <span class="input-group-text">Kz</span>
            </div>
          </Field>
        </div>
        <div class="col-sm-6 d-flex align-items-end mb-3">
          <button type="submit" class="btn btn-soft-primary w-100" :disabled="mutation.isPending.value">
            <Icon name="bx-calculator" class="me-1" /> Calcular
          </button>
        </div>
      </div>
    </form>
    <div v-if="result" :class="`border rounded p-3 ${result.outOfRange ? 'border-danger' : 'border-success'}`">
      <div v-if="result.outOfRange" class="text-danger fw-medium">
        <Icon name="bx-error" /> Fora do raio de entrega ({{ formatDistance(result.distanceMeters) }}).
      </div>
      <template v-else>
        <div class="d-flex align-items-baseline gap-2 mb-2">
          <h3 class="mb-0">{{ formatMoney(result.fee) }}</h3>
          <span v-if="result.freeDelivery" class="badge badge-soft-success">Entrega grátis</span>
        </div>
        <KeyValue
          :items="[
            ['Distância', formatDistance(result.distanceMeters)],
            ['Taxa antes da entrega grátis', formatMoney(result.feeBeforeFreeDelivery)],
            ['Falta para entrega grátis', formatMoney(result.remainingForFreeDelivery)],
          ]"
        />
      </template>
    </div>
  </Card>
</template>
