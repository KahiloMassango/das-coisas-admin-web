<script setup>
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { clientsApi } from '../../api/endpoints'
import { ConfirmModal, Badge, Empty, ErrorAlert, Icon, Loading, PageTitle, Pagination, StatusBadge } from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import { useUrlFilters } from '../../lib/hooks'

const FILTER_KEYS = []

function roleNames(u) {
  return (u.roles ?? []).map((r) => (typeof r === 'string' ? r : (r.name ?? ''))).filter(Boolean)
}

const { set, page } = useUrlFilters(FILTER_KEYS)
const target = ref(null)

const { data, isLoading, error, refetch } = useQuery({
  queryKey: computed(() => ['clients', page.value]),
  queryFn: () => clientsApi.list(page.value, 20),
  placeholderData: keepPreviousData,
})

const mutation = useApiMutation((id) => clientsApi.deactivate(id), {
  invalidate: [['clients']],
  success: 'Conta desactivada.',
  onSuccess: () => {
    target.value = null
  },
})
</script>

<template>
  <PageTitle
    title="Clientes"
    subtitle="Contas de compradores registadas na Store App."
    :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Clientes' }]"
  />
  <div class="card">
    <Loading v-if="isLoading" />
    <div v-else-if="error" class="p-3">
      <ErrorAlert :error="error" :on-retry="() => refetch()" />
    </div>
    <Empty v-else-if="data?.items.length === 0" icon="bx-group" title="Ainda não há clientes" />
    <div v-else class="table-responsive">
      <table class="table align-middle mb-0 table-centered">
        <thead class="bg-light-subtle">
          <tr>
            <th>Nome</th>
            <th>Telefone</th>
            <th>Email</th>
            <th>Perfis</th>
            <th>Verificação</th>
            <th>Estado</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="u in data?.items" :key="u.id">
            <td class="fw-medium text-dark">{{ u.name ?? '—' }}</td>
            <td>{{ u.phoneNumber ?? '—' }}</td>
            <td>{{ u.email ?? '—' }}</td>
            <td>
              <div class="d-flex flex-wrap gap-1">
                <Badge v-for="r in roleNames(u)" :key="r" tone="secondary">{{ r }}</Badge>
              </div>
            </td>
            <td class="fs-13">
              <span :class="u.verifiedPhoneNumber ? 'text-success' : 'text-muted'">
                <Icon :name="u.verifiedPhoneNumber ? 'bx-check' : 'bx-x'" /> telefone
              </span>
              {{ ' ' }}
              <span :class="u.verifiedEmail ? 'text-success' : 'text-muted'">
                <Icon :name="u.verifiedEmail ? 'bx-check' : 'bx-x'" /> email
              </span>
            </td>
            <td>
              <StatusBadge kind="active" :value="u.active" />
            </td>
            <td class="text-end">
              <button
                v-if="u.active"
                type="button"
                class="btn btn-sm btn-soft-danger"
                @click="
                  () => {
                    mutation.reset()
                    target = u
                  }
                "
              >
                <Icon name="bx-block" /> Desactivar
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
    title="Desactivar conta"
    tone="danger"
    confirm-label="Desactivar"
    :pending="mutation.isPending.value"
    :error="mutation.error.value"
    @close="target = null"
    @confirm="() => target && mutation.mutate(target.id)"
  >
    <template #message>
      A conta de <strong>{{ target?.name }}</strong> deixa de poder iniciar sessão. Os dados e encomendas são mantidos (sem eliminação).
    </template>
  </ConfirmModal>
</template>
