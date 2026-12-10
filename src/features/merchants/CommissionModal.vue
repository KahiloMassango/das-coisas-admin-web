<script setup>
import { computed, ref, watch } from 'vue'
import { ApiError } from '../../api/client'
import { merchantsApi } from '../../api/endpoints'
import { ErrorAlert, Modal } from '../../components/ui'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { toNumber } from '../../lib/format'

const props = defineProps({
  open: { type: Boolean, required: true },
  merchant: { type: Object, required: true },
})

const emit = defineEmits(['close'])

const current = computed(() => (toNumber(props.merchant.commissionRate) ?? 0) * 100)
const percent = ref(String(Number(current.value.toFixed(2))))

const mutation = useApiMutation((rate) => merchantsApi.updateCommission(props.merchant.id, rate), {
  invalidate: [['merchants']],
  success: 'Comissão actualizada.',
  onSuccess: () => emit('close'),
})

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      percent.value = String(Number(current.value.toFixed(2)))
      mutation.reset()
    }
  },
)

const value = computed(() => Number(percent.value.replace(',', '.')))
const invalid = computed(
  () => !Number.isFinite(value.value) || value.value < 0 || value.value > 50 || percent.value.trim() === '',
)
const serverField = computed(() =>
  mutation.error.value instanceof ApiError ? mutation.error.value.fieldErrors.commissionRate : undefined,
)

function onSubmit() {
  if (!invalid.value) mutation.mutate((value.value / 100).toFixed(4))
}
</script>

<template>
  <Modal :open="open" title="Alterar comissão" :on-submit="onSubmit" @close="$emit('close')">
    <label class="form-label">Taxa de comissão (%)</label>
    <div class="input-group">
      <input
        v-model="percent"
        type="number"
        step="0.01"
        min="0"
        max="50"
        :class="inputCls(invalid ? 'x' : serverField)"
        autofocus
      />
      <span class="input-group-text">%</span>
      <div class="invalid-feedback">{{ serverField ?? 'Entre 0 e 50 %.' }}</div>
    </div>
    <div class="form-text">Entre 0 % e 50 %. Afecta apenas as próximas encomendas desta loja.</div>
    <div v-if="mutation.error.value !== null && mutation.error.value !== undefined && !serverField" class="mt-3">
      <ErrorAlert :error="mutation.error.value" />
    </div>
    <template #footer>
      <button type="button" class="btn btn-light" @click="$emit('close')">Cancelar</button>
      <button type="submit" class="btn btn-primary" :disabled="invalid || mutation.isPending.value">
        Guardar
      </button>
    </template>
  </Modal>
</template>
