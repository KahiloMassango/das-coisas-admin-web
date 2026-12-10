<script setup>
import { useQuery } from '@tanstack/vue-query'
import { computed, onUnmounted, ref, watch } from 'vue'
import { campaignsApi } from '../../api/endpoints'
import { Card, CopyButton, ErrorAlert, Icon, Loading, Spinner, Tabs } from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, localInputToInstant } from '../../lib/format'
import { variantLabel } from '../../lib/labels'
import PhonePreview from './PhonePreview.vue'

const props = defineProps({
  campaign: { type: Object, required: true },
})

const tab = ref('web')

// Web preview state
const webVariant = ref('')
const webAt = ref('')
const appVersion = ref('')
const userId = ref('')
const params = ref({})

const {
  data: resolved,
  isLoading: resolveLoading,
  isFetching: resolveFetching,
  error: resolveError,
  refetch: refetchResolve,
} = useQuery({
  queryKey: computed(() => ['campaign-resolve', props.campaign.id, params.value]),
  queryFn: () => campaignsApi.resolve(props.campaign.id, params.value),
  retry: false,
})

function updateWebPreview() {
  params.value = {
    variant: webVariant.value || undefined,
    at: localInputToInstant(webAt.value) ?? undefined,
    appVersion: appVersion.value ? Number(appVersion.value) : undefined,
    userId: userId.value || undefined,
  }
}

// QR preview state
const qrVariant = ref('')
const qrAt = ref('')
const preview = ref(null)
const now = ref(Date.now())

const createQr = useApiMutation(
  () => campaignsApi.preview(props.campaign.id, qrVariant.value || null, localInputToInstant(qrAt.value)),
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
  <Card title="Pré-visualização">
    <template #actions>
      <Tabs
        :value="tab"
        :options="[
          { value: 'web', label: 'Web' },
          { value: 'qr', label: 'No telemóvel (QR)' },
        ]"
        @change="tab = $event"
      />
    </template>

    <template v-if="tab === 'web'">
      <div class="row g-2 mb-3">
        <div class="col-sm-6">
          <label class="form-label fs-13 mb-1">Variante simulada</label>
          <select v-model="webVariant" class="form-select form-select-sm">
            <option value="">Automática</option>
            <option value="CONTROL">{{ variantLabel('CONTROL') }}</option>
            <option value="VARIANT_B">{{ variantLabel('VARIANT_B') }}</option>
          </select>
        </div>
        <div class="col-sm-6">
          <label class="form-label fs-13 mb-1">Momento simulado (Luanda)</label>
          <input v-model="webAt" type="datetime-local" class="form-control form-control-sm" />
        </div>
        <div class="col-sm-4">
          <label class="form-label fs-13 mb-1">Versão da app</label>
          <input
            v-model="appVersion"
            type="number"
            min="1"
            class="form-control form-control-sm"
            placeholder="mais recente"
          />
        </div>
        <div class="col-sm-8">
          <label class="form-label fs-13 mb-1">ID de utilizador (opcional)</label>
          <input
            class="form-control form-control-sm"
            placeholder="UUID do comprador"
            :value="userId"
            @input="userId = $event.target.value.trim()"
          />
        </div>
        <div class="col-12 d-flex gap-2">
          <button type="button" class="btn btn-sm btn-soft-primary" @click="updateWebPreview">
            <Icon name="bx-refresh" :class="resolveFetching ? 'bx-spin' : ''" /> Actualizar pré-visualização
          </button>
          <span class="text-muted fs-12 align-self-center">Mostra a versão guardada da campanha.</span>
        </div>
      </div>
      <Loading v-if="resolveLoading" />
      <ErrorAlert v-else-if="resolveError" :error="resolveError" :on-retry="() => refetchResolve()" />
      <PhonePreview v-else-if="resolved" :data="resolved" />
    </template>

    <template v-else>
      <p class="text-muted fs-13">
        Gera um token de pré-visualização (30 min). Abra a Store App com uma conta de administrador e leia o QR: a página inicial mostra
        esta campanha com a faixa “PRÉ-VISUALIZAÇÃO” e sem registo de analytics.
      </p>
      <div class="row g-2 mb-3">
        <div class="col-sm-6">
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
    </template>
  </Card>
</template>
