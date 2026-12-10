<script setup>
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { couponsApi } from '../../api/endpoints'
import {
  Badge,
  Empty,
  ErrorAlert,
  Icon,
  Loading,
  PageTitle,
  Pagination,
  SearchInput,
  StatusBadge,
} from '../../components/ui'
import { formatDateTime, formatMoney, toNumber } from '../../lib/format'
import { useDebounced, useUrlFilters } from '../../lib/hooks'
import CouponFormModal from './CouponFormModal.vue'

const FILTER_KEYS = ['active', 'q']

function couponValue(c) {
  return c.type === 'PERCENTAGE' ? `${toNumber(c.value)} %` : formatMoney(c.value)
}

function windowState(c) {
  const now = Date.now()
  if (now < new Date(c.startsAt).getTime()) return ['Agendado', 'info']
  if (now >= new Date(c.endsAt).getTime()) return ['Expirado', 'dark']
  return ['Em vigor', 'success']
}

const { values, set, page } = useUrlFilters(FILTER_KEYS)
const search = ref(values.value.q)
const q = useDebounced(search)
const editing = ref(null)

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
  isActive: values.value.active === '' ? undefined : values.value.active === 'true',
  q: q.value || undefined,
  page: page.value,
  size: 20,
}))

const { data, isLoading, error, refetch } = useQuery({
  queryKey: computed(() => ['coupons', 'list', filters.value]),
  queryFn: () => couponsApi.list(filters.value),
  placeholderData: keepPreviousData,
})
</script>

<template>
  <PageTitle
    title="Cupões da plataforma"
    subtitle="Descontos financiados pela plataforma, válidos em todas as lojas."
    :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Cupões' }]"
  >
    <template #actions>
      <button type="button" class="btn btn-primary" @click="editing = 'new'">
        <Icon name="bx-plus" class="me-1" /> Novo cupão
      </button>
    </template>
  </PageTitle>
  <div class="card">
    <div class="card-header d-flex flex-wrap gap-2 align-items-center">
      <select class="form-select form-select-sm w-auto" :value="values.active" @change="set({ active: $event.target.value })">
        <option value="">Todos</option>
        <option value="true">Activos</option>
        <option value="false">Inactivos</option>
      </select>
      <div class="ms-auto">
        <SearchInput v-model="search" placeholder="Código…" />
      </div>
    </div>
    <Loading v-if="isLoading" />
    <div v-else-if="error" class="p-3">
      <ErrorAlert :error="error" :on-retry="() => refetch()" />
    </div>
    <Empty v-else-if="data?.items.length === 0" icon="bx-purchase-tag" title="Nenhum cupão" />
    <div v-else class="table-responsive">
      <table class="table align-middle mb-0 table-hover table-centered table-clickable">
        <thead class="bg-light-subtle">
          <tr>
            <th>Código</th>
            <th>Desconto</th>
            <th>Subtotal mínimo</th>
            <th>Validade</th>
            <th>Utilizações</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in data?.items" :key="c.id" @click="editing = c">
            <td>
              <code class="fs-14 fw-semibold">{{ c.code }}</code>
            </td>
            <td>
              <div class="fw-medium">{{ couponValue(c) }}</div>
              <div v-if="c.maxDiscount" class="text-muted fs-12">máx. {{ formatMoney(c.maxDiscount) }}</div>
            </td>
            <td>{{ c.minSubtotal ? formatMoney(c.minSubtotal) : '—' }}</td>
            <td class="fs-13 text-nowrap">
              <div>{{ formatDateTime(c.startsAt) }}</div>
              <div class="text-muted">até {{ formatDateTime(c.endsAt) }}</div>
            </td>
            <td>
              {{ c.usedCount }}{{ c.usageLimitTotal ? ` / ${c.usageLimitTotal}` : '' }}
              <div class="text-muted fs-12">{{ c.usageLimitPerUser }} por cliente</div>
            </td>
            <td>
              <div class="d-flex flex-wrap gap-1">
                <StatusBadge kind="active" :value="c.isActive" />
                <Badge v-if="c.isActive" :tone="windowState(c)[1]">{{ windowState(c)[0] }}</Badge>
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
  <CouponFormModal v-if="editing" :coupon="editing === 'new' ? null : editing" @close="editing = null" />
</template>
