<script setup>
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { inAppMessagesApi } from '../../api/endpoints'
import {
  Badge,
  ConfirmModal,
  Empty,
  ErrorAlert,
  Icon,
  Loading,
  PageTitle,
  Pagination,
  StatusBadge,
  Tabs,
} from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime } from '../../lib/format'
import { useUrlFilters } from '../../lib/hooks'
import { appLabel, audienceLabel, inAppLayoutLabel } from '../../lib/labels'
import InAppMessageBuilderModal from './InAppMessageBuilderModal.vue'
import InAppMetricsModal from './InAppMetricsModal.vue'

const FILTER_KEYS = ['status', 'targetApp']

const { values, set, page } = useUrlFilters(FILTER_KEYS)
const status = computed(() => values.value.status || '')
const targetApp = computed(() => values.value.targetApp || '')

const editing = ref(null)
const metricsTarget = ref(null)
const archiveTarget = ref(null)

const filters = computed(() => ({
  status: status.value || undefined,
  targetApp: targetApp.value || undefined,
  page: page.value,
  size: 20,
}))

const { data, isLoading, error, refetch } = useQuery({
  queryKey: computed(() => ['in-app-messages', 'list', filters.value]),
  queryFn: () => inAppMessagesApi.list(filters.value),
  placeholderData: keepPreviousData,
})

const activate = useApiMutation((id) => inAppMessagesApi.activate(id), {
  invalidate: [['in-app-messages']],
  success: 'Mensagem activada.',
  toastErrors: true,
})

const pause = useApiMutation((id) => inAppMessagesApi.pause(id), {
  invalidate: [['in-app-messages']],
  success: 'Mensagem colocada em pausa.',
  toastErrors: true,
})

const archive = useApiMutation((id) => inAppMessagesApi.archive(id), {
  invalidate: [['in-app-messages']],
  success: 'Mensagem arquivada.',
  onSuccess: () => {
    archiveTarget.value = null
  },
})

async function onReload(id) {
  const latest = await inAppMessagesApi.get(id)
  editing.value = latest
}
</script>

<template>
  <PageTitle
    title="Mensagens In-App"
    subtitle="Modais, banners, cartões e ecrãs de comunicação apresentados dentro das apps móveis."
    :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Comunicação' }, { label: 'Mensagens In-App' }]"
  >
    <template #actions>
      <button type="button" class="btn btn-primary" @click="editing = 'new'">
        <Icon name="bx-plus" class="me-1" /> Nova mensagem In-App
      </button>
    </template>
  </PageTitle>

  <div class="card">
    <div class="card-header d-flex flex-wrap align-items-end justify-content-between gap-2 pb-0 border-bottom-0">
      <Tabs
        :value="status"
        :options="[
          { value: '', label: 'Todas' },
          { value: 'DRAFT', label: 'Rascunhos' },
          { value: 'ACTIVE', label: 'Activas' },
          { value: 'PAUSED', label: 'Pausadas' },
          { value: 'ARCHIVED', label: 'Arquivadas' },
        ]"
        @change="(v) => set({ status: v })"
      />
      <div class="mb-2">
        <select
          class="form-select form-select-sm w-auto"
          :value="targetApp"
          @change="set({ targetApp: $event.target.value })"
        >
          <option value="">Todas as apps</option>
          <option value="STORE_APP">Store App</option>
          <option value="DELIVERY_APP">Delivery App</option>
        </select>
      </div>
    </div>

    <Loading v-if="isLoading" />
    <div v-else-if="error" class="p-3">
      <ErrorAlert :error="error" :on-retry="() => refetch()" />
    </div>
    <Empty v-else-if="data?.items.length === 0" icon="bx-message-square-detail" title="Sem mensagens In-App" />
    <div v-else class="table-responsive">
      <table class="table align-middle mb-0 table-centered">
        <thead class="bg-light-subtle">
          <tr>
            <th>Mensagem</th>
            <th>Layout / App</th>
            <th>Gatilho</th>
            <th>Audiência</th>
            <th>Janela</th>
            <th>Estado</th>
            <th class="text-end">Acções</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="m in data?.items" :key="m.id">
            <td>
              <div class="fw-medium text-dark">{{ m.title }}</div>
              <div class="text-muted fs-12 text-truncate-cell">{{ m.body }}</div>
            </td>
            <td>
              <div>{{ inAppLayoutLabel(m.layoutType) }}</div>
              <div class="text-muted fs-12">{{ appLabel(m.targetApp) }} · Prio {{ m.priority }}</div>
            </td>
            <td>
              <code class="fs-12">{{ m.triggerEvent }}</code>
              <div v-if="m.fiamTriggerEvent">
                <Badge tone="info" class-name="mt-1">FIAM: {{ m.fiamTriggerEvent }}</Badge>
              </div>
            </td>
            <td class="fs-13">{{ audienceLabel(m.targetAudience) }}</td>
            <td class="fs-12 text-nowrap">
              <div>{{ m.startsAt ? formatDateTime(m.startsAt) : 'Imediata' }}</div>
              <div class="text-muted">{{ m.endsAt ? `até ${formatDateTime(m.endsAt)}` : 'Sem fim' }}</div>
            </td>
            <td>
              <StatusBadge kind="inAppMessage" :value="m.status" />
            </td>
            <td class="text-end text-nowrap">
              <div class="d-inline-flex gap-1">
                <button type="button" class="btn btn-sm btn-light" @click="metricsTarget = m">Métricas</button>
                <button
                  v-if="m.status !== 'ARCHIVED'"
                  type="button"
                  class="btn btn-sm btn-soft-primary"
                  @click="editing = m"
                >
                  Editar
                </button>
                <button
                  v-if="m.status === 'DRAFT' || m.status === 'PAUSED'"
                  type="button"
                  class="btn btn-sm btn-soft-success"
                  :disabled="activate.isPending.value"
                  @click="activate.mutate(m.id)"
                >
                  Activar
                </button>
                <button
                  v-if="m.status === 'ACTIVE'"
                  type="button"
                  class="btn btn-sm btn-soft-warning"
                  :disabled="pause.isPending.value"
                  @click="pause.mutate(m.id)"
                >
                  Pausar
                </button>
                <button
                  v-if="m.status !== 'ARCHIVED'"
                  type="button"
                  class="btn btn-sm btn-soft-danger"
                  @click="
                    () => {
                      archive.reset()
                      archiveTarget = m
                    }
                  "
                >
                  Arquivar
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <Pagination
      v-if="data"
      :page="data.page"
      :total-pages="data.totalPages"
      :total-items="data.totalItems"
      @change="(p) => set({ page: String(p) })"
    />
  </div>

  <InAppMessageBuilderModal
    v-if="editing"
    :key="editing === 'new' ? 'new' : `${editing.id}:${editing.version}`"
    :initial="editing === 'new' ? null : editing"
    @close="editing = null"
    @reload="onReload"
  />

  <InAppMetricsModal v-if="metricsTarget" :message="metricsTarget" @close="metricsTarget = null" />

  <ConfirmModal
    :open="!!archiveTarget"
    title="Arquivar mensagem In-App"
    tone="dark"
    confirm-label="Arquivar"
    :message="`A mensagem “${archiveTarget?.title}” deixará de ser apresentada e não poderá ser editada.`"
    :pending="archive.isPending.value"
    :error="archive.error.value"
    @close="archiveTarget = null"
    @confirm="() => archiveTarget && archive.mutate(archiveTarget.id)"
  />
</template>
