<script setup>
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { usersApi } from '../../api/endpoints'
import { Empty, ErrorAlert, Loading, Pagination, StatusBadge } from '../../components/ui'
import { formatDateTime } from '../../lib/format'

const props = defineProps({
  userId: { type: String, required: true },
  page: { type: Number, required: true },
})

defineEmits(['page-change'])

const { data, isLoading, error, refetch } = useQuery({
  queryKey: computed(() => ['users', 'reviews', props.userId, props.page]),
  queryFn: () => usersApi.reviews(props.userId, { page: props.page, size: 20 }),
  placeholderData: keepPreviousData,
})
</script>

<template>
  <Loading v-if="isLoading" />
  <ErrorAlert v-else-if="error" :error="error" :on-retry="() => refetch()" />
  <Empty v-else-if="!data || data.items.length === 0" icon="bx-star" title="Sem avaliações" />
  <template v-else>
    <div class="table-responsive">
      <table class="table align-middle mb-0">
        <thead class="bg-light-subtle">
          <tr>
            <th>Produto</th>
            <th>Loja</th>
            <th>Classificação</th>
            <th>Estado</th>
            <th>Data</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in data.items" :key="r.id">
            <td>
              <div class="fw-medium text-dark">{{ r.productName }}</div>
              <div v-if="r.variantLabel" class="text-muted fs-12">{{ r.variantLabel }}</div>
            </td>
            <td>
              <RouterLink :to="`/merchants/${r.merchantProfileId}`">{{ r.storeName }}</RouterLink>
            </td>
            <td class="text-nowrap">
              <span class="text-warning">{{ '★'.repeat(r.rating) }}</span>
              <span class="text-muted">{{ '★'.repeat(Math.max(0, 5 - r.rating)) }}</span>
            </td>
            <td>
              <StatusBadge kind="review" :value="r.status" />
              <div v-if="r.hiddenReason" class="text-muted fs-12">{{ r.hiddenReason }}</div>
            </td>
            <td class="text-nowrap fs-13">{{ formatDateTime(r.createdAt) }}</td>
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
