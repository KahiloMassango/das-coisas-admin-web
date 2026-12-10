<script setup>
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { settlementsApi } from '../../api/endpoints'
import {
  Badge,
  Card,
  CopyButton,
  Empty,
  ErrorAlert,
  Icon,
  Loading,
  PageTitle,
  Pagination,
  StatusBadge,
  Tabs,
} from '../../components/ui'
import { businessDateToInstant, formatDateTime, formatIban, formatMoney, formatPercent, normalizeIban, sumMoney } from '../../lib/format'
import { useUrlFilters } from '../../lib/hooks'
import PayoutDetailModal from './PayoutDetailModal.vue'
import PayoutModal from './PayoutModal.vue'

const FILTER_KEYS = ['tab', 'merchantId', 'status', 'payoutStatus', 'from', 'to']

const { values, set, page } = useUrlFilters(FILTER_KEYS)
const selected = ref(new Set())
const payoutOpen = ref(false)
const detailPayoutId = ref(null)

const activeTab = computed(() => (values.value.tab === 'payouts' ? 'payouts' : 'entries'))
const status = computed(() => values.value.status || '')
const payoutStatus = computed(() => values.value.payoutStatus || '')
const range = computed(() => ({
  from: values.value.from ? (businessDateToInstant(values.value.from) ?? undefined) : undefined,
  to: values.value.to ? (businessDateToInstant(values.value.to, true) ?? undefined) : undefined,
}))

const { data: totalsData, isLoading: totalsLoading, error: totalsError } = useQuery({
  queryKey: computed(() => ['settlements', 'totals', range.value]),
  queryFn: () => settlementsApi.list({ ...range.value, size: 1 }),
})

const entryFilters = computed(() => ({
  merchantId: values.value.merchantId || undefined,
  status: status.value || undefined,
  ...range.value,
  page: page.value,
  size: 50,
}))

const {
  data: entriesData,
  isLoading: entriesLoading,
  error: entriesError,
  refetch: refetchEntries,
} = useQuery({
  queryKey: computed(() => ['settlements', 'entries', entryFilters.value]),
  queryFn: () => settlementsApi.list(entryFilters.value),
  placeholderData: keepPreviousData,
  enabled: computed(() => activeTab.value === 'entries'),
})

const payoutFilters = computed(() => ({
  merchantId: values.value.merchantId || undefined,
  status: payoutStatus.value || undefined,
  ...range.value,
  page: page.value,
  size: 20,
}))

const {
  data: payoutsData,
  isLoading: payoutsLoading,
  error: payoutsError,
  refetch: refetchPayouts,
} = useQuery({
  queryKey: computed(() => ['settlements', 'payouts', payoutFilters.value]),
  queryFn: () => settlementsApi.listPayouts(payoutFilters.value),
  placeholderData: keepPreviousData,
  enabled: computed(() => activeTab.value === 'payouts'),
})

const merchant = computed(() =>
  totalsData.value?.merchants.find((m) => m.merchantProfileId === values.value.merchantId),
)
const pageEntries = computed(() => entriesData.value?.entries.items ?? [])
const selectable = computed(() =>
  values.value.merchantId ? pageEntries.value.filter((e) => e.status === 'PENDING') : [],
)
const selectedEntries = computed(() => pageEntries.value.filter((e) => selected.value.has(e.id)))
const selectedTotal = computed(() => sumMoney(selectedEntries.value.map((e) => e.netAmount)))
const allSelected = computed(
  () => selectable.value.length > 0 && selectable.value.every((e) => selected.value.has(e.id)),
)

function changeFilter(patch) {
  selected.value = new Set()
  set(patch)
}

function toggle(e) {
  const next = new Set(selected.value)
  if (next.has(e.id)) next.delete(e.id)
  else next.add(e.id)
  selected.value = next
}

function toggleAll() {
  selected.value = allSelected.value ? new Set() : new Set(selectable.value.map((e) => e.id))
}
</script>

