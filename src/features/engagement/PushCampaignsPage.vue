<script setup>
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { ApiError } from '../../api/client'
import { pushCampaignsApi } from '../../api/endpoints'
import {
  Badge,
  Card,
  ConfirmModal,
  Empty,
  ErrorAlert,
  Field,
  Icon,
  KeyValue,
  KeyValueRow,
  Loading,
  Modal,
  PageTitle,
  Pagination,
  Spinner,
  StatusBadge,
  Tabs,
} from '../../components/ui'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, localInputToInstant } from '../../lib/format'
import { useDebounced, useUrlFilters } from '../../lib/hooks'
import { audienceLabel, notificationCategoryLabel } from '../../lib/labels'
import AudienceSelector from './AudienceSelector.vue'
import DeepLinkField from './DeepLinkField.vue'
import { cleanTargetFilter } from './audienceHelpers'

const FILTER_KEYS = ['status']
const PUSH_AUDIENCES = ['ALL_BUYERS', 'ALL_MERCHANTS', 'ALL_COURIERS', 'SPECIFIC_USERS', 'SEGMENT']
const SEND_MODES = [
  ['draft', 'Guardar rascunho'],
  ['now', 'Enviar agora'],
  ['schedule', 'Agendar'],
]

let pairSeq = 0

function readEstimate(res) {
  if (!res) return null
  const eligible = res.eligibleUsers ?? res.targetedUsers ?? res.estimatedUsers ?? 0
  const active = res.usersWithActiveDevices ?? res.activeDevices ?? res.estimatedDevices ?? 0
  return { eligible, active }
}

const qc = useQueryClient()
const { values, set, page } = useUrlFilters(FILTER_KEYS)
const status = computed(() => values.value.status || '')

const title = ref('')
const body = ref('')
const imageUrl = ref('')
const deepLink = ref('')
const fiamTriggerEvent = ref('')
const dataPairs = ref([])
const category = ref('MARKETING')
const audience = ref('ALL_BUYERS')
const filter = ref({})
const respectQuietHours = ref(true)
const respectMarketingCap = ref(true)
const saveToInbox = ref(true)
const sendMode = ref('draft')
const scheduledAt = ref('')
const touched = ref(false)
const linkIncomplete = ref(false)

const confirmAction = ref(null)
const detailCampaign = ref(null)

const listFilters = computed(() => ({ status: status.value || undefined, page: page.value, size: 20 }))
const {
  data: history,
  isLoading: historyLoading,
  error: historyError,
  refetch: refetchHistory,
} = useQuery({
  queryKey: computed(() => ['push-campaigns', 'list', listFilters.value]),
  queryFn: () => pushCampaignsApi.list(listFilters.value),
  placeholderData: keepPreviousData,
})

const estimatePayload = useDebounced(
  () => ({
    targetAudience: audience.value,
    targetFilter: cleanTargetFilter(audience.value, filter.value),
    category: category.value,
    respectQuietHours: respectQuietHours.value,
    respectMarketingCap: respectMarketingCap.value,
  }),
  400,
)

const {
  data: estimateData,
  isFetching: estimateFetching,
  error: estimateError,
  refetch: refetchEstimate,
} = useQuery({
  queryKey: computed(() => ['push-campaigns', 'estimate', estimatePayload.value]),
  queryFn: () => pushCampaignsApi.estimateAudience(estimatePayload.value),
  retry: false,
})

const createMutation = useApiMutation(
  ({ req, sendNow }) =>
    sendNow ? pushCampaignsApi.createAndSend(req) : pushCampaignsApi.create({ ...req, sendImmediately: false }),
  {
    invalidate: [['push-campaigns']],
    success: (c, { sendNow }) =>
      sendNow || c?.status === 'SENT' || c?.status === 'SENDING'
        ? 'Campanha push colocada em envio.'
        : c?.status === 'SCHEDULED'
          ? `Campanha agendada para ${formatDateTime(c.scheduledAt)}.`
          : 'Rascunho de campanha guardado.',
    onSuccess: () => {
      title.value = ''
      body.value = ''
      imageUrl.value = ''
      deepLink.value = ''
      fiamTriggerEvent.value = ''
      dataPairs.value = []
      scheduledAt.value = ''
      sendMode.value = 'draft'
      touched.value = false
    },
    onError: (_err, { sendNow }) => {
      if (sendNow) void qc.invalidateQueries({ queryKey: ['push-campaigns'] })
    },
  },
)

