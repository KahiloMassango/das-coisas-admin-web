<script setup>
import { useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { ApiError } from '../../api/client'
import { campaignsApi } from '../../api/endpoints'
import { Card, ConflictBanner, ErrorAlert, Icon } from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import { variantLabel } from '../../lib/labels'
import { DEFAULT_VARIANT_B_PERCENT } from './experiment'

const props = defineProps({
  campaign: { type: Object, required: true },
  editable: { type: Boolean, required: true },
})

const emit = defineEmits(['reload'])

const qc = useQueryClient()
const saved = props.campaign.variantBPercent ?? null
const enabled = ref(saved !== null)
const percent = ref(saved ?? DEFAULT_VARIANT_B_PERCENT)

const next = computed(() => (enabled.value ? percent.value : null))
const dirty = computed(() => next.value !== saved)
const live = computed(() => props.campaign.status === 'PUBLISHED')

const save = useApiMutation(
  () => campaignsApi.updateExperiment(props.campaign.id, next.value, props.campaign.version),
  {
    invalidate: [['campaigns']],
    refreshOnConflict: false,
    success: 'Teste A/B guardado.',
    onSuccess: (updated) => qc.setQueryData(['campaigns', 'detail', props.campaign.id], updated),
  },
)

const isConflictError = computed(
  () => save.error.value instanceof ApiError && save.error.value.code === 'CONCURRENT_MODIFICATION',
)

function onReload() {
  save.reset()
  emit('reload')
}
</script>

<template>
  <Card title="Teste A/B">
    <template v-if="editable" #actions>
      <button
        type="button"
        class="btn btn-sm btn-primary"
        :disabled="!dirty || save.isPending.value"
        @click="save.mutate(undefined)"
      >
        <span v-if="save.isPending.value" class="spinner-border spinner-border-sm me-1" />
        Guardar teste
      </button>
    </template>
    <ConflictBanner :error="save.error.value" :on-reload="onReload" />
    <ErrorAlert v-if="save.error.value && !isConflictError" :error="save.error.value" />
    <div class="form-check form-switch">
      <input id="ab-enabled" v-model="enabled" class="form-check-input" type="checkbox" :disabled="!editable" />
      <label class="form-check-label" for="ab-enabled">Mostrar secções diferentes a dois grupos de clientes</label>
    </div>
    <p v-if="!enabled" class="text-muted fs-13 mt-2 mb-0">Desligado: todos os clientes vêem as mesmas secções.</p>
    <div v-else class="mt-3">
      <label class="form-label" for="ab-percent">Clientes que vêem a Variante B</label>
      <input
        id="ab-percent"
        v-model.number="percent"
        type="range"
        class="form-range"
        min="1"
        max="99"
        :disabled="!editable"
        :aria-valuetext="`${percent}% na Variante B`"
      />
      <div class="d-flex justify-content-between fs-13">
        <span>{{ variantLabel('CONTROL') }}: <strong>{{ 100 - percent }}%</strong></span>
        <span>{{ variantLabel('VARIANT_B') }}: <strong>{{ percent }}%</strong></span>
      </div>
      <p class="text-muted fs-13 mt-2 mb-0">
        Cada cliente fica sempre no mesmo grupo enquanto a percentagem não mudar. Quem entra na conta a meio do teste
        pode mudar de grupo.
      </p>
    </div>
    <div v-if="live && dirty" class="alert alert-warning py-2 fs-13 mt-3 mb-0">
      <Icon name="bx-error" class="me-1" />
      {{
        enabled
          ? 'Ao guardar, a divisão muda já na app e os resultados recomeçam do zero.'
          : 'Ao guardar, o teste termina e todos passam a ver as secções de “Todas”. Os resultados ficam disponíveis.'
      }}
    </div>
  </Card>
</template>