<template>
  <PageTitle
    title="Liquidações"
    subtitle="Entradas do razão por loja (criadas na entrega) e gestão de pagamentos às lojas. As taxas de entrega são receita da plataforma."
    :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Liquidações' }]"
  />

  <Card title="Totais por loja" no-body>
    <Loading v-if="totalsLoading" />
    <div v-else-if="totalsError" class="p-3">
      <ErrorAlert :error="totalsError" />
    </div>
    <Empty v-else-if="totalsData?.merchants.length === 0" icon="bx-wallet" title="Ainda não há entradas de liquidação" />
    <div v-else class="table-responsive">
      <table class="table align-middle mb-0 table-hover table-clickable">
        <thead class="bg-light-subtle">
          <tr>
            <th>Loja</th>
            <th>IBAN</th>
            <th>Titular / Banco</th>
            <th class="text-end">Por pagar</th>
            <th class="text-end">Entradas</th>
            <th class="text-end">Em pagamento</th>
            <th class="text-end">Já pago</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="m in totalsData?.merchants"
            :key="m.merchantProfileId"
            :class="m.merchantProfileId === values.merchantId ? 'table-active' : undefined"
            @click="
              changeFilter({
                merchantId: m.merchantProfileId,
                ...(activeTab === 'entries' ? { status: 'PENDING' } : {}),
              })
            "
          >
            <td class="fw-medium text-dark">{{ m.storeName }}</td>
            <td class="text-nowrap">
              <span v-if="m.iban" class="d-inline-flex align-items-center gap-2" @click.stop>
                <code class="fs-12">{{ formatIban(m.iban) }}</code>
                <CopyButton :value="normalizeIban(m.iban)" label="Copiar IBAN" />
              </span>
              <Badge v-else tone="warning">IBAN não configurado</Badge>
            </td>
            <td>
              <div class="fs-13">{{ m.ibanHolderName || '—' }}</div>
              <div v-if="m.bankName" class="text-muted fs-12">{{ m.bankName }}</div>
            </td>
            <td class="text-end text-nowrap fw-semibold">{{ formatMoney(m.pending) }}</td>
            <td class="text-end">{{ m.pendingCount }}</td>
            <td class="text-end text-nowrap text-info">{{ formatMoney(m.inPayout) }}</td>
            <td class="text-end text-nowrap text-muted">{{ formatMoney(m.paidOut) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </Card>

  <div class="card">
    <div class="card-header d-flex flex-wrap gap-2 align-items-center pb-2">
      <div class="me-auto">
        <Tabs
          :value="activeTab"
          :options="[
            { value: 'entries', label: 'Entradas (Razão)' },
            { value: 'payouts', label: 'Pagamentos (Payouts)' },
          ]"
          @change="(nextTab) => changeFilter({ tab: nextTab === 'entries' ? null : 'payouts', page: null })"
        />
      </div>

      <select
        class="form-select form-select-sm w-auto"
        :value="values.merchantId"
        @change="changeFilter({ merchantId: $event.target.value })"
      >
        <option value="">Todas as lojas</option>
        <option v-for="m in totalsData?.merchants" :key="m.merchantProfileId" :value="m.merchantProfileId">
          {{ m.storeName }}
        </option>
      </select>

      <select
        v-if="activeTab === 'entries'"
        class="form-select form-select-sm w-auto"
        :value="status"
        @change="changeFilter({ status: $event.target.value })"
      >
        <option value="">Todos os estados</option>
        <option value="PENDING">Por pagar</option>
        <option value="IN_PAYOUT">Em pagamento</option>
        <option value="PAID_OUT">Pagas</option>
      </select>
      <select
        v-else
        class="form-select form-select-sm w-auto"
        :value="payoutStatus"
        @change="changeFilter({ payoutStatus: $event.target.value })"
      >
        <option value="">Todos os estados</option>
        <option value="PENDING">Pendente</option>
        <option value="PROCESSING">Em processamento</option>
        <option value="COMPLETED">Concluído</option>
        <option value="FAILED">Falhou</option>
        <option value="CANCELLED">Cancelado</option>
      </select>

      <input
        type="date"
        class="form-control form-control-sm w-auto"
        :value="values.from"
        aria-label="Desde"
        @change="changeFilter({ from: $event.target.value })"
      />
      <input
        type="date"
        class="form-control form-control-sm w-auto"
        :value="values.to"
        aria-label="Até"
        @change="changeFilter({ to: $event.target.value })"
      />
    </div>

    <template v-if="activeTab === 'entries'">
      <div
        v-if="values.merchantId"
        class="px-3 py-2 border-bottom d-flex flex-wrap align-items-center gap-2 bg-light-subtle"
      >
        <span class="fs-13">
          <template v-if="selectedEntries.length > 0">
            <strong>{{ selectedEntries.length }}</strong> entrada(s) seleccionada(s) ·
            <strong>{{ formatMoney(selectedTotal) }}</strong> líquido
          </template>
          <template v-else>Seleccione entradas por pagar desta loja para criar um pagamento.</template>
        </span>
        <button
          type="button"
          class="btn btn-sm btn-primary ms-auto"
          :disabled="selectedEntries.length === 0"
          @click="payoutOpen = true"
        >
          <Icon name="bx-send" class="me-1" /> Criar pagamento
        </button>
      </div>

      <Loading v-if="entriesLoading" />
      <div v-else-if="entriesError" class="p-3">
        <ErrorAlert :error="entriesError" :on-retry="() => refetchEntries()" />
      </div>
      <Empty v-else-if="pageEntries.length === 0" icon="bx-wallet" title="Sem entradas para estes filtros" />
      <div v-else class="table-responsive">
        <table class="table align-middle mb-0 table-centered">
          <thead class="bg-light-subtle">
            <tr>
              <th v-if="values.merchantId" style="width: 36px">
                <input
                  type="checkbox"
                  class="form-check-input"
                  :checked="allSelected"
                  :disabled="selectable.length === 0"
                  aria-label="Seleccionar todas"
                  @change="toggleAll"
                />
              </th>
              <th>Sub-encomenda</th>
              <th v-if="!values.merchantId">Loja</th>
              <th class="text-end">Bruto</th>
              <th class="text-end">Comissão</th>
              <th class="text-end">Líquido</th>
              <th>Estado</th>
              <th>Entregue</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="e in pageEntries" :key="e.id">
              <td v-if="values.merchantId">
                <input
                  v-if="e.status === 'PENDING'"
                  type="checkbox"
                  class="form-check-input"
                  :checked="selected.has(e.id)"
                  aria-label="Seleccionar"
                  @change="toggle(e)"
                />
              </td>
              <td class="fw-medium">{{ e.subOrderNumber }}</td>
              <td v-if="!values.merchantId">{{ e.storeName }}</td>
              <td class="text-end text-nowrap">{{ formatMoney(e.grossAmount) }}</td>
              <td class="text-end text-nowrap text-muted">
                {{ formatMoney(e.commissionAmount) }} <span class="fs-12">({{ formatPercent(e.commissionRate, 2) }})</span>
              </td>
              <td class="text-end text-nowrap fw-semibold">{{ formatMoney(e.netAmount) }}</td>
              <td>
                <StatusBadge kind="ledger" :value="e.status" />
                <div v-if="e.payoutReference" class="text-muted fs-12">Ref. {{ e.payoutReference }}</div>
              </td>
              <td class="text-nowrap fs-13">{{ formatDateTime(e.deliveredAt ?? e.createdAt) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <Pagination
        v-if="entriesData"
        :page="entriesData.entries.page"
        :total-pages="entriesData.entries.totalPages"
        :total-items="entriesData.entries.totalItems"
        @change="
          (p) => {
            selected = new Set()
            set({ page: String(p) })
          }
        "
      />
    </template>

    <template v-else>
      <Loading v-if="payoutsLoading" />
      <div v-else-if="payoutsError" class="p-3">
        <ErrorAlert :error="payoutsError" :on-retry="() => refetchPayouts()" />
      </div>
      <Empty v-else-if="(payoutsData?.items.length ?? 0) === 0" icon="bx-transfer" title="Nenhum pagamento encontrado" />
      <div v-else class="table-responsive">
        <table class="table align-middle mb-0 table-hover table-centered table-clickable">
          <thead class="bg-light-subtle">
            <tr>
              <th>Loja</th>
              <th>IBAN</th>
              <th class="text-end">Montante</th>
              <th>Estado</th>
              <th>Referência</th>
              <th>Pago em</th>
              <th>Criado em</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in payoutsData?.items" :key="p.id" @click="detailPayoutId = p.id">
              <td>
                <div class="fw-medium text-dark">{{ p.storeName }}</div>
                <div v-if="p.bankName" class="text-muted fs-12">{{ p.bankName }}</div>
              </td>
              <td class="text-nowrap">
                <code v-if="p.iban" class="fs-12">{{ formatIban(p.iban) }}</code>
                <span v-else class="text-muted">—</span>
              </td>
              <td class="text-end text-nowrap fw-semibold">{{ formatMoney(p.amount) }}</td>
              <td>
                <StatusBadge kind="payout" :value="p.status" />
              </td>
              <td>{{ p.transferReference || p.reference || '—' }}</td>
              <td class="text-nowrap fs-13">{{ formatDateTime(p.paidAt) }}</td>
              <td class="text-nowrap fs-13">{{ formatDateTime(p.createdAt) }}</td>
              <td class="text-end">
                <button type="button" class="btn btn-sm btn-soft-primary" @click.stop="detailPayoutId = p.id">
                  Ver detalhe
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <Pagination
        v-if="payoutsData"
        :page="payoutsData.page"
        :total-pages="payoutsData.totalPages"
        :total-items="payoutsData.totalItems"
        @change="(p) => set({ page: String(p) })"
      />
    </template>
  </div>

  <PayoutModal
    v-if="payoutOpen && values.merchantId"
    :merchant-id="values.merchantId"
    :merchant="merchant"
    :entries="selectedEntries"
    :total="selectedTotal"
    @close="payoutOpen = false"
    @done="
      () => {
        selected = new Set()
        payoutOpen = false
      }
    "
  />

  <PayoutDetailModal v-if="detailPayoutId" :payout-id="detailPayoutId" @close="detailPayoutId = null" />

  <p class="text-muted fs-12">
    Ver também: <RouterLink to="/merchants?status=APPROVED">lojas aprovadas</RouterLink>.
  </p>
</template>
