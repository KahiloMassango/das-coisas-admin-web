<script setup>
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { campaignsApi } from '../../api/endpoints'
import { Badge, Empty, ErrorAlert, Icon, Loading, PageTitle, Pagination, StatusBadge, Tabs } from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime } from '../../lib/format'
import { useUrlFilters } from '../../lib/hooks'
import { themeLabel } from '../../lib/labels'
import CreateCampaignModal from './CreateCampaignModal.vue'

const FILTER_KEYS = ['status']

const router = useRouter()
const { values, set, page } = useUrlFilters(FILTER_KEYS)
const status = computed(() => values.value.status || '')
const createOpen = ref(false)

const filters = computed(() => ({
  status: status.value || undefined,
  page: page.value,
  size: 20,
}))

const { data, isLoading, error, refetch } = useQuery({
  queryKey: computed(() => ['campaigns', 'list', filters.value]),
  queryFn: () => campaignsApi.list(filters.value),
  placeholderData: keepPreviousData,
})

const duplicate = useApiMutation((id) => campaignsApi.duplicate(id), {
  invalidate: [['campaigns']],
  success: 'Campanha duplicada como novo rascunho.',
  toastErrors: true,
  onSuccess: (c) => router.push(`/campaigns/${c.id}`),
})
</script>

<template>
  <PageTitle
    title="Campanhas"
    subtitle="Layouts da página inicial da Store App: tema, secções por variante A/B e banners — sem actualizar a app."
    :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Campanhas' }]"
  >
    <template #actions>
      <button type="button" class="btn btn-primary" @click="createOpen = true">
        <Icon name="bx-plus" class="me-1" /> Nova campanha
      </button>
    </template>
  </PageTitle>
  <div class="card">
    <div class="card-header pb-0 border-bottom-0">
      <Tabs
        :value="status"
        :options="[
          { value: '', label: 'Todas' },
          { value: 'DRAFT', label: 'Rascunhos' },
          { value: 'SCHEDULED', label: 'Agendadas' },
          { value: 'PUBLISHED', label: 'Publicadas' },
          { value: 'ARCHIVED', label: 'Arquivadas' },
        ]"
        @change="(v) => set({ status: v })"
      />
    </div>
    <Loading v-if="isLoading" />
    <div v-else-if="error" class="p-3">
      <ErrorAlert :error="error" :on-retry="() => refetch()" />
    </div>
    <Empty v-else-if="data?.items.length === 0" icon="bx-layout" title="Nenhuma campanha" />
    <div v-else class="table-responsive">
      <table class="table align-middle mb-0 table-hover table-centered table-clickable">
        <thead class="bg-light-subtle">
          <tr>
            <th>Campanha</th>
            <th>Tema</th>
            <th>Estado</th>
            <th>Janela</th>
            <th class="text-end">Prioridade</th>
            <th class="text-end">Layout</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in data?.items" :key="c.id" @click="router.push(`/campaigns/${c.id}`)">
            <td>
              <div class="fw-medium text-dark">
                {{ c.name }} <Badge v-if="c.isDefault" tone="primary">padrão</Badge>
              </div>
              <div class="text-muted fs-12">Actualizada {{ formatDateTime(c.updatedAt) }}</div>
            </td>
            <td>{{ themeLabel(c.theme) }}</td>
            <td>
              <StatusBadge kind="campaign" :value="c.status" />
              <div v-if="c.publishedAt" class="text-muted fs-12">Publicada {{ formatDateTime(c.publishedAt) }}</div>
            </td>
            <td class="fs-13 text-nowrap">
              <span v-if="c.isDefault" class="text-muted">Sem datas</span>
              <template v-else>
                <div>{{ formatDateTime(c.startsAt) }}</div>
                <div class="text-muted">até {{ formatDateTime(c.endsAt) }}</div>
              </template>
            </td>
            <td class="text-end">{{ c.priority }}</td>
            <td class="text-end">v{{ c.layoutVersion }}</td>
            <td class="text-end">
              <button
                type="button"
                class="btn btn-sm btn-light"
                title="Duplicar como rascunho"
                :disabled="duplicate.isPending.value"
                @click.stop="duplicate.mutate(c.id)"
              >
                <Icon name="bx-duplicate" />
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
  <CreateCampaignModal
    v-if="createOpen"
    @close="createOpen = false"
    @created="(id) => router.push(`/campaigns/${id}`)"
  />
</template>
