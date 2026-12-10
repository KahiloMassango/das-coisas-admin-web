<script setup>
import { computed, ref } from 'vue'
import { ApiError } from '../../api/client'
import { settlementsApi } from '../../api/endpoints'
import { Badge, ConflictBanner, CopyButton, ErrorAlert, Field, Icon, KeyValue, KeyValueRow, StatusBadge } from '../../components/ui'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import {
  formatDateTime,
  formatIban,
  formatMoney,
  instantToLocalInput,
  localInputToInstant,
  normalizeIban,
} from '../../lib/format'

function allowedTransitions(status) {
  switch (status) {
    case 'PENDING':
      return [
        { to: 'PROCESSING', label: 'Iniciar transferência', tone: 'info', icon: 'bx-transfer' },
        { to: 'COMPLETED', label: 'Concluir', tone: 'success', icon: 'bx-check-circle' },
        { to: 'CANCELLED', label: 'Cancelar', tone: 'dark', icon: 'bx-x-circle' },
      ]
    case 'PROCESSING':
      return [
        { to: 'COMPLETED', label: 'Concluir', tone: 'success', icon: 'bx-check-circle' },
        { to: 'FAILED', label: 'Marcar como falhado', tone: 'danger', icon: 'bx-error-circle' },
        { to: 'CANCELLED', label: 'Cancelar', tone: 'dark', icon: 'bx-x-circle' },
      ]
    default:
      return []
  }
}

const props = defineProps({
  payout: { type: Object, required: true },
})

const emit = defineEmits(['reload'])

const target = ref(null)
const transferReference = ref(props.payout.transferReference ?? props.payout.reference ?? '')
const paidAt = ref(instantToLocalInput(props.payout.paidAt ?? new Date().toISOString()))
const proofUrl = ref(props.payout.proofUrl ?? '')
const failureReason = ref('')
const notes = ref(props.payout.notes ?? '')
const touched = ref(false)

const mutation = useApiMutation((body) => settlementsApi.updatePayoutStatus(props.payout.id, body), {
  invalidate: [['settlements']],
  refreshOnConflict: false,
  success: 'Estado do pagamento actualizado.',
  onSuccess: () => {
    target.value = null
  },
})

const transitions = computed(() => allowedTransitions(props.payout.status))
const snapshotNorm = computed(() => normalizeIban(props.payout.ibanSnapshot ?? ''))
const currentNorm = computed(() => normalizeIban(props.payout.currentIban ?? ''))
const ibanChanged = computed(
  () => snapshotNorm.value !== currentNorm.value && (!!snapshotNorm.value || !!currentNorm.value),
)

const paidAtIso = computed(() => localInputToInstant(paidAt.value))
const isFuturePaidAt = computed(() => !!paidAtIso.value && new Date(paidAtIso.value).getTime() > Date.now())
const needsReference = computed(
  () => target.value === 'COMPLETED' && !props.payout.reference && !transferReference.value.trim(),
)
const needsFailureReason = computed(() => target.value === 'FAILED' && !failureReason.value.trim())

const server = computed(() => (mutation.error.value instanceof ApiError ? mutation.error.value.fieldErrors : {}))
const errors = computed(() => ({
  transferReference:
    server.value.transferReference ??
    (touched.value && needsReference.value ? 'Obrigatória para concluir o pagamento.' : undefined),
  paidAt:
    server.value.paidAt ??
    (touched.value && target.value === 'COMPLETED' && isFuturePaidAt.value ? 'Não pode ser futura.' : undefined),
  failureReason:
    server.value.failureReason ??
    (touched.value && needsFailureReason.value ? 'Indique o motivo da falha.' : undefined),
  proofUrl: server.value.proofUrl,
  notes: server.value.notes,
}))

