<script setup>
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ordersApi } from '../../api/endpoints'
import { Empty, ErrorAlert, Loading, PageTitle, Pagination, SearchInput, StatusBadge } from '../../components/ui'
import { formatDateTime, formatMoney, toNumber } from '../../lib/format'
import { useDebounced, useUrlFilters } from '../../lib/hooks'
import { paymentMethodLabel, statusMaps } from '../../lib/labels'

const FILTER_KEYS = ['q', 'paymentStatus', 'fulfillmentStatus']

const router = useRouter()
const { values, set, page } = useUrlFilters(FILTER_KEYS)
const search = ref(values.value.q)
const q = useDebounced(search)

watch(q, (val) => {
  if (val !== values.value.q) set({ q: val })
})
watch(
  () => values.value.q,
  (val) => {
    if (val !== search.value) search.value = val
  },
)

const filters = computed(() => ({
  q: q.value.trim() || undefined,
  paymentStatus: values.value.paymentStatus || undefined,
  fulfillmentStatus: values.value.fulfillmentStatus || undefined,
  page: page.value,
  size: 20,
}))

const { data, isLoading, error, refetch } = useQuery({
  queryKey: computed(() => ['orders', 'list', filters.value]),
  queryFn: () => ordersApi.list(filters.value),
  placeholderData: keepPreviousData,
})
</script>

<template>
  <PageTitle
    title="Encomendas"
    subtitle="Pesquise por código da encomenda ou telefone do cliente."
    :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Encomendas' }]"
  />
  <div class="card">
    <div class="card-header d-flex flex-wrap gap-2 align-items-center">
      <SearchInput v-model="search" placeholder="Código ou telefone…" />
      <select
        class="form-select form-select-sm w-auto"
        :value="values.paymentStatus"
        @change="set({ paymentStatus: $event.target.value })"
      >
        <option value="">Pagamento: todos</option>
        <option v-for="[k, [label]] in Object.entries(statusMaps.orderPayment)" :key="k" :value="k">
          {{ label }}
        </option>
      </select>
      <select
        class="form-select form-select-sm w-auto"
        :value="values.fulfillmentStatus"
        @change="set({ fulfillmentStatus: $event.target.value })"
      >
        <option value="">Estado: todos</option>
        <option v-for="[k, [label]] in Object.entries(statusMaps.orderFulfillment)" :key="k" :value="k">
          {{ label }}
        </option>
      </select>
    </div>
    <Loading v-if="isLoading" />
    <div v-else-if="error" class="p-3">
      <ErrorAlert :error="error" :on-retry="() => refetch()" />
    </div>
    <Empty v-else-if="data?.items.length === 0" icon="bx-receipt" title="Nenhuma encomenda encontrada" />
    <div v-else class="table-responsive">
      <table class="table align-middle mb-0 table-hover table-centered table-clickable">
        <thead class="bg-light-subtle">
          <tr>
            <th>Encomenda</th>
            <th>Cliente</th>
            <th>Lojas</th>
            <th class="text-end">Total</th>
            <th>Pagamento</th>
            <th>Estado</th>
            <th>Criada</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="o in data?.items" :key="o.id" @click="router.push(`/orders/${o.id}`)">
            <td>
              <div class="fw-medium text-dark">{{ o.orderNumber }}</div>
              <div class="text-muted fs-12">{{ o.itemCount }} artigo(s) · {{ o.merchantOrderCount }} loja(s)</div>
            </td>
            <td>
              <div>{{ o.buyerName ?? o.recipientName ?? '—' }}</div>
              <div class="text-muted fs-12">{{ o.buyerPhone ?? o.recipientPhone ?? '' }}</div>
            </td>
            <td>
              <span class="text-truncate-cell" :title="o.storeNames.join(', ')">
                {{ o.storeNames.join(', ') || '—' }}
              </span>
            </td>
            <td class="text-end text-nowrap">
              <div class="fw-medium">{{ formatMoney(o.grandTotal) }}</div>
              <div v-if="(toNumber(o.refundedTotal) ?? 0) > 0" class="text-danger fs-12">
                −{{ formatMoney(o.refundedTotal) }} reemb.
              </div>
            </td>
            <td>
              <StatusBadge kind="orderPayment" :value="o.paymentStatus" />
              <div class="text-muted fs-12 mt-1">{{ paymentMethodLabel(o.paymentMethod) }}</div>
            </td>
            <td>
              <StatusBadge kind="orderFulfillment" :value="o.fulfillmentStatus" />
            </td>
            <td class="text-nowrap">{{ formatDateTime(o.createdAt) }}</td>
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
</template>
