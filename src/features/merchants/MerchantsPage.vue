<script setup>
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { merchantsApi } from '../../api/endpoints'
import { Empty, ErrorAlert, Loading, PageTitle, Pagination, SearchInput, StatusBadge, Tabs } from '../../components/ui'
import { formatDateTime, formatPercent } from '../../lib/format'
import { useDebounced, useUrlFilters } from '../../lib/hooks'
import { personTypeLabel } from '../../lib/labels'

const TABS = [
  { value: '', label: 'Todas' },
  { value: 'PENDING', label: 'Por aprovar' },
  { value: 'APPROVED', label: 'Aprovadas' },
  { value: 'SUSPENDED', label: 'Suspensas' },
  { value: 'REJECTED', label: 'Rejeitadas' },
]

const FILTER_KEYS = ['status', 'q']

const router = useRouter()
const { values, set, page } = useUrlFilters(FILTER_KEYS)
const status = computed(() => values.value.status || '')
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

const { data, isLoading, error, refetch } = useQuery({
  queryKey: computed(() => ['merchants', 'list', { status: status.value, q: q.value, page: page.value }]),
  queryFn: () =>
    merchantsApi.list({ status: status.value || undefined, q: q.value || undefined, page: page.value, size: 20 }),
  placeholderData: keepPreviousData,
})
</script>

<template>
  <PageTitle
    title="Lojas"
    subtitle="Fila de aprovação, estado e comissão dos comerciantes."
    :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Lojas' }]"
  />
  <div class="card">
    <div class="card-header d-flex flex-wrap align-items-end justify-content-between gap-2 pb-0 border-bottom-0">
      <Tabs :value="status" :options="TABS" @change="(v) => set({ status: v })" />
      <div class="mb-2">
        <SearchInput v-model="search" placeholder="Nome, NIF, telefone…" />
      </div>
    </div>
    <Loading v-if="isLoading" />
    <div v-else-if="error" class="p-3">
      <ErrorAlert :error="error" :on-retry="() => refetch()" />
    </div>
    <Empty v-else-if="data && data.items.length === 0" icon="bx-store" title="Nenhuma loja encontrada" />
    <div v-else class="table-responsive">
      <table class="table align-middle mb-0 table-hover table-centered table-clickable">
        <thead class="bg-light-subtle">
          <tr>
            <th>Loja</th>
            <th>Tipo / NIF</th>
            <th>Contacto</th>
            <th>Estado</th>
            <th>Encomendas</th>
            <th class="text-end">Comissão</th>
            <th>Submetida</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="m in data?.items" :key="m.id" @click="router.push(`/merchants/${m.id}`)">
            <td>
              <div class="fw-medium text-dark">{{ m.storeName }}</div>
              <div v-if="m.slug" class="text-muted fs-12">{{ m.slug }}</div>
            </td>
            <td>
              <div>{{ personTypeLabel(m.personType) }}</div>
              <div class="text-muted fs-12">{{ m.nif ?? '—' }}</div>
            </td>
            <td>
              <div>{{ m.phoneNumber ?? '—' }}</div>
              <div class="text-muted fs-12">{{ m.email ?? '' }}</div>
            </td>
            <td>
              <StatusBadge kind="merchant" :value="m.status" />
            </td>
            <td>
              <template v-if="m.status === 'APPROVED'">
                <span v-if="m.isAcceptingOrders" class="text-success">A aceitar</span>
                <span v-else class="text-muted">Pausadas</span>
              </template>
              <template v-else>—</template>
            </td>
            <td class="text-end">{{ formatPercent(m.commissionRate, 2) }}</td>
            <td class="text-nowrap">{{ formatDateTime(m.submittedAt ?? m.createdAt) }}</td>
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