const sendMutation = useApiMutation((id) => pushCampaignsApi.send(id), {
  invalidate: [['push-campaigns']],
  success: 'Envio da campanha iniciado.',
  onSuccess: () => {
    confirmAction.value = null
  },
})

const cancelMutation = useApiMutation((id) => pushCampaignsApi.cancel(id), {
  invalidate: [['push-campaigns']],
  success: 'Campanha cancelada.',
  onSuccess: () => {
    confirmAction.value = null
  },
})

const scheduledIso = computed(() => localInputToInstant(scheduledAt.value))
const scheduledInPast = computed(
  () => sendMode.value === 'schedule' && (!scheduledIso.value || new Date(scheduledIso.value).getTime() <= Date.now()),
)

const localErrors = computed(() => ({
  deepLink: linkIncomplete.value ? 'Escolha o destino ou “Nenhum”.' : undefined,
  title: !title.value.trim() ? 'Obrigatório.' : title.value.trim().length > 150 ? 'Máximo 150 caracteres.' : undefined,
  body: !body.value.trim() ? 'Obrigatório.' : body.value.trim().length > 500 ? 'Máximo 500 caracteres.' : undefined,
  targetFilter:
    audience.value === 'SPECIFIC_USERS' && (!filter.value.userIds || filter.value.userIds.length === 0)
      ? 'Seleccione pelo menos um utilizador.'
      : undefined,
  scheduledAt:
    sendMode.value === 'schedule' && scheduledInPast.value
      ? 'Indique uma data e hora futura (hora de Luanda).'
      : undefined,
}))

const server = computed(() =>
  createMutation.error.value instanceof ApiError ? createMutation.error.value.fieldErrors : {},
)
function err(k) {
  return server.value[k] ?? (touched.value ? localErrors.value[k] : undefined)
}
const estimate = computed(() => readEstimate(estimateData.value))

function addPair() {
  dataPairs.value = [...dataPairs.value, { id: ++pairSeq, key: '', value: '' }]
}
function updatePair(id, patch) {
  dataPairs.value = dataPairs.value.map((x) => (x.id === id ? { ...x, ...patch } : x))
}
function removePair(id) {
  dataPairs.value = dataPairs.value.filter((x) => x.id !== id)
}

function handleSubmit() {
  touched.value = true
  if (Object.values(localErrors.value).some(Boolean)) return

  const dataPayload = {}
  for (const p of dataPairs.value) {
    if (p.key.trim()) dataPayload[p.key.trim()] = p.value
  }

  const req = {
    title: title.value.trim(),
    body: body.value.trim(),
    imageUrl: imageUrl.value.trim() || undefined,
    deepLink: deepLink.value.trim() || undefined,
    fiamTriggerEvent: fiamTriggerEvent.value.trim() || undefined,
    dataPayload: Object.keys(dataPayload).length > 0 ? dataPayload : undefined,
    category: category.value,
    targetAudience: audience.value,
    targetFilter: cleanTargetFilter(audience.value, filter.value),
    respectQuietHours: respectQuietHours.value,
    respectMarketingCap: respectMarketingCap.value,
    saveToInbox: saveToInbox.value,
    sendImmediately: false,
    scheduledAt: sendMode.value === 'schedule' && scheduledIso.value ? scheduledIso.value : undefined,
  }
  createMutation.mutate({ req, sendNow: sendMode.value === 'now' })
}
</script>

