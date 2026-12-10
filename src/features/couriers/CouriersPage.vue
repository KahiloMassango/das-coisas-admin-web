<script setup>
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { couriersApi } from '../../api/endpoints'
import { Empty, ErrorAlert, Icon, Loading, PageTitle, Pagination, SearchInput, StatusBadge } from '../../components/ui'
import { formatDateTime, fullName } from '../../lib/format'
import { useDebounced, useUrlFilters } from '../../lib/hooks'
import { vehicleLabel } from '../../lib/labels'
import CreateCourierModal from './CreateCourierModal.vue'

const FILTER_KEYS = ['status', 'availability', 'q']

const router = useRouter()
const { values, set, page } = useUrlFilters(FILTER_KEYS)
const search = ref(values.value.q)
const q = useDebounced(search)
const createOpen = ref(false)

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
  status: values.value.status || undefined,
  availability: values.value.availability || undefined,
  q: q.value || undefined,
  page: page.value,
  size: 20,
}))

const { data, isLoading, error, refetch } = useQuery({
  queryKey: computed(() => ['couriers', 'list', filters.value]),
  queryFn: () => couriersApi.list(filters.value),
  placeholderData: keepPreviousData,
})
</script>

<template>
  <PageTitle
    title="Estafetas"
    subtitle="Contas de estafetas da plataforma (criadas apenas pelo backoffice)."
    :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Estafetas' }]"
  >
    <template #actions>
      <button type="button" class="btn btn-primary" @click="createOpen = true">
        <Icon name="bx-plus" class="me-1" /> Novo estafeta
      </button>
    </template>
  </PageTitle>
  <div class="card">
    <div class="card-header d-flex flex-wrap gap-2 align-items-center">
      <select class="form-select form-select-sm w-auto" :value="values.status" @change="set({ status: $event.target.value })">
        <option value="">Todos os estados</option>
        <option value="ACTIVE">Activos</option>
        <option value="SUSPENDED">Suspensos</option>
      </select>
      <select
        class="form-select form-select-sm w-auto"
        :value="values.availability"
        @change="set({ availability: $event.target.value })"
      >
        <option value="">Qualquer disponibilidade</option>
        <option value="ON_DUTY">Em serviço</option>
        <option value="OFF_DUTY">Fora de serviço</option>
      </select>
      <div class="ms-auto">
        <SearchInput v-model="search" placeholder="Nome ou telefone…" />
      </div>
    </div>
    <Loading v-if="isLoading" />
    <div v-else-if="error" class="p-3">
      <ErrorAlert :error="error" :on-retry="() => refetch()" />
    </div>
    <Empty v-else-if="data?.items.length === 0" icon="bx-cycling" title="Nenhum estafeta encontrado" />
    <div v-else class="table-responsive">
      <table class="table align-middle mb-0 table-hover table-centered table-clickable">
        <thead class="bg-light-subtle">
          <tr>
            <th>Nome</th>
            <th>Telefone</th>
            <th>Veículo</th>
            <th>Estado</th>
            <th>Disponibilidade</th>
            <th>Última localização</th>
            <th>Criado</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in data?.items" :key="c.id" @click="router.push(`/couriers/${c.id}`)">
            <td>
              <div class="fw-medium text-dark">{{ fullName(c.firstName, c.lastName) }}</div>
              <span v-if="c.mustChangePassword" class="badge badge-soft-warning fs-11">Palavra-passe temporária</span>
            </td>
            <td>{{ c.phoneNumber }}</td>
            <td>
              {{ vehicleLabel(c.vehicleType) }}
              <span v-if="c.vehiclePlate" class="text-muted fs-12 ms-1">· {{ c.vehiclePlate }}</span>
            </td>
            <td>
              <StatusBadge kind="courier" :value="c.status" />
            </td>
            <td>
              <StatusBadge kind="availability" :value="c.availability" />
            </td>
            <td class="text-nowrap">{{ formatDateTime(c.lastLocationAt) }}</td>
            <td class="text-nowrap">{{ formatDateTime(c.createdAt) }}</td>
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
  <CreateCourierModal
    v-if="createOpen"
    @close="createOpen = false"
    @open="(id) => router.push(`/couriers/${id}`)"
  />
</template>
