<script setup>
import { useInfiniteQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { deliveriesApi } from '../../api/endpoints'
import { Empty, ErrorAlert, Icon, LoadMore, Loading, PageTitle, Tabs } from '../../components/ui'
import { useUrlFilters } from '../../lib/hooks'
import { useDeliveryCounters } from './counters'
import DeliveryTable from './DeliveryTable.vue'

const REFRESH_MS = 15_000 // spec 18.2: live table refreshed every 15 s

const VIEWS = {
  attention: { label: 'Disponíveis', filter: { status: 'AVAILABLE' } },
  unclaimed: { label: 'Sem estafeta > 15 min', filter: { unclaimedOnly: true } },
  failed: { label: 'Falhadas', filter: { failedOnly: true } },
  locked: { label: 'Código bloqueado', filter: { codeLocked: true } },
  ASSIGNED: { label: 'Atribuídas', filter: { status: 'ASSIGNED' } },
  PICKED_UP: { label: 'Em curso', filter: { status: 'PICKED_UP' } },
  PENDING: { label: 'Em preparação', filter: { status: 'PENDING' } },
  DELIVERED: { label: 'Entregues', filter: { status: 'DELIVERED' } },
  CANCELLED: { label: 'Canceladas', filter: { status: 'CANCELLED' } },
  AVAILABLE: { label: 'Disponíveis', filter: { status: 'AVAILABLE' } },
  FAILED: { label: 'Falhadas', filter: { status: 'FAILED' } },
  all: { label: 'Todas', filter: {} },
}

const TAB_ORDER = [
  'attention',
  'unclaimed',
  'failed',
  'locked',
  'ASSIGNED',
  'PICKED_UP',
  'PENDING',
  'DELIVERED',
  'CANCELLED',
  'all',
]

const FILTER_KEYS = ['view']

const { values, set } = useUrlFilters(FILTER_KEYS)
const view = computed(() => (values.value.view in VIEWS ? values.value.view : 'attention'))
const live = ref(true)
const interval = computed(() => (live.value ? REFRESH_MS : false))
const { unclaimed, failed, codeLocked, available } = useDeliveryCounters(interval)

const filter = computed(() => VIEWS[view.value].filter)

const {
  data,
  isLoading,
  isFetching,
  isFetchingNextPage,
  hasNextPage,
  error,
  dataUpdatedAt,
  refetch,
  fetchNextPage,
} = useInfiniteQuery({
  queryKey: computed(() => ['deliveries', 'list', filter.value]),
  queryFn: ({ pageParam }) => deliveriesApi.list({ ...filter.value, cursor: pageParam, limit: 30 }),
  initialPageParam: undefined,
  getNextPageParam: (last) => last.nextCursor ?? undefined,
  refetchInterval: () => interval.value,
})

const items = computed(() => data.value?.pages.flatMap((p) => p.items) ?? [])

const tabOptions = computed(() =>
  TAB_ORDER.map((v) => ({
    value: v,
    label: VIEWS[v].label,
    count:
      v === 'attention'
        ? available.value
        : v === 'unclaimed'
          ? unclaimed.value
          : v === 'failed'
            ? failed.value
            : v === 'locked'
              ? codeLocked.value
              : undefined,
  })),
)
</script>

<template>
  <PageTitle
    title="Operações de entrega"
    subtitle="Entregas por situação. Atribua estafetas, resolva falhas e desbloqueie códigos."
    :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Entregas' }]"
  >
    <template #actions>
      <div class="d-flex align-items-center gap-2">
        <span class="text-muted fs-13">
          {{ dataUpdatedAt ? `Actualizado às ${new Date(dataUpdatedAt).toLocaleTimeString('pt-AO')}` : '' }}
        </span>
        <button
          type="button"
          :class="`btn btn-sm ${live ? 'btn-soft-success' : 'btn-soft-secondary'}`"
          title="Actualização automática a cada 15 s"
          @click="live = !live"
        >
          <Icon :name="live ? 'bx-pause-circle' : 'bx-play-circle'" class="me-1" />
          {{ live ? 'Em directo' : 'Pausado' }}
        </button>
        <button type="button" class="btn btn-sm btn-light" :disabled="isFetching" @click="refetch()">
          <Icon name="bx-refresh" :class="isFetching ? 'bx-spin' : ''" />
        </button>
      </div>
    </template>
  </PageTitle>
  <div class="card">
    <div class="card-header pb-0 border-bottom-0">
      <Tabs :value="view" :options="tabOptions" @change="(v) => set({ view: v === 'attention' ? null : v })" />
    </div>
    <Loading v-if="isLoading" />
    <div v-else-if="error" class="p-3">
      <ErrorAlert :error="error" :on-retry="() => refetch()" />
    </div>
    <Empty v-else-if="items.length === 0" icon="bxs-truck" title="Nenhuma entrega nesta situação" />
    <DeliveryTable v-else :items="items" />
    <LoadMore :has-more="!!hasNextPage" :loading="isFetchingNextPage" @click="fetchNextPage()" />
  </div>
</template>
