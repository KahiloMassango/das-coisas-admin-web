<script setup>
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { refundsApi } from '../../api/endpoints'
import { ConfirmModal, Empty, ErrorAlert, Icon, Loading, PageTitle, Pagination, StatusBadge, Tabs } from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, formatMoney } from '../../lib/format'
import { useUrlFilters } from '../../lib/hooks'
import { refundReasonLabel } from '../../lib/labels'

const TABS = [
  { value: 'MANUAL_REQUIRED', label: 'Acção manual' },
  { value: 'FAILED', label: 'Falhados' },
  { value: 'PENDING', label: 'Pendentes' },
  { value: 'SUCCEEDED', label: 'Concluídos' },
  { value: 'MANUAL_COMPLETED', label: 'Concluídos manualmente' },
  { value: 'ALL', label: 'Todos' },
]

const FILTER_KEYS = ['status']

const route = useRoute()
const highlightId = computed(() => (route.params.id ? String(route.params.id) : undefined))
const { values, set, page } = useUrlFilters(FILTER_KEYS)
// Deep links from alerts (/refunds/{id}) open the full list so the refund is visible whatever its status.
const status = computed(() => values.value.status || (highlightId.value ? 'ALL' : 'MANUAL_REQUIRED'))
const manual = ref(null)
const retry = ref(null)

const { data: manualRequiredData } = useQuery({
  queryKey: ['refunds', 'list', { status: 'MANUAL_REQUIRED', size: 1 }],
  queryFn: () => refundsApi.list({ status: 'MANUAL_REQUIRED', size: 1 }),
})

const { data: failedData } = useQuery({
  queryKey: ['refunds', 'list', { status: 'FAILED', size: 1 }],
  queryFn: () => refundsApi.list({ status: 'FAILED', size: 1 }),
})

const filters = computed(() => ({
  status: status.value === 'ALL' ? undefined : status.value,
  page: page.value,
  size: 20,
}))

const { data, isLoading, error, refetch } = useQuery({
  queryKey: computed(() => ['refunds', 'list', filters.value]),
  queryFn: () => refundsApi.list(filters.value),
  placeholderData: keepPreviousData,
})

const manualMutation = useApiMutation(({ id, ref: manualRef }) => refundsApi.manualComplete(id, manualRef), {
  invalidate: [['refunds'], ['orders']],
  success: 'Reembolso marcado como concluído manualmente.',
  onSuccess: () => {
    manual.value = null
  },
})

const retryMutation = useApiMutation((id) => refundsApi.retry(id), {
  invalidate: [['refunds'], ['orders']],
  success: 'Reembolso colocado novamente em processamento.',
  onSuccess: () => {
    retry.value = null
  },
})

const highlighted = computed(() =>
  highlightId.value ? data.value?.items.find((r) => r.id === highlightId.value) : undefined,
)

const tabOptions = computed(() =>
  TABS.map((t) => ({
    ...t,
    count:
      t.value === 'MANUAL_REQUIRED'
        ? manualRequiredData.value?.totalItems
        : t.value === 'FAILED'
          ? failedData.value?.totalItems
          : undefined,
  })),
)
</script>

