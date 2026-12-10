<script setup>
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { analyticsApi, merchantsApi, notificationsApi, refundsApi } from '../../api/endpoints'
import { useAuth } from '../../auth/auth'
import { HBarList } from '../../components/charts'
import DateRangeFilter from '../../components/DateRangeFilter.vue'
import { Card, ErrorAlert, Icon, KeyValue, KeyValueRow, Loading, PageTitle, StatTile } from '../../components/ui'
import { rangeFromParams } from '../../lib/dateRange'
import { formatDate, formatDateTime, formatDuration, formatInt, formatMoney, formatPercent, toNumber } from '../../lib/format'
import { useUrlFilters } from '../../lib/hooks'
import { alertKindLabel, failureReasonLabel, paymentMethodLabel } from '../../lib/labels'
import DauChart from '../analytics/DauChart.vue'
import FunnelChart from '../analytics/FunnelChart.vue'
import { isNonZero, useDeliveryCounters } from '../deliveries/counters'

const FILTER_KEYS = ['from', 'to']

const { user } = useAuth()
const { values, set } = useUrlFilters(FILTER_KEYS)
const range = computed(() => rangeFromParams(values.value.from, values.value.to))
const { unclaimed, failed, codeLocked } = useDeliveryCounters()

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

const { data: pendingMerchants } = useQuery({
  queryKey: ['merchants', 'list', { status: 'PENDING', size: 1 }],
  queryFn: () => merchantsApi.list({ status: 'PENDING', size: 1 }),
})

const { data: manualRefunds } = useQuery({
  queryKey: ['refunds', 'list', { status: 'MANUAL_REQUIRED', size: 1 }],
  queryFn: () => refundsApi.list({ status: 'MANUAL_REQUIRED', size: 1 }),
})

const { data: failedRefunds } = useQuery({
  queryKey: ['refunds', 'list', { status: 'FAILED', size: 1 }],
  queryFn: () => refundsApi.list({ status: 'FAILED', size: 1 }),
})

const { data: alerts } = useQuery({
  queryKey: ['notifications'],
  queryFn: () => notificationsApi.list(undefined, 30),
  refetchInterval: 60_000,
})

const openAlerts = computed(() => (alerts.value?.items ?? []).filter((n) => !n.readAt).slice(0, 6))
const refundsManual = computed(() => manualRefunds.value?.totalItems ?? null)
const refundsFailed = computed(() => failedRefunds.value?.totalItems ?? null)
const merchantsPending = computed(() => pendingMerchants.value?.totalItems ?? null)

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
</script>

