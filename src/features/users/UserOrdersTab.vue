<script setup>
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { usersApi } from '../../api/endpoints'
import { Empty, ErrorAlert, Loading, Pagination, StatusBadge } from '../../components/ui'
import { formatDateTime, formatMoney } from '../../lib/format'
import { paymentMethodLabel } from '../../lib/labels'

const props = defineProps({
  userId: { type: String, required: true },
  page: { type: Number, required: true },
})

defineEmits(['page-change'])

const router = useRouter()

const { data, isLoading, error, refetch } = useQuery({
  queryKey: computed(() => ['users', 'orders', props.userId, props.page]),
  queryFn: () => usersApi.orders(props.userId, { page: props.page, size: 20 }),
  placeholderData: keepPreviousData,
})
</script>

<template>
  <Loading v-if="isLoading" />
  <ErrorAlert v-else-if="error" :error="error" :on-retry="() => refetch()" />
  <Empty v-else-if="!data || data.items.length === 0" icon="bx-receipt" title="Sem encomendas" />
  <template v-else>
    <div class="table-responsive">
      <table class="table align-middle mb-0 table-hover table-clickable">
        <thead class="bg-light-subtle">
          <tr>
            <th>Encomenda</th>
            <th>Lojas</th>
            <th>Pagamento</th>
            <th>Estado</th>
            <th class="text-end">Total</th>
            <th>Data</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="o in data.items" :key="o.id" @click="router.push(`/orders/${o.id}`)">
            <td class="fw-medium text-dark">
              {{ o.orderNumber }}
              <div class="text-muted fs-12">{{ o.itemCount }} artigo(s)</div>
            </td>
            <td>{{ o.storeNames.join(', ') || '—' }}</td>
            <td>
              <div>{{ paymentMethodLabel(o.paymentMethod) }}</div>
              <StatusBadge kind="orderPayment" :value="o.paymentStatus" />
            </td>
            <td>
              <StatusBadge kind="orderFulfillment" :value="o.fulfillmentStatus" />
            </td>
            <td class="text-end text-nowrap fw-semibold">{{ formatMoney(o.grandTotal) }}</td>
            <td class="text-nowrap fs-13">{{ formatDateTime(o.createdAt) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <Pagination
      :page="data.page"
      :total-pages="data.totalPages"
      :total-items="data.totalItems"
      @change="(p) => $emit('page-change', p)"
    />
  </template>
</template>