<template>
  <PageTitle
    title="Reembolsos"
    subtitle="Reembolsos que exigem acção manual (gateway sem suporte) ou que falharam após 5 tentativas."
    :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Reembolsos' }]"
  />
  <div class="alert alert-light border fs-13">
    <Icon name="bx-info-circle" class="me-1" />
    Os pagamentos de cada encomenda estão no detalhe da encomenda. O backend ainda não expõe uma listagem global de
    pagamentos (<code>GET /admin/payments</code>).
  </div>
  <div v-if="highlightId && !isLoading && !highlighted" class="alert alert-warning fs-13">
    O reembolso indicado não está nesta página da listagem.
  </div>
  <div class="card">
    <div class="card-header pb-0 border-bottom-0">
      <Tabs :value="status" :options="tabOptions" @change="(v) => set({ status: v })" />
    </div>
    <Loading v-if="isLoading" />
    <div v-else-if="error" class="p-3">
      <ErrorAlert :error="error" :on-retry="() => refetch()" />
    </div>
    <Empty v-else-if="data?.items.length === 0" icon="bx-undo" title="Sem reembolsos nesta situação" />
    <div v-else class="table-responsive">
      <table class="table align-middle mb-0 table-centered">
        <thead class="bg-light-subtle">
          <tr>
            <th>Encomenda</th>
            <th>Motivo</th>
            <th class="text-end">Valor</th>
            <th>Estado</th>
            <th>Tentativas</th>
            <th>Referência / erro</th>
            <th>Criado</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in data?.items" :key="r.id" :class="r.id === highlightId ? 'table-warning' : undefined">
            <td>
              <RouterLink :to="`/orders/${r.orderId}`" class="fw-medium">{{ r.orderNumber }}</RouterLink>
              <div class="text-muted fs-12">{{ r.subOrderNumber ?? 'Encomenda inteira' }}</div>
            </td>
            <td>{{ refundReasonLabel(r.reason) }}</td>
            <td class="text-end text-nowrap fw-medium">{{ formatMoney(r.amount) }}</td>
            <td>
              <StatusBadge kind="refund" :value="r.status" />
            </td>
            <td class="fs-13">
              {{ r.attempts }}
              <div v-if="r.nextAttemptAt && r.status === 'PENDING'" class="text-muted fs-12">
                Próxima: {{ formatDateTime(r.nextAttemptAt) }}
              </div>
            </td>
            <td class="fs-13">
              <div v-if="r.manualReference">Manual: {{ r.manualReference }}</div>
              <div v-if="r.providerRefundId" class="text-muted">{{ r.providerRefundId }}</div>
              <div v-if="r.failureMessage" class="text-danger">{{ r.failureMessage }}</div>
              <template v-if="!r.manualReference && !r.providerRefundId && !r.failureMessage">—</template>
            </td>
            <td class="text-nowrap fs-13">{{ formatDateTime(r.createdAt) }}</td>
            <td class="text-end text-nowrap">
              <button
                v-if="r.status === 'MANUAL_REQUIRED'"
                type="button"
                class="btn btn-sm btn-primary"
                @click="
                  () => {
                    manualMutation.reset()
                    manual = r
                  }
                "
              >
                <Icon name="bx-check" /> Concluir manualmente
              </button>
              <button
                v-if="r.status === 'FAILED'"
                type="button"
                class="btn btn-sm btn-soft-primary"
                @click="
                  () => {
                    retryMutation.reset()
                    retry = r
                  }
                "
              >
                <Icon name="bx-refresh" /> Tentar novamente
              </button>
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

  <ConfirmModal
    :open="!!manual"
    title="Concluir reembolso manualmente"
    text-label="Referência da operação"
    text-required
    :text-max-length="100"
    confirm-label="Marcar como concluído"
    :pending="manualMutation.isPending.value"
    :error="manualMutation.error.value"
    @close="manual = null"
    @confirm="(refVal) => manual && manualMutation.mutate({ id: manual.id, ref: refVal })"
  >
    <template v-if="manual" #message>
      Confirme que devolveu <strong>{{ formatMoney(manual.amount) }}</strong> ao cliente da encomenda
      <strong>{{ manual.orderNumber }}</strong> por outro meio (ex.: transferência) e indique a referência da operação.
    </template>
  </ConfirmModal>
  <ConfirmModal
    :open="!!retry"
    title="Tentar reembolso novamente"
    confirm-label="Tentar novamente"
    :pending="retryMutation.isPending.value"
    :error="retryMutation.error.value"
    @close="retry = null"
    @confirm="() => retry && retryMutation.mutate(retry.id)"
  >
    <template v-if="retry" #message>
      O reembolso de {{ formatMoney(retry.amount) }} volta à fila de processamento automático.
    </template>
  </ConfirmModal>
</template>
