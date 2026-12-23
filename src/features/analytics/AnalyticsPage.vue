<script setup>
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { analyticsApi } from '../../api/endpoints'
import { HBarList } from '../../components/charts'
import DateRangeFilter from '../../components/DateRangeFilter.vue'
import { Card, Empty, ErrorAlert, KeyValue, KeyValueRow, Loading, PageTitle, Tabs } from '../../components/ui'
import { rangeFromParams } from '../../lib/dateRange'
import { formatDuration, formatInt, formatMoney, formatPercent } from '../../lib/format'
import { useUrlFilters } from '../../lib/hooks'
import { failureReasonLabel, paymentMethodLabel, sectionLabel, variantLabel } from '../../lib/labels'
import DauChart from './DauChart.vue'
import FunnelChart from './FunnelChart.vue'

const FILTER_KEYS = ['from', 'to', 'variant']

const { values, set } = useUrlFilters(FILTER_KEYS)
const range = computed(() => rangeFromParams(values.value.from, values.value.to))
const variant = computed(() => values.value.variant || '')
const searchLimit = ref(20)
const sort = ref('impressions')

const {
  data: overview,
  isLoading: overviewLoading,
  isFetching: overviewFetching,
  error: overviewError,
  refetch: refetchOverview,
} = useQuery({
  queryKey: computed(() => ['analytics', 'overview', range.value]),
  queryFn: () => analyticsApi.overview(range.value.from, range.value.to),
  placeholderData: keepPreviousData,
})

const {
  data: sections,
  isLoading: sectionsLoading,
  isFetching: sectionsFetching,
  error: sectionsError,
} = useQuery({
  queryKey: computed(() => ['analytics', 'sections', range.value, variant.value]),
  queryFn: () => analyticsApi.sections(range.value.from, range.value.to, variant.value || undefined),
  placeholderData: keepPreviousData,
})

const {
  data: searches,
  isLoading: searchesLoading,
  error: searchesError,
  refetch: refetchSearches,
} = useQuery({
  queryKey: computed(() => ['analytics', 'searches', range.value, searchLimit.value]),
  queryFn: () => analyticsApi.searches(range.value.from, range.value.to, searchLimit.value),
  placeholderData: keepPreviousData,
})

const sortedSections = computed(() =>
  [...(sections.value ?? [])].sort((a, b) => Number(b[sort.value] ?? 0) - Number(a[sort.value] ?? 0)),
)

const failureBars = computed(() =>
  [...(overview.value?.delivery.failures ?? [])]
    .sort((a, b) => b.count - a.count)
    .map((f) => ({
      key: f.reason,
      label: failureReasonLabel(f.reason),
      value: f.count,
      display: `${f.count} · ${formatPercent(f.rate)}`,
    })),
)

const variantOptions = [
  { value: '', label: 'Todas as variantes' },
  { value: 'CONTROL', label: variantLabel('CONTROL') },
  { value: 'VARIANT_B', label: variantLabel('VARIANT_B') },
  { value: 'NONE', label: variantLabel('NONE') },
]

const SORT_COLS = [
  { key: 'impressions', label: 'Impressões' },
  { key: 'clicks', label: 'Cliques' },
  { key: 'ctr', label: 'CTR' },
  { key: 'addToCarts', label: 'Ao carrinho' },
]
</script>

