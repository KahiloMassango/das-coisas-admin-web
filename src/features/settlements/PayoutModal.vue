<script setup>
import { computed, ref } from 'vue'
import { ApiError } from '../../api/client'
import { settlementsApi } from '../../api/endpoints'
import { Badge, CopyButton, ErrorAlert, Field, Modal } from '../../components/ui'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { formatIban, formatMoney, instantToLocalInput, localInputToInstant, normalizeIban } from '../../lib/format'

const props = defineProps({
  merchantId: { type: String, required: true },
  merchant: { type: Object, default: undefined },
  entries: { type: Array, required: true },
  total: { type: String, required: true },
})

const emit = defineEmits(['close', 'done'])

const initialStatus = ref('PENDING')
const reference = ref('')
const paidAt = ref(instantToLocalInput(new Date().toISOString()))
const notes = ref('')
const proofUrl = ref('')
const touched = ref(false)

const mutation = useApiMutation(settlementsApi.createPayout, {
  invalidate: [['settlements']],
  success: (p) => `Pagamento de ${formatMoney(p.amount)} criado (${p.status}).`,
  onSuccess: () => emit('done'),
})

const server = computed(() => (mutation.error.value instanceof ApiError ? mutation.error.value.fieldErrors : {}))
const paidAtIso = computed(() => localInputToInstant(paidAt.value))
const isFuture = computed(() => !!paidAtIso.value && new Date(paidAtIso.value).getTime() > Date.now())
const isCompleted = computed(() => initialStatus.value === 'COMPLETED')

const errors = computed(() => ({
  reference:
    server.value.reference ??
    (touched.value && isCompleted.value && !reference.value.trim() ? 'Obrigatória para concluir já.' : undefined),
  paidAt:
    server.value.paidAt ??
    (touched.value && isCompleted.value && (!paidAtIso.value || isFuture.value)
      ? 'Data obrigatória e não futura.'
      : undefined),
  notes: server.value.notes,
  proofUrl: server.value.proofUrl,
}))

const invalid = computed(() => isCompleted.value && (!reference.value.trim() || !paidAtIso.value || isFuture.value))

function onSubmit() {
  touched.value = true
  if (invalid.value) return
  mutation.mutate({
    merchantProfileId: props.merchantId,
    ledgerEntryIds: props.entries.map((e) => e.id),
    initialStatus: initialStatus.value,
    reference: isCompleted.value ? reference.value.trim() : reference.value.trim() || undefined,
    paidAt: isCompleted.value && paidAtIso.value ? paidAtIso.value : undefined,
    notes: notes.value.trim() || undefined,
    proofUrl: proofUrl.value.trim() || undefined,
  })
}
</script>

<template>
  <Modal open size="lg" title="Criar pagamento à loja" :on-submit="onSubmit" @close="$emit('close')">
    <div :class="`p-3 rounded border mb-3 ${merchant?.iban ? 'bg-light-subtle' : 'alert-warning bg-warning-subtle'}`">
      <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
        <strong>{{ merchant?.storeName ?? 'Loja seleccionada' }}</strong>
        <CopyButton v-if="merchant?.iban" :value="normalizeIban(merchant.iban)" label="Copiar IBAN" />
        <Badge v-else tone="warning">IBAN não configurado</Badge>
      </div>
      <div v-if="merchant?.iban" class="fs-13">
        <div>
          <strong>IBAN:</strong> <code>{{ formatIban(merchant.iban) }}</code>
        </div>
        <div>
          <strong>Titular:</strong> {{ merchant.ibanHolderName || '—' }} · <strong>Banco:</strong>
          {{ merchant.bankName || '—' }}
        </div>
      </div>
      <div v-else class="fs-13 text-warning-emphasis">
        Esta loja ainda não tem IBAN configurado. Configure os dados bancários na ficha da loja antes de efectuar a transferência.
      </div>
    </div>

    <p class="mb-3">
      <strong>{{ entries.length }}</strong> entrada(s) seleccionada(s) · total líquido
      <strong>{{ formatMoney(total) }}</strong>.
    </p>

    <ErrorAlert
      v-if="mutation.error.value !== null && mutation.error.value !== undefined && Object.keys(server).length === 0"
      :error="mutation.error.value"
    />

    <div class="mb-3">
      <label class="form-label">Modo de criação</label>
      <div class="d-flex flex-column gap-2">
        <label class="form-check border rounded p-2 px-4 cursor-pointer">
          <input
            type="radio"
            name="payout-initial-status"
            class="form-check-input"
            :checked="initialStatus === 'PENDING'"
            @change="initialStatus = 'PENDING'"
          />
          <span class="fw-medium">Criar pagamento pendente</span>
          <span class="d-block text-muted fs-12">
            As entradas passam a “Em pagamento” sem exigir referência bancária imediata. Pode acompanhar a transferência depois.
          </span>
        </label>
        <label class="form-check border rounded p-2 px-4 cursor-pointer">
          <input
            type="radio"
            name="payout-initial-status"
            class="form-check-input"
            :checked="initialStatus === 'COMPLETED'"
            @change="initialStatus = 'COMPLETED'"
          />
          <span class="fw-medium">Registar pagamento já efectuado</span>
          <span class="d-block text-muted fs-12">
            As entradas passam directamente a “Pagas”. Requer referência da transferência e data de pagamento.
          </span>
        </label>
      </div>
    </div>

    <div class="row">
      <div class="col-md-6">
        <Field
          :label="isCompleted ? 'Referência da transferência' : 'Referência (opcional)'"
          :required="isCompleted"
          :error="errors.reference"
        >
          <input v-model="reference" :class="inputCls(errors.reference)" maxlength="100" />
        </Field>
      </div>
      <div v-if="isCompleted" class="col-md-6">
        <Field label="Data do pagamento (hora de Luanda)" required :error="errors.paidAt">
          <input v-model="paidAt" type="datetime-local" :class="inputCls(errors.paidAt)" />
        </Field>
      </div>
    </div>

    <Field label="URL do comprovativo (opcional)" :error="errors.proofUrl">
      <input v-model="proofUrl" :class="inputCls(errors.proofUrl)" maxlength="500" placeholder="https://…" />
    </Field>

    <Field label="Notas (opcional)" :error="errors.notes">
      <textarea v-model="notes" :class="inputCls(errors.notes)" rows="2" maxlength="500" />
    </Field>

    <template #footer>
      <button type="button" class="btn btn-light" @click="$emit('close')">Cancelar</button>
      <button type="submit" class="btn btn-primary" :disabled="mutation.isPending.value">
        <span v-if="mutation.isPending.value" class="spinner-border spinner-border-sm me-1" />
        {{ isCompleted ? `Registar ${formatMoney(total)}` : `Criar pendente (${formatMoney(total)})` }}
      </button>
    </template>
  </Modal>
</template>