<template>
  <PageTitle
    title="Campanhas Push FCM"
    subtitle="Envio de notificações push segmentadas com suporte a deep links e eventos FIAM."
    :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Comunicação' }, { label: 'Push FCM' }]"
  />

  <Card title="Compositor de notificação">
    <ErrorAlert
      v-if="createMutation.error.value !== null && createMutation.error.value !== undefined && Object.keys(server).length === 0"
      :error="createMutation.error.value"
    />
    <div class="row g-4">
      <div class="col-xl-7">
        <div class="row">
          <div class="col-md-8">
            <Field label="Título" required :error="err('title')" :hint="`${title.length}/150 caracteres`">
              <input v-model="title" :class="inputCls(err('title'))" maxlength="150" />
            </Field>
          </div>
          <div class="col-md-4">
            <Field label="Categoria">
              <select v-model="category" class="form-select">
                <option value="MARKETING">Marketing</option>
                <option value="TRANSACTIONAL">Transaccional</option>
              </select>
            </Field>
          </div>
        </div>

        <Field label="Mensagem" required :error="err('body')" :hint="`${body.length}/500 caracteres`">
          <textarea v-model="body" :class="inputCls(err('body'))" rows="3" maxlength="500" />
        </Field>

        <div class="row">
          <div class="col-md-6">
            <Field label="URL da imagem (opcional)">
              <input v-model="imageUrl" class="form-control" maxlength="500" placeholder="https://…" />
            </Field>
          </div>
          <div class="col-md-6">
            <Field label="Evento FIAM (opcional)" hint="Dispara evento no Firebase In-App Messaging ao chegar.">
              <input
                v-model="fiamTriggerEvent"
                class="form-control"
                maxlength="100"
                placeholder="ex.: promo_flash_open"
              />
            </Field>
          </div>
        </div>

        <DeepLinkField
          v-model="deepLink"
          :error="err('deepLink')"
          :store-app="!['ALL_COURIERS', 'ALL_MERCHANTS'].includes(audience)"
          @incomplete="linkIncomplete = $event"
        />

        <div class="mb-3">
          <div class="d-flex align-items-center justify-content-between mb-1">
            <label class="form-label mb-0">Payload adicional (`dataPayload`, opcional)</label>
            <button type="button" class="btn btn-xs btn-soft-primary" @click="addPair">
              <Icon name="bx-plus" /> Adicionar par
            </button>
          </div>
          <div v-for="pair in dataPairs" :key="pair.id" class="input-group input-group-sm mb-1">
            <input
              class="form-control"
              placeholder="Chave"
              :value="pair.key"
              @input="updatePair(pair.id, { key: $event.target.value })"
            />
            <input
              class="form-control"
              placeholder="Valor"
              :value="pair.value"
              @input="updatePair(pair.id, { value: $event.target.value })"
            />
            <button
              type="button"
              class="btn btn-soft-danger"
              aria-label="Remover par"
              @click="removePair(pair.id)"
            >
              <Icon name="bx-trash" />
            </button>
          </div>
        </div>

        <AudienceSelector
          :audiences="PUSH_AUDIENCES"
          :audience="audience"
          :filter="filter"
          :error="err('targetFilter')"
          @audience-change="
            (a) => {
              audience = a
              filter = {}
            }
          "
          @filter-change="filter = $event"
        />

        <div class="d-flex flex-wrap gap-3 mb-3">
          <label class="form-check form-switch">
            <input v-model="respectQuietHours" type="checkbox" class="form-check-input" />
            <span class="form-check-label fs-13">Respeitar horas de silêncio</span>
          </label>
          <label class="form-check form-switch">
            <input v-model="respectMarketingCap" type="checkbox" class="form-check-input" />
            <span class="form-check-label fs-13">Respeitar limite diário de marketing</span>
          </label>
          <label class="form-check form-switch">
            <input v-model="saveToInbox" type="checkbox" class="form-check-input" />
            <span class="form-check-label fs-13">Guardar na caixa de entrada</span>
          </label>
        </div>

        <div class="border rounded p-3 mb-3 bg-light-subtle">
          <label class="form-label fs-13 fw-semibold">Modo de entrega</label>
          <div class="d-flex flex-wrap gap-3 mb-2">
            <label v-for="[m, label] in SEND_MODES" :key="m" class="form-check cursor-pointer">
              <input
                type="radio"
                name="push-send-mode"
                class="form-check-input"
                :checked="sendMode === m"
                @change="sendMode = m"
              />
              <span class="form-check-label">{{ label }}</span>
            </label>
          </div>
          <Field
            v-if="sendMode === 'schedule'"
            label="Data e hora de envio (hora de Luanda)"
            required
            :error="err('scheduledAt')"
            class-name="mb-0"
          >
            <input v-model="scheduledAt" type="datetime-local" :class="inputCls(err('scheduledAt'))" />
          </Field>
        </div>

        <button
          type="button"
          class="btn btn-primary"
          :disabled="createMutation.isPending.value"
          @click="handleSubmit"
        >
          <span v-if="createMutation.isPending.value" class="spinner-border spinner-border-sm me-1" />
          {{ sendMode === 'now' ? 'Criar e enviar agora' : sendMode === 'schedule' ? 'Criar e agendar' : 'Guardar rascunho' }}
        </button>
      </div>

      <div class="col-xl-5">
        <div class="border rounded p-3 mb-3 bg-light-subtle">
          <div class="d-flex align-items-center justify-content-between mb-2">
            <strong class="fs-13 text-uppercase text-muted">Estimativa de audiência</strong>
            <button
              type="button"
              class="btn btn-xs btn-soft-primary"
              :disabled="estimateFetching"
              @click="refetchEstimate()"
            >
              <Spinner v-if="estimateFetching" small />
              <Icon v-else name="bx-refresh" />
              Estimar audiência
            </button>
          </div>
          <div v-if="estimateError" class="text-danger fs-13">
            Não foi possível estimar a audiência para este filtro.
          </div>
          <div v-else-if="estimate" class="fs-15 fw-semibold text-dark">
            {{ estimate.eligible }} utilizadores elegíveis ({{ estimate.active }} com dispositivos activos)
          </div>
          <div v-else class="text-muted fs-13">A calcular…</div>
        </div>

        <div class="border rounded p-3">
          <div class="text-uppercase text-muted fs-12 fw-semibold mb-2">Pré-visualização móvel</div>
          <div class="push-preview-card">
            <div class="d-flex align-items-center justify-content-between mb-1">
              <div class="d-flex align-items-center gap-2">
                <span class="push-app-badge">LdC</span>
                <span class="fs-12 fw-semibold">Loja das Coisas</span>
              </div>
              <span class="fs-11 text-muted">agora</span>
            </div>
            <div class="d-flex gap-2 align-items-start">
              <div class="flex-grow-1 min-w-0">
                <div class="fw-semibold fs-14 text-dark text-break">{{ title.trim() || 'Título da notificação' }}</div>
                <div class="fs-13 text-muted text-break">
                  {{ body.trim() || 'O texto da notificação push aparece aqui tal como no telemóvel.' }}
                </div>
              </div>
              <img
                v-if="imageUrl.trim()"
                :src="imageUrl.trim()"
                alt=""
                class="rounded object-fit-cover flex-shrink-0"
                width="48"
                height="48"
              />
            </div>
            <div v-if="deepLink.trim() || fiamTriggerEvent.trim()" class="d-flex flex-wrap gap-1 mt-2 pt-2 border-top">
              <code v-if="deepLink.trim()" class="fs-11">{{ deepLink.trim() }}</code>
              <Badge v-if="fiamTriggerEvent.trim()" tone="info">FIAM: {{ fiamTriggerEvent.trim() }}</Badge>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Card>

  <div class="card">
    <div class="card-header pb-0 border-bottom-0">
      <Tabs
        :value="status"
        :options="[
          { value: '', label: 'Todas' },
          { value: 'DRAFT', label: 'Rascunhos' },
          { value: 'SCHEDULED', label: 'Agendadas' },
          { value: 'SENDING', label: 'A enviar' },
          { value: 'SENT', label: 'Enviadas' },
          { value: 'PARTIALLY_FAILED', label: 'Parciais' },
          { value: 'CANCELLED', label: 'Canceladas' },
        ]"
        @change="(v) => set({ status: v })"
      />
    </div>
    <Loading v-if="historyLoading" />
    <div v-else-if="historyError" class="p-3">
      <ErrorAlert :error="historyError" :on-retry="() => refetchHistory()" />
    </div>
    <Empty v-else-if="history?.items.length === 0" icon="bx-bell" title="Sem campanhas push" />
    <div v-else class="table-responsive">
      <table class="table align-middle mb-0 table-centered">
        <thead class="bg-light-subtle">
          <tr>
            <th>Campanha</th>
            <th>Audiência</th>
            <th>Estado</th>
            <th>Resultados</th>
            <th>Agendada / Enviada</th>
            <th class="text-end">Acções</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in history?.items" :key="c.id">
            <td>
              <div class="fw-medium text-dark">{{ c.title }}</div>
              <div class="text-muted fs-12 text-truncate-cell">{{ c.body }}</div>
              <Badge v-if="c.fiamTriggerEvent" tone="info" class-name="mt-1">FIAM: {{ c.fiamTriggerEvent }}</Badge>
            </td>
            <td>
              <div>{{ audienceLabel(c.targetAudience) }}</div>
              <div class="text-muted fs-12">{{ notificationCategoryLabel(c.category) }}</div>
            </td>
            <td>
              <StatusBadge kind="pushCampaign" :value="c.status" />
            </td>
            <td class="fs-12 text-nowrap">
              <div>Alvo: {{ c.targetedCount ?? '—' }} · Enviadas: {{ c.sentCount ?? '—' }}</div>
              <div class="text-muted">Adiadas: {{ c.deferredCount ?? 0 }} · Falhadas: {{ c.failedCount ?? 0 }}</div>
            </td>
            <td class="fs-13 text-nowrap">
              {{ c.sentAt ? formatDateTime(c.sentAt) : c.scheduledAt ? formatDateTime(c.scheduledAt) : formatDateTime(c.createdAt) }}
            </td>
            <td class="text-end text-nowrap">
              <div class="d-inline-flex gap-1">
                <button type="button" class="btn btn-sm btn-light" @click="detailCampaign = c">Detalhe</button>
                <template v-if="c.status === 'DRAFT' || c.status === 'SCHEDULED'">
                  <button
                    type="button"
                    class="btn btn-sm btn-soft-success"
                    @click="
                      () => {
                        sendMutation.reset()
                        confirmAction = { type: 'send', campaign: c }
                      }
                    "
                  >
                    Enviar
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm btn-soft-danger"
                    @click="
                      () => {
                        cancelMutation.reset()
                        confirmAction = { type: 'cancel', campaign: c }
                      }
                    "
                  >
                    Cancelar
                  </button>
                </template>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <Pagination
      v-if="history"
      :page="history.page"
      :total-pages="history.totalPages"
      :total-items="history.totalItems"
      @change="(p) => set({ page: String(p) })"
    />
  </div>

  <ConfirmModal
    :open="!!confirmAction"
    :title="confirmAction?.type === 'send' ? 'Enviar campanha push' : 'Cancelar campanha push'"
    :tone="confirmAction?.type === 'send' ? 'success' : 'danger'"
    :confirm-label="confirmAction?.type === 'send' ? 'Enviar agora' : 'Cancelar campanha'"
    :message="
      confirmAction?.type === 'send'
        ? `Enviar imediatamente a campanha “${confirmAction.campaign.title}” para a audiência seleccionada?`
        : `Cancelar a campanha “${confirmAction?.campaign.title}”?`
    "
    :pending="confirmAction?.type === 'send' ? sendMutation.isPending.value : cancelMutation.isPending.value"
    :error="confirmAction?.type === 'send' ? sendMutation.error.value : cancelMutation.error.value"
    @close="confirmAction = null"
    @confirm="
      () => {
        if (!confirmAction) return
        if (confirmAction.type === 'send') sendMutation.mutate(confirmAction.campaign.id)
        else cancelMutation.mutate(confirmAction.campaign.id)
      }
    "
  />

  <Modal v-if="detailCampaign" open size="lg" :title="detailCampaign.title" @close="detailCampaign = null">
    <p class="mb-3">{{ detailCampaign.body }}</p>
    <KeyValue>
      <KeyValueRow label="Estado">
        <StatusBadge kind="pushCampaign" :value="detailCampaign.status" />
      </KeyValueRow>
      <KeyValueRow label="Categoria" :value="notificationCategoryLabel(detailCampaign.category)" />
      <KeyValueRow label="Audiência" :value="audienceLabel(detailCampaign.targetAudience)" />
      <KeyValueRow label="Deep link">
        <code v-if="detailCampaign.deepLink">{{ detailCampaign.deepLink }}</code>
        <template v-else>—</template>
      </KeyValueRow>
      <KeyValueRow label="Evento FIAM" :value="detailCampaign.fiamTriggerEvent" />
      <KeyValueRow
        label="Horas de silêncio / Cap / Inbox"
        :value="`${detailCampaign.respectQuietHours ? 'Sim' : 'Não'} / ${detailCampaign.respectMarketingCap ? 'Sim' : 'Não'} / ${detailCampaign.saveToInbox ? 'Sim' : 'Não'}`"
      />
      <KeyValueRow
        label="Alvo / Enviadas / Adiadas / Falhadas"
        :value="`${detailCampaign.targetedCount ?? '—'} / ${detailCampaign.sentCount ?? '—'} / ${detailCampaign.deferredCount ?? 0} / ${detailCampaign.failedCount ?? 0}`"
      />
      <KeyValueRow label="Agendada para" :value="formatDateTime(detailCampaign.scheduledAt)" />
      <KeyValueRow label="Enviada em" :value="formatDateTime(detailCampaign.sentAt)" />
      <KeyValueRow label="Criada em" :value="formatDateTime(detailCampaign.createdAt)" />
    </KeyValue>
    <template #footer>
      <button type="button" class="btn btn-light" @click="detailCampaign = null">Fechar</button>
    </template>
  </Modal>
</template>