<template>
  <PageTitle
    title="Análises"
    subtitle="Desempenho das secções da página inicial (com atribuição), funil, pesquisas e operação. Dias em hora de Luanda."
    :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Análises' }]"
  />
  <DateRangeFilter :model-value="range" @update:model-value="(r) => set({ from: r.from, to: r.to })" />

  <Card title="Desempenho das secções" no-body>
    <template #actions>
      <Tabs :value="variant" :options="variantOptions" @change="(v) => set({ variant: v })" />
    </template>
    <div :class="sectionsFetching && sections ? 'opacity-50' : undefined">
      <Loading v-if="sectionsLoading" />
      <div v-else-if="sectionsError" class="p-3">
        <ErrorAlert :error="sectionsError" />
      </div>
      <Empty v-else-if="(sections ?? []).length === 0" icon="bx-bar-chart-alt-2" title="Sem métricas de secções no período">
        As métricas diárias são calculadas às 02:00 (Luanda) para o dia anterior.
      </Empty>
      <div v-else class="table-responsive">
        <table class="table align-middle mb-0 table-sm">
          <thead class="bg-light-subtle">
            <tr>
              <th>Secção</th>
              <th>Variante</th>
              <th v-for="col in SORT_COLS" :key="col.key" class="text-end">
                <button
                  type="button"
                  :class="`btn btn-link btn-sm p-0 text-decoration-none ${sort === col.key ? 'fw-bold text-dark' : 'text-muted'}`"
                  @click="sort = col.key"
                >
                  {{ col.label }}{{ sort === col.key ? ' ↓' : '' }}
                </button>
              </th>
              <th class="text-end">Taxa carrinho</th>
              <th class="text-end">
                <button
                  type="button"
                  :class="`btn btn-link btn-sm p-0 text-decoration-none ${sort === 'orderedItems' ? 'fw-bold text-dark' : 'text-muted'}`"
                  @click="sort = 'orderedItems'"
                >
                  Artigos vendidos{{ sort === 'orderedItems' ? ' ↓' : '' }}
                </button>
              </th>
              <th class="text-end">
                <button
                  type="button"
                  :class="`btn btn-link btn-sm p-0 text-decoration-none ${sort === 'revenue' ? 'fw-bold text-dark' : 'text-muted'}`"
                  @click="sort = 'revenue'"
                >
                  Receita{{ sort === 'revenue' ? ' ↓' : '' }}
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in sortedSections" :key="`${r.sourceSection}-${r.variant}-${i}`">
              <td>
                <div class="fw-medium">{{ sectionLabel(r.sourceSection) }}</div>
                <code class="fs-11 text-muted">{{ r.sourceSection }}</code>
              </td>
              <td>{{ r.variant ? variantLabel(r.variant) : 'Todas' }}</td>
              <td class="text-end num">{{ formatInt(r.impressions) }}</td>
              <td class="text-end num">{{ formatInt(r.clicks) }}</td>
              <td class="text-end num">{{ formatPercent(r.ctr) }}</td>
              <td class="text-end num">{{ formatInt(r.addToCarts) }}</td>
              <td class="text-end num">{{ formatPercent(r.addToCartRate) }}</td>
              <td class="text-end num">{{ formatInt(r.orderedItems) }}</td>
              <td class="text-end num text-nowrap">{{ formatMoney(r.revenue) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </Card>

  <ErrorAlert v-if="overviewError" :error="overviewError" :on-retry="() => refetchOverview()" />
  <Loading v-if="!overview && overviewLoading" />
  <div v-if="overview" class="row g-3 mb-3">
    <div class="col-xl-6">
      <Card title="Funil de conversão (sessões)" class-name="h-100">
        <FunnelChart :funnel="overview.funnel" />
        <div class="text-muted fs-13 mt-3">
          Compra repetida: <strong>{{ formatPercent(overview.repeatPurchase.rate) }}</strong>
          ({{ formatInt(overview.repeatPurchase.repeatBuyers) }} de
          {{ formatInt(overview.repeatPurchase.buyers) }} compradores com 2+ encomendas pagas).
        </div>
      </Card>
    </div>
    <div class="col-xl-6">
      <Card title="Utilizadores activos por dia" class-name="h-100">
        <DauChart :overview="overview" :refetching="overviewFetching" />
      </Card>
    </div>
    <div class="col-md-6 col-xl-4">
      <Card title="Entregas" class-name="h-100">
        <KeyValue
          :items="[
            ['Disponível → atribuída', formatDuration(overview.delivery.medianAssignSeconds)],
            ['Atribuída → recolhida', formatDuration(overview.delivery.medianPickupSeconds)],
            ['Recolhida → entregue', formatDuration(overview.delivery.medianDeliverySeconds)],
            ['Recolhas', formatInt(overview.delivery.pickups)],
            ['Sem estafeta > 15 min', formatInt(overview.delivery.unclaimedCount)],
          ]"
        />
        <div class="text-muted fs-12 text-uppercase mt-3 mb-2">Taxa de falha por motivo</div>
        <HBarList :data="failureBars" />
      </Card>
    </div>
    <div class="col-md-6 col-xl-4">
      <Card title="Lojas" class-name="h-100">
        <KeyValue
          :items="[
            ['Confirmação (mediana)', formatDuration(overview.merchants.medianConfirmationSeconds)],
            ['A aguardar confirmação', formatInt(overview.merchants.awaitingConfirmation)],
            ['Taxa de rejeição', `${formatPercent(overview.merchants.rejectionRate)} (${formatInt(overview.merchants.rejected)})`],
            ['Taxa de expiração (timeout)', `${formatPercent(overview.merchants.timeoutRate)} (${formatInt(overview.merchants.timedOut)})`],
          ]"
        />
      </Card>
    </div>
    <div class="col-xl-4">
      <Card title="Expiração de pagamentos" class-name="h-100">
        <KeyValue>
          <KeyValueRow v-for="p in overview.paymentExpiry" :key="p.paymentMethod" :label="paymentMethodLabel(p.paymentMethod)">
            <span class="num">
              {{ formatPercent(p.rate) }}
              <span class="text-muted">({{ formatInt(p.expiredOrders) }} de {{ formatInt(p.createdOrders) }})</span>
            </span>
          </KeyValueRow>
        </KeyValue>
        <div class="text-muted fs-13 mt-3">
          Vendas no período: {{ formatMoney(overview.sales.gmv) }} em {{ formatInt(overview.sales.orders) }} encomendas · ticket médio {{ formatMoney(overview.sales.aov) }}.
        </div>
      </Card>
    </div>
  </div>

  <div class="row g-3">
    <div class="col-xl-7">
      <Card title="Pesquisas mais frequentes" no-body>
        <template #actions>
          <select
            class="form-select form-select-sm w-auto"
            :value="searchLimit"
            @change="searchLimit = Number($event.target.value)"
          >
            <option v-for="n in [10, 20, 50, 100]" :key="n" :value="n">Top {{ n }}</option>
          </select>
        </template>
        <Loading v-if="searchesLoading" />
        <div v-else-if="searchesError" class="p-3">
          <ErrorAlert :error="searchesError" :on-retry="() => refetchSearches()" />
        </div>
        <Empty v-else-if="(searches?.top ?? []).length === 0" icon="bx-search" title="Sem pesquisas no período" />
        <div v-else class="table-responsive">
          <table class="table table-sm align-middle mb-0">
            <thead class="bg-light-subtle">
              <tr>
                <th>Pesquisa</th>
                <th class="text-end">Pesquisas</th>
                <th class="text-end">Sem resultados</th>
                <th class="text-end">Cliques</th>
                <th class="text-end">CTR</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="q in searches?.top" :key="q.query">
                <td class="fw-medium">{{ q.query }}</td>
                <td class="text-end num">{{ formatInt(q.searchCount) }}</td>
                <td class="text-end num">{{ formatInt(q.zeroResultCount) }}</td>
                <td class="text-end num">{{ formatInt(q.clickCount) }}</td>
                <td class="text-end num">{{ formatPercent(q.ctr) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
    </div>
    <div class="col-xl-5">
      <Card title="Pesquisas sem resultados" no-body>
        <Loading v-if="searchesLoading" />
        <div v-else-if="searchesError" class="p-3 text-muted">Não foi possível carregar estes dados.</div>
        <Empty v-else-if="(searches?.zeroResult ?? []).length === 0" icon="bx-check-circle" title="Nenhuma pesquisa sem resultados" />
        <div v-else class="table-responsive">
          <table class="table table-sm align-middle mb-0">
            <thead class="bg-light-subtle">
              <tr>
                <th>Pesquisa</th>
                <th class="text-end">Sem resultados</th>
                <th class="text-end">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="q in searches?.zeroResult" :key="q.query">
                <td class="fw-medium">{{ q.query }}</td>
                <td class="text-end num">{{ formatInt(q.zeroResultCount) }}</td>
                <td class="text-end num">{{ formatInt(q.searchCount) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="card-body pt-2 text-muted fs-12">
          Oportunidades de catálogo: produtos ou sinónimos que os clientes procuram e não encontram.
        </div>
      </Card>
    </div>
  </div>
</template>