<template>
  <PageTitle
    :title="`Olá, ${user?.firstName ?? ''}`"
    subtitle="Monitorização da plataforma: o que precisa de intervenção agora e como o negócio está a correr."
  />

  <h5 class="text-muted text-uppercase fs-12 fw-semibold mb-2">Requer atenção agora</h5>
  <div class="row g-3 mb-4">
    <div class="col-sm-6 col-xl">
      <StatTile
        icon="bx-time"
        label="Sem estafeta > 15 min"
        :value="unclaimed ?? '…'"
        :tone="isNonZero(unclaimed) ? 'warning' : 'success'"
        to="/deliveries?view=unclaimed"
      />
    </div>
    <div class="col-sm-6 col-xl">
      <StatTile
        icon="bx-error"
        label="Entregas falhadas"
        :value="failed ?? '…'"
        :tone="isNonZero(failed) ? 'danger' : 'success'"
        to="/deliveries?view=failed"
      />
    </div>
    <div class="col-sm-6 col-xl">
      <StatTile
        icon="bx-lock"
        label="Códigos bloqueados"
        :value="codeLocked ?? '…'"
        :tone="isNonZero(codeLocked) ? 'danger' : 'success'"
        to="/deliveries?view=locked"
      />
    </div>
    <div class="col-sm-6 col-xl">
      <StatTile
        icon="bx-undo"
        label="Reembolsos manuais / falhados"
        :value="refundsManual === null || refundsFailed === null ? '…' : `${refundsManual} / ${refundsFailed}`"
        :tone="(refundsManual ?? 0) + (refundsFailed ?? 0) > 0 ? 'danger' : 'success'"
        to="/refunds"
      />
    </div>
    <div class="col-sm-6 col-xl">
      <StatTile
        icon="bx-store"
        label="Lojas por aprovar"
        :value="merchantsPending ?? '…'"
        :tone="(merchantsPending ?? 0) > 0 ? 'warning' : 'success'"
        to="/merchants?status=PENDING"
      />
    </div>
  </div>

  <DateRangeFilter :model-value="range" @update:model-value="(r) => set({ from: r.from, to: r.to })" />

  <ErrorAlert v-if="overviewError" :error="overviewError" :on-retry="() => refetchOverview()" />
  <Loading v-if="!overview && overviewLoading" />
  <template v-if="overview">
    <div class="row g-3 mb-3">
      <div class="col-xl-5">
        <div class="card h-100">
          <div class="card-body">
            <p class="text-muted mb-1">Volume bruto (GMV)</p>
            <div class="hero-figure mb-2">
              {{ formatMoney(overview.sales.gmv).replace(/\s?Kz$/, '') }}
              <span class="unit">Kz</span>
            </div>
            <div class="text-muted fs-13 mb-3">
              {{ formatDate(overview.from) }} – {{ formatDate(overview.to) }} · encomendas pagas no período
            </div>
            <KeyValue>
              <KeyValueRow label="Receita líquida da plataforma">
                <strong>{{ formatMoney(overview.sales.netRevenue) }}</strong>
              </KeyValueRow>
              <KeyValueRow label="· comissões" :value="formatMoney(overview.sales.commission)" />
              <KeyValueRow label="· taxas de entrega" :value="formatMoney(overview.sales.deliveryFees)" />
              <KeyValueRow label="Reembolsos" :value="formatMoney(overview.sales.refunds)" />
            </KeyValue>
          </div>
        </div>
      </div>
      <div class="col-xl-7">
        <div class="row g-3">
          <div class="col-sm-6">
            <StatTile
              icon="bx-receipt"
              label="Encomendas pagas"
              :value="formatInt(overview.sales.orders)"
              to="/orders?paymentStatus=PAID"
            />
          </div>
          <div class="col-sm-6">
            <StatTile icon="bx-cart" label="Ticket médio" :value="formatMoney(overview.sales.aov)" />
          </div>
          <div class="col-sm-6">
            <StatTile
              icon="bx-user"
              label="Utilizadores activos (média diária)"
              :value="formatInt(toNumber(overview.activeUsers.averageDau))"
              :hint="`${formatInt(overview.activeUsers.wau)} activos nos últimos 7 dias`"
              tone="info"
            />
          </div>
          <div class="col-sm-6">
            <StatTile
              icon="bx-refresh"
              label="Compra repetida"
              :value="formatPercent(overview.repeatPurchase.rate)"
              :hint="`${formatInt(overview.repeatPurchase.repeatBuyers)} de ${formatInt(overview.repeatPurchase.buyers)} compradores`"
              tone="success"
            />
          </div>
        </div>
      </div>
    </div>

    <div class="row g-3">
      <div class="col-xl-7">
        <Card title="Utilizadores activos por dia" class-name="h-100">
          <DauChart :overview="overview" :refetching="overviewFetching" />
        </Card>
      </div>
      <div class="col-xl-5">
        <Card title="Funil de conversão (sessões)" class-name="h-100">
          <template #actions>
            <RouterLink :to="`/analytics?from=${range.from}&to=${range.to}`" class="btn btn-sm btn-light">
              Análises
            </RouterLink>
          </template>
          <FunnelChart :funnel="overview.funnel" />
        </Card>
      </div>
      <div class="col-md-6 col-xl-4">
        <Card title="Entregas" class-name="h-100">
          <KeyValue
            :items="[
              ['Disponível → atribuída (mediana)', formatDuration(overview.delivery.medianAssignSeconds)],
              ['Atribuída → recolhida', formatDuration(overview.delivery.medianPickupSeconds)],
              ['Recolhida → entregue', formatDuration(overview.delivery.medianDeliverySeconds)],
              ['Recolhas', formatInt(overview.delivery.pickups)],
              ['Sem estafeta > 15 min', formatInt(overview.delivery.unclaimedCount)],
            ]"
          />
          <template v-if="overview.delivery.failures.length > 0">
            <div class="text-muted fs-12 text-uppercase mt-3 mb-2">Falhas por motivo</div>
            <HBarList :data="failureBars" />
          </template>
        </Card>
      </div>
      <div class="col-md-6 col-xl-4">
        <Card title="Lojas" class-name="h-100">
          <KeyValue
            :items="[
              ['Confirmação (mediana)', formatDuration(overview.merchants.medianConfirmationSeconds)],
              ['A aguardar confirmação', formatInt(overview.merchants.awaitingConfirmation)],
              ['Rejeitadas', `${formatInt(overview.merchants.rejected)} · ${formatPercent(overview.merchants.rejectionRate)}`],
              ['Expiradas sem confirmação', `${formatInt(overview.merchants.timedOut)} · ${formatPercent(overview.merchants.timeoutRate)}`],
            ]"
          />
          <div class="text-muted fs-12 text-uppercase mt-3 mb-2">Pagamentos expirados</div>
          <KeyValue
            :items="
              overview.paymentExpiry.map((p) => [
                paymentMethodLabel(p.paymentMethod),
                `${formatInt(p.expiredOrders)} de ${formatInt(p.createdOrders)} · ${formatPercent(p.rate)}`,
              ])
            "
          />
        </Card>
      </div>
      <div class="col-xl-4">
        <Card title="Alertas por ler" class-name="h-100" no-body>
          <div v-if="openAlerts.length === 0" class="card-body text-muted">
            <Icon name="bx-check-circle" class="text-success me-1" /> Sem alertas por ler.
          </div>
          <div v-else class="list-group list-group-flush">
            <template v-for="n in openAlerts" :key="n.id">
              <RouterLink v-if="n.deepLink?.startsWith('/')" :to="n.deepLink" class="list-group-item list-group-item-action">
                <div class="fw-medium">{{ n.title || alertKindLabel(typeof n.data?.kind === 'string' ? n.data.kind : '') }}</div>
                <div class="text-muted fs-13">{{ n.body }}</div>
                <div class="text-muted fs-12">{{ formatDateTime(n.createdAt) }}</div>
              </RouterLink>
              <div v-else class="list-group-item">
                <div class="fw-medium">{{ n.title || alertKindLabel(typeof n.data?.kind === 'string' ? n.data.kind : '') }}</div>
                <div class="text-muted fs-13">{{ n.body }}</div>
                <div class="text-muted fs-12">{{ formatDateTime(n.createdAt) }}</div>
              </div>
            </template>
          </div>
        </Card>
      </div>
    </div>
  </template>
</template>
