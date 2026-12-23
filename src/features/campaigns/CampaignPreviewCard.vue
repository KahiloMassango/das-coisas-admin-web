<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import { campaignsApi } from '../../api/endpoints'
import { Card, CopyButton, ErrorAlert, Icon, Spinner } from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, localInputToInstant } from '../../lib/format'
import { variantLabel } from '../../lib/labels'

const props = defineProps({
  campaign: { type: Object, required: true },
})

const qrVariant = ref('')
const qrAt = ref('')
const hasExperiment = computed(() => props.campaign.variantBPercent != null)
const preview = ref(null)
const now = ref(Date.now())

const createQr = useApiMutation(
  () => campaignsApi.preview(props.campaign.id, (hasExperiment.value && qrVariant.value) || null, localInputToInstant(qrAt.value)),
  {
    onSuccess: (res) => {
      preview.value = res
    },
  },
)

let timer = null
watch(preview, (p) => {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
  if (p) {
    timer = setInterval(() => {
      now.value = Date.now()
    }, 1000)
  }
})
onUnmounted(() => {
  if (timer) clearInterval(timer)
})

const remaining = computed(() =>
  preview.value ? Math.max(0, Math.floor((new Date(preview.value.expiresAt).getTime() - now.value) / 1000)) : 0,
)
</script>

<template>
  <Card title="Pré-visualização no telemóvel">
    <p class="text-muted fs-13">
      Gera um token de pré-visualização (30 min). Abra a app com uma conta de administrador e leia o QR: a página inicial mostra
      a versão guardada desta campanha com a faixa “PRÉ-VISUALIZAÇÃO” e sem registo de analytics.
    </p>
    <div class="row g-2 mb-3">
      <div v-if="hasExperiment" class="col-sm-6">
        <label class="form-label fs-13 mb-1">Variante simulada</label>
        <select v-model="qrVariant" class="form-select form-select-sm">
          <option value="">Automática</option>
          <option value="CONTROL">{{ variantLabel('CONTROL') }}</option>
          <option value="VARIANT_B">{{ variantLabel('VARIANT_B') }}</option>
        </select>
      </div>
      <div class="col-sm-6">
        <label class="form-label fs-13 mb-1">Momento simulado (Luanda)</label>
        <input v-model="qrAt" type="datetime-local" class="form-control form-control-sm" />
      </div>
    </div>
    <ErrorAlert v-if="createQr.error.value !== null && createQr.error.value !== undefined" :error="createQr.error.value" />
    <button
      type="button"
      class="btn btn-primary mb-3"
      :disabled="createQr.isPending.value"
      @click="createQr.mutate(undefined)"
    >
      <Spinner v-if="createQr.isPending.value" small />
      <Icon v-else name="bx-qr" class="me-1" />
      Gerar QR de pré-visualização
    </button>
    <div v-if="preview" class="text-center border rounded p-3">
      <img
        :src="`data:image/png;base64,${preview.qrCodePngBase64}`"
        alt="QR de pré-visualização"
        width="220"
        height="220"
        class="mb-2"
      />
      <div class="d-flex align-items-center justify-content-center gap-2 mb-2">
        <code class="fs-12 text-break">{{ preview.deepLink }}</code>
        <CopyButton :value="preview.deepLink" />
      </div>
      <div :class="remaining > 0 ? 'text-muted fs-13' : 'text-danger fs-13'">
        {{
          remaining > 0
            ? `Expira em ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')} (${formatDateTime(preview.expiresAt)})`
            : 'Token expirado — gere um novo.'
        }}
      </div>
    </div>
  </Card>
</template>
