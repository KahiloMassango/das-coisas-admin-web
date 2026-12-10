<script setup>
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { reviewsApi } from '../../api/endpoints'
import {
  ConfirmModal,
  Empty,
  ErrorAlert,
  Icon,
  Loading,
  PageTitle,
  Pagination,
  StatusBadge,
  Tabs,
} from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime } from '../../lib/format'
import { useUrlFilters } from '../../lib/hooks'

const FILTER_KEYS = ['status', 'rating', 'merchantId', 'productId']

const { values, set, page } = useUrlFilters(FILTER_KEYS)
const status = computed(() => values.value.status || '')
const target = ref(null)

const filters = computed(() => ({
  status: status.value || undefined,
  rating: values.value.rating ? Number(values.value.rating) : undefined,
  merchantId: values.value.merchantId || undefined,
  productId: values.value.productId || undefined,
  page: page.value,
  size: 20,
}))

const { data, isLoading, error, refetch } = useQuery({
  queryKey: computed(() => ['reviews', 'list', filters.value]),
  queryFn: () => reviewsApi.list(filters.value),
  placeholderData: keepPreviousData,
})

const mutation = useApiMutation(({ id, to, reason }) => reviewsApi.changeStatus(id, to, reason), {
  invalidate: [['reviews']],
  success: (r) => (r.status === 'HIDDEN' ? 'Avaliação ocultada.' : 'Avaliação publicada novamente.'),
  onSuccess: () => {
    target.value = null
  },
})
</script>

<template>
  <PageTitle
    title="Avaliações"
    subtitle="Moderação das avaliações de produtos (apenas estrelas). Avaliações ocultas deixam de contar na média."
    :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Avaliações' }]"
  />
  <div class="card">
    <div class="card-header d-flex flex-wrap align-items-end gap-2 pb-0 border-bottom-0">
      <Tabs
        :value="status"
        :options="[
          { value: '', label: 'Todas' },
          { value: 'PUBLISHED', label: 'Publicadas' },
          { value: 'HIDDEN', label: 'Ocultas' },
        ]"
        @change="(v) => set({ status: v })"
      />
      <div class="ms-auto mb-2 d-flex gap-2 align-items-center">
        <button
          v-if="values.merchantId || values.productId"
          type="button"
          class="btn btn-sm btn-light"
          @click="set({ merchantId: null, productId: null })"
        >
          <Icon name="bx-x" /> Limpar filtro de loja/produto
        </button>
        <select class="form-select form-select-sm w-auto" :value="values.rating" @change="set({ rating: $event.target.value })">
          <option value="">Todas as estrelas</option>
          <option v-for="r in [1, 2, 3, 4, 5]" :key="r" :value="r">
            {{ r }} estrela{{ r > 1 ? 's' : '' }}
          </option>
        </select>
      </div>
    </div>
    <Loading v-if="isLoading" />
    <div v-else-if="error" class="p-3">
      <ErrorAlert :error="error" :on-retry="() => refetch()" />
    </div>
    <Empty v-else-if="data?.items.length === 0" icon="bx-star" title="Sem avaliações" />
    <div v-else class="table-responsive">
      <table class="table align-middle mb-0 table-centered">
        <thead class="bg-light-subtle">
          <tr>
            <th>Produto</th>
            <th>Loja</th>
            <th>Autor</th>
            <th>Avaliação</th>
            <th>Estado</th>
            <th>Data</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in data?.items" :key="r.id">
            <td>
              <button type="button" class="btn btn-link p-0 text-start fw-medium" @click="set({ productId: r.productId })">
                {{ r.productName }}
              </button>
              <div v-if="r.variantLabel" class="text-muted fs-12">{{ r.variantLabel }}</div>
            </td>
            <td>
              <RouterLink :to="`/merchants/${r.merchantProfileId}`">{{ r.storeName }}</RouterLink>
            </td>
            <td>{{ r.authorName ?? '—' }}</td>
            <td>
              <span class="text-warning text-nowrap" :aria-label="`${r.rating} estrelas`">
                <Icon v-for="i in 5" :key="i" :name="i <= r.rating ? 'bxs-star' : 'bx-star'" />
              </span>
            </td>
            <td>
              <StatusBadge kind="review" :value="r.status" />
              <div v-if="r.hiddenReason" class="text-muted fs-12">{{ r.hiddenReason }}</div>
            </td>
            <td class="text-nowrap fs-13">{{ formatDateTime(r.createdAt) }}</td>
            <td class="text-end">
              <button
                v-if="r.status === 'PUBLISHED'"
                type="button"
                class="btn btn-sm btn-soft-danger"
                @click="
                  () => {
                    mutation.reset()
                    target = { review: r, to: 'HIDDEN' }
                  }
                "
              >
                <Icon name="bx-hide" /> Ocultar
              </button>
              <button
                v-else
                type="button"
                class="btn btn-sm btn-soft-success"
                @click="
                  () => {
                    mutation.reset()
                    target = { review: r, to: 'PUBLISHED' }
                  }
                "
              >
                <Icon name="bx-show" /> Publicar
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
    :open="!!target"
    :title="target?.to === 'HIDDEN' ? 'Ocultar avaliação' : 'Publicar avaliação'"
    :tone="target?.to === 'HIDDEN' ? 'danger' : 'success'"
    :confirm-label="target?.to === 'HIDDEN' ? 'Ocultar' : 'Publicar'"
    :text-label="target?.to === 'HIDDEN' ? 'Motivo' : undefined"
    text-required
    :text-max-length="200"
    :pending="mutation.isPending.value"
    :error="mutation.error.value"
    @close="target = null"
    @confirm="(reason) => target && mutation.mutate({ id: target.review.id, to: target.to, reason })"
  >
    <template v-if="target" #message>
      {{ target.review.rating }}★ de {{ target.review.authorName ?? 'cliente' }} em
      <strong>{{ target.review.productName }}</strong>.
    </template>
  </ConfirmModal>
</template>
