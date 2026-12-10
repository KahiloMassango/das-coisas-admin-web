<script setup>
import { computed, ref } from 'vue'
import { ApiError } from '../../api/client'
import { deliveriesApi } from '../../api/endpoints'
import { Modal } from '../../components/ui'
import { errorMessage } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { formatMoney } from '../../lib/format'
import { failureReasonLabel } from '../../lib/labels'

const props = defineProps({
  delivery: { type: Object, required: true },
})

const emit = defineEmits(['close'])

const action = ref('REATTEMPT')
const refundDeliveryFee = ref(false)
const restock = ref(true)
const note = ref('')

const mutation = useApiMutation(
  () =>
    deliveriesApi.resolveFailure(
      props.delivery.id,
      action.value === 'REATTEMPT'
        ? { action: action.value, note: note.value.trim() || undefined }
        : { action: action.value, refundDeliveryFee: refundDeliveryFee.value, restock: restock.value, note: note.value.trim() || undefined },
    ),
  {
    invalidate: [['deliveries'], ['orders'], ['refunds']],
    success: () =>
      action.value === 'REATTEMPT'
        ? 'Nova tentativa registada. O mesmo estafeta mantém a encomenda.'
        : 'Sub-encomenda cancelada. Reembolso criado.',
    onSuccess: () => emit('close'),
  },
)

const fieldErr = computed(() => (mutation.error.value instanceof ApiError ? mutation.error.value.fieldErrors : {}))
</script>

<template>
  <Modal
    open
    :title="`Resolver falha — ${delivery.subOrderNumber}`"
    :on-submit="() => mutation.mutate(undefined)"
    @close="$emit('close')"
  >
    <div class="alert alert-light border mb-3 fs-13">
      Motivo indicado pelo estafeta: <strong>{{ failureReasonLabel(delivery.failureReason) }}</strong>
      <template v-if="delivery.failureNote"> — “{{ delivery.failureNote }}”</template>
    </div>
    <div class="d-flex flex-column gap-2 mb-3">
      <label :class="`border rounded p-3 cursor-pointer${action === 'REATTEMPT' ? ' border-primary' : ''}`">
        <input
          type="radio"
          class="form-check-input me-2"
          :checked="action === 'REATTEMPT'"
          @change="action = 'REATTEMPT'"
        />
        <strong>Nova tentativa</strong>
        <div class="text-muted fs-13 ms-4">
          A entrega volta a “Recolhida”; o mesmo estafeta mantém a encomenda e o cliente é notificado.
        </div>
      </label>
      <label :class="`border rounded p-3 cursor-pointer${action === 'CANCEL' ? ' border-danger' : ''}`">
        <input
          type="radio"
          class="form-check-input me-2"
          :checked="action === 'CANCEL'"
          @change="action = 'CANCEL'"
        />
        <strong>Cancelar e reembolsar</strong>
        <div class="text-muted fs-13 ms-4">
          Reembolso = subtotal − desconto (+ taxa de entrega se escolhido).
        </div>
      </label>
    </div>
    <div v-if="action === 'CANCEL'" class="mb-3 ps-1">
      <div class="form-check form-switch mb-2">
        <input
          id="refund-fee"
          v-model="refundDeliveryFee"
          type="checkbox"
          :class="`form-check-input${fieldErr.refundDeliveryFee ? ' is-invalid' : ''}`"
        />
        <label class="form-check-label" for="refund-fee">
          Reembolsar a taxa de entrega ({{ formatMoney(delivery.fee) }})
        </label>
      </div>
      <div class="form-check form-switch">
        <input
          id="restock"
          v-model="restock"
          type="checkbox"
          :class="`form-check-input${fieldErr.restock ? ' is-invalid' : ''}`"
        />
        <label class="form-check-label" for="restock">Repor stock dos artigos</label>
      </div>
    </div>
    <label class="form-label">Nota (opcional)</label>
    <textarea v-model="note" class="form-control" rows="2" maxlength="500" />
    <div v-if="mutation.error.value !== null && mutation.error.value !== undefined" class="mt-3 text-danger fs-13">
      {{ errorMessage(mutation.error.value) }}
    </div>
    <template #footer>
      <button type="button" class="btn btn-light" @click="$emit('close')">Cancelar</button>
      <button
        type="submit"
        :class="`btn ${action === 'CANCEL' ? 'btn-danger' : 'btn-primary'}`"
        :disabled="mutation.isPending.value"
      >
        <span v-if="mutation.isPending.value" class="spinner-border spinner-border-sm me-1" />
        {{ action === 'CANCEL' ? 'Cancelar sub-encomenda' : 'Registar nova tentativa' }}
      </button>
    </template>
  </Modal>
</template>
