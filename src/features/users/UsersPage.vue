<script setup>
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { usersApi } from '../../api/endpoints'
import { Badge, Empty, ErrorAlert, Icon, Loading, PageTitle, Pagination, SearchInput, StatusBadge } from '../../components/ui'
import { businessDateToInstant, formatDateTime, fullName } from '../../lib/format'
import { useDebounced, useUrlFilters } from '../../lib/hooks'
import { roleLabel } from '../../lib/labels'

const FILTER_KEYS = ['role', 'isActive', 'q', 'createdFrom', 'createdTo']
const ROLES = ['CLIENT', 'MERCHANT', 'COURIER', 'ADMIN', 'SUPER_USER']

const router = useRouter()
const { values, set, page } = useUrlFilters(FILTER_KEYS)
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

const filters = computed(() => ({
  role: values.value.role || undefined,
  isActive: values.value.isActive === 'true' ? true : values.value.isActive === 'false' ? false : undefined,
  q: q.value || undefined,
  createdFrom: values.value.createdFrom ? (businessDateToInstant(values.value.createdFrom) ?? undefined) : undefined,
  createdTo: values.value.createdTo ? (businessDateToInstant(values.value.createdTo, true) ?? undefined) : undefined,
  page: page.value,
  size: 20,
}))

const { data, isLoading, error, refetch } = useQuery({
  queryKey: computed(() => ['users', 'list', filters.value]),
  queryFn: () => usersApi.list(filters.value),
  placeholderData: keepPreviousData,
})
</script>

<template>
  <PageTitle
    title="Utilizadores"
    subtitle="Directório unificado de contas da plataforma (compradores, comerciantes, estafetas e administradores)."
    :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Utilizadores' }]"
  />

  <div class="card">
    <div class="card-header d-flex flex-wrap gap-2 align-items-center">
      <select class="form-select form-select-sm w-auto" :value="values.role" @change="set({ role: $event.target.value })">
        <option value="">Todos os perfis</option>
        <option v-for="r in ROLES" :key="r" :value="r">{{ roleLabel(r) }}</option>
      </select>
      <select class="form-select form-select-sm w-auto" :value="values.isActive" @change="set({ isActive: $event.target.value })">
        <option value="">Todos os estados</option>
        <option value="true">Activos</option>
        <option value="false">Inactivos</option>
      </select>
      <input
        type="date"
        class="form-control form-control-sm w-auto"
        :value="values.createdFrom"
        aria-label="Registado desde"
        title="Registado desde"
        @change="set({ createdFrom: $event.target.value })"
      />
      <input
        type="date"
        class="form-control form-control-sm w-auto"
        :value="values.createdTo"
        aria-label="Registado até"
        title="Registado até"
        @change="set({ createdTo: $event.target.value })"
      />
      <div class="ms-auto">
        <SearchInput v-model="search" placeholder="Nome, telefone, email ou UUID…" />
      </div>
    </div>

    <Loading v-if="isLoading" />
    <div v-else-if="error" class="p-3">
      <ErrorAlert :error="error" :on-retry="() => refetch()" />
    </div>
    <Empty v-else-if="data?.items.length === 0" icon="bx-user" title="Nenhum utilizador encontrado" />
    <div v-else class="table-responsive">
      <table class="table align-middle mb-0 table-hover table-centered table-clickable">
        <thead class="bg-light-subtle">
          <tr>
            <th>Nome</th>
            <th>Telefone</th>
            <th>Email</th>
            <th>Perfis</th>
            <th>Verificação</th>
            <th>Estado</th>
            <th>Último acesso</th>
            <th>Registado em</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="u in data?.items" :key="u.id" @click="router.push(`/users/${u.id}`)">
            <td class="fw-medium text-dark">{{ fullName(u.firstName, u.lastName) }}</td>
            <td class="text-nowrap">{{ u.phoneNumber }}</td>
            <td>{{ u.email ?? '—' }}</td>
            <td>
              <div class="d-flex flex-wrap gap-1">
                <Badge v-for="r in u.roles" :key="r" tone="secondary">{{ roleLabel(r) }}</Badge>
              </div>
            </td>
            <td class="fs-13 text-nowrap">
              <span :class="u.phoneVerified ? 'text-success' : 'text-muted'">
                <Icon :name="u.phoneVerified ? 'bx-check' : 'bx-x'" /> telefone
              </span>
              {{ ' ' }}
              <span :class="u.emailVerified ? 'text-success' : 'text-muted'">
                <Icon :name="u.emailVerified ? 'bx-check' : 'bx-x'" /> email
              </span>
            </td>
            <td>
              <StatusBadge kind="active" :value="u.isActive" />
            </td>
            <td class="text-nowrap fs-13">{{ formatDateTime(u.lastLogin) }}</td>
            <td class="text-nowrap fs-13">{{ formatDateTime(u.createdAt) }}</td>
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