function submitTransition() {
  if (!target.value) return
  touched.value = true
  if (
    needsReference.value ||
    needsFailureReason.value ||
    (target.value === 'COMPLETED' && isFuturePaidAt.value)
  ) {
    return
  }

  const body = {
    status: target.value,
    version: props.payout.version,
    notes: notes.value.trim() || undefined,
  }
  if (target.value === 'COMPLETED') {
    if (transferReference.value.trim()) body.transferReference = transferReference.value.trim()
    if (paidAtIso.value) body.paidAt = paidAtIso.value
    if (proofUrl.value.trim()) body.proofUrl = proofUrl.value.trim()
  }
  if (target.value === 'FAILED') {
    body.failureReason = failureReason.value.trim()
  }
  mutation.mutate(body)
}

function toggleTarget(to) {
  mutation.reset()
  touched.value = false
  target.value = target.value === to ? null : to
}

function onReload() {
  mutation.reset()
  emit('reload')
}
</script>

<template>
  <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-3 mb-3 border-bottom">
    <div>
      <h5 class="mb-1">{{ payout.storeName }}</h5>
      <div class="d-flex flex-wrap align-items-center gap-2">
        <StatusBadge kind="payout" :value="payout.status" />
        <span class="fw-semibold fs-16">{{ formatMoney(payout.amount) }}</span>
        <span class="text-muted fs-12">v{{ payout.version }}</span>
      </div>
    </div>
    <div class="text-end text-muted fs-12">
      <div>Criado: {{ formatDateTime(payout.createdAt) }}</div>
      <div v-if="payout.processedAt">Processado: {{ formatDateTime(payout.processedAt) }}</div>
      <div v-if="payout.paidAt">Pago: {{ formatDateTime(payout.paidAt) }}</div>
    </div>
  </div>

  <div v-if="ibanChanged" class="alert alert-warning mb-3">
    <div class="fw-semibold mb-1">
      <Icon name="bx-error" class="me-1" /> O IBAN actual da loja difere do registado neste lote
    </div>
    <div class="fs-13">
      <div>
        <strong>IBAN no lote:</strong> <code>{{ formatIban(payout.ibanSnapshot) }}</code>
        ({{ payout.ibanHolderNameSnapshot ?? '—' }} · {{ payout.bankNameSnapshot ?? '—' }})
      </div>
      <div>
        <strong>IBAN actual da loja:</strong> <code>{{ formatIban(payout.currentIban) }}</code>
        ({{ payout.currentIbanHolderName ?? '—' }} · {{ payout.currentBankName ?? '—' }})
      </div>
    </div>
  </div>

  <div class="row g-3 mb-3">
    <div class="col-md-6">
      <div class="p-3 bg-light-subtle rounded border h-100">
        <div class="d-flex align-items-center justify-content-between mb-2">
          <strong class="fs-13 text-uppercase text-muted">Dados bancários (snapshot)</strong>
          <CopyButton v-if="payout.ibanSnapshot" :value="normalizeIban(payout.ibanSnapshot)" label="Copiar IBAN" />
          <Badge v-else tone="warning">Sem IBAN</Badge>
        </div>
        <KeyValue>
          <KeyValueRow label="IBAN">
            <code v-if="payout.ibanSnapshot">{{ formatIban(payout.ibanSnapshot) }}</code>
            <template v-else>—</template>
          </KeyValueRow>
          <KeyValueRow label="Titular" :value="payout.ibanHolderNameSnapshot" />
          <KeyValueRow label="Banco" :value="payout.bankNameSnapshot" />
        </KeyValue>
      </div>
    </div>
    <div class="col-md-6">
      <div class="p-3 bg-light-subtle rounded border h-100">
        <strong class="fs-13 text-uppercase text-muted d-block mb-2">Referências e notas</strong>
        <KeyValue>
          <KeyValueRow label="Ref. inicial" :value="payout.reference" />
          <KeyValueRow label="Ref. transferência" :value="payout.transferReference" />
          <KeyValueRow label="Comprovativo">
            <a v-if="payout.proofUrl" :href="payout.proofUrl" target="_blank" rel="noreferrer">
              Abrir ligação <Icon name="bx-link-external" />
            </a>
            <template v-else>—</template>
          </KeyValueRow>
          <KeyValueRow label="Notas" :value="payout.notes" />
          <KeyValueRow v-if="payout.failureReason" label="Motivo da falha">
            <span class="text-danger">{{ payout.failureReason }}</span>
          </KeyValueRow>
        </KeyValue>
      </div>
    </div>
  </div>

  <div class="mb-3">
    <strong class="fs-13 d-block mb-2">Entradas do razão incluídas ({{ payout.ledgerEntryIds.length }})</strong>
    <div class="border rounded p-2 bg-light-subtle" style="max-height: 140px; overflow-y: auto">
      <span v-if="payout.ledgerEntryIds.length === 0" class="text-muted fs-12">Nenhuma entrada associada.</span>
      <div v-else class="d-flex flex-wrap gap-1">
        <code v-for="entryId in payout.ledgerEntryIds" :key="entryId" class="fs-11 bg-body border rounded px-1">
          {{ entryId }}
        </code>
      </div>
    </div>
  </div>

  <ConflictBanner :error="mutation.error.value" :on-reload="onReload" />
  <ErrorAlert
    v-if="
      mutation.error.value !== null &&
      mutation.error.value !== undefined &&
      !(mutation.error.value instanceof ApiError && mutation.error.value.code === 'CONCURRENT_MODIFICATION') &&
      Object.keys(server).length === 0
    "
    :error="mutation.error.value"
  />

  <div v-if="transitions.length > 0" class="border rounded p-3">
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
      <strong class="fs-14">Actualizar estado</strong>
      <div class="d-flex flex-wrap gap-2">
        <button
          v-for="t in transitions"
          :key="t.to"
          type="button"
          :class="`btn btn-sm ${target === t.to ? `btn-${t.tone}` : `btn-soft-${t.tone}`}`"
          @click="toggleTarget(t.to)"
        >
          <Icon :name="t.icon" class="me-1" />
          {{ t.label }}
        </button>
      </div>
    </div>

    <div v-if="target" class="pt-2 border-top mt-2">
      <div v-if="target === 'FAILED' || target === 'CANCELLED'" class="alert alert-warning py-2 fs-13 mb-3">
        Ao marcar este pagamento como {{ target === 'FAILED' ? 'falhado' : 'cancelado' }}, todas as entradas em estado
        <strong>Em pagamento</strong> regressam a <strong>Por pagar</strong>.
      </div>

      <div v-if="target === 'COMPLETED'" class="row">
        <div class="col-md-6">
          <Field label="Referência da transferência" :required="!payout.reference" :error="errors.transferReference">
            <input
              v-model="transferReference"
              :class="inputCls(errors.transferReference)"
              maxlength="100"
            />
          </Field>
        </div>
        <div class="col-md-6">
          <Field label="Data do pagamento (Luanda)" :error="errors.paidAt">
            <input v-model="paidAt" type="datetime-local" :class="inputCls(errors.paidAt)" />
          </Field>
        </div>
        <div class="col-12">
          <Field label="URL do comprovativo (opcional)" :error="errors.proofUrl">
            <input
              v-model="proofUrl"
              :class="inputCls(errors.proofUrl)"
              maxlength="500"
              placeholder="https://…"
            />
          </Field>
        </div>
      </div>

      <Field v-if="target === 'FAILED'" label="Motivo da falha" required :error="errors.failureReason">
        <textarea v-model="failureReason" :class="inputCls(errors.failureReason)" rows="2" maxlength="500" />
      </Field>

      <Field label="Notas (opcional)" :error="errors.notes">
        <textarea v-model="notes" :class="inputCls(errors.notes)" rows="2" maxlength="500" />
      </Field>

      <div class="d-flex justify-content-end gap-2">
        <button
          type="button"
          class="btn btn-sm btn-light"
          :disabled="mutation.isPending.value"
          @click="target = null"
        >
          Cancelar
        </button>
        <button
          type="button"
          class="btn btn-sm btn-primary"
          :disabled="mutation.isPending.value"
          @click="submitTransition"
        >
          <span v-if="mutation.isPending.value" class="spinner-border spinner-border-sm me-1" />
          Confirmar transição
        </button>
      </div>
    </div>
  </div>
  <div v-else class="alert alert-light border mb-0 fs-13">
    Este pagamento encontra-se num estado terminal (<strong>{{ payout.status }}</strong>) e não permite novas transições.
  </div>
</template>
