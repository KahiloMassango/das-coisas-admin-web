<script setup>
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { campaignsApi } from '../../api/endpoints'
import { Badge, Empty, ErrorAlert, Icon, Loading, PageTitle, Pagination, Tabs } from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime } from '../../lib/format'
import { useUrlFilters } from '../../lib/hooks'
import { themeLabel } from '../../lib/labels'
import CampaignConfirmModal from './CampaignConfirmModal.vue'
import CampaignRowMenu from './CampaignRowMenu.vue'
import CampaignStatus from './CampaignStatus.vue'
import CreateCampaignModal from './CreateCampaignModal.vue'
import { campaignActions, startsLater } from './campaignDetails'
import { usePublishedCampaigns } from './usePublishedCampaigns'

const FILTER_KEYS = ['status']

const router = useRouter()
const { values, set, page } = useUrlFilters(FILTER_KEYS)
const status = computed(() => values.value.status || '')
const createOpen = ref(false)
const confirm = ref({ action: null, campaign: null })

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

const {
  active,
  defaultLayout,
  isLoading: activeLoading,
  error: activeError,
  refetch: refetchActive,
} = usePublishedCampaigns()

// Deleting or archiving the last row of a page would otherwise leave an empty page.
watch(data, (d) => {
  if (d && d.items.length === 0 && d.page > 0) set({ page: String(Math.max(0, d.totalPages - 1)) })
})

const reopen = useApiMutation((id) => campaignsApi.reopen(id), {
  invalidate: [['campaigns']],
  success: 'Campanha reaberta como rascunho. Defina as novas datas e publique.',
  toastErrors: true,
  onSuccess: (c) => router.push(`/campaigns/${c.id}`),
})

function ask(action, campaign) {
  confirm.value = { action, campaign }
}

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
    subtitle="Página inicial da app. Só uma campanha está activa de cada vez; sem campanha, é mostrado o layout padrão."
    :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Campanhas' }]"
  >
    <template #actions>
      <button type="button" class="btn btn-primary" @click="createOpen = true">
        <Icon name="bx-plus" class="me-1" /> Nova campanha
      </button>
    </template>
  </PageTitle>
  <ErrorAlert v-if="activeError" :error="activeError" :on-retry="() => refetchActive()" />
  <div v-else-if="!activeLoading" class="card">
    <div class="card-body d-flex flex-wrap align-items-center justify-content-between gap-3">
      <div class="min-w-0">
        <template v-if="active">
          <div class="mb-1">
            <Badge :tone="startsLater(active) ? 'info' : 'success'">
              {{ startsLater(active) ? 'Publicada, ainda não começou' : 'Activa agora' }}
            </Badge>
          </div>
          <h4 class="mb-1">{{ active.name }}</h4>
          <div class="text-muted fs-13">
            {{ themeLabel(active.theme) }} · {{ formatDateTime(active.startsAt) }} até {{ formatDateTime(active.endsAt) }}
          </div>
        </template>
        <template v-else>
          <h4 class="mb-1">Nenhuma campanha activa</h4>
          <div class="text-muted fs-13">
            A app mostra o layout padrão{{ defaultLayout ? `: ${defaultLayout.name}` : '' }}.
          </div>
        </template>
      </div>
      <div v-if="active" class="d-flex gap-2">
        <RouterLink class="btn btn-light" :to="`/campaigns/${active.id}`">Ver campanha</RouterLink>
        <button type="button" class="btn btn-dark" @click="ask('archive', active)">
          <Icon name="bx-archive" class="me-1" /> Arquivar
        </button>
      </div>
    </div>
  </div>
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
            <th class="text-end">Acções</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in data?.items" :key="c.id" @click="router.push(`/campaigns/${c.id}`)">
            <td>
              <div class="fw-medium">
                <RouterLink class="text-dark" :to="`/campaigns/${c.id}`" @click.stop>{{ c.name }}</RouterLink>
              </div>
              <div class="text-muted fs-12">Actualizada {{ formatDateTime(c.updatedAt) }}</div>
            </td>
            <td>{{ themeLabel(c.theme) }}</td>
            <td>
              <CampaignStatus :value="c.status" />
              <div v-if="c.publishedAt" class="text-muted fs-12">Publicada {{ formatDateTime(c.publishedAt) }}</div>
            </td>
            <td class="fs-13 text-nowrap">
              <span v-if="c.isDefault" class="text-muted">Sem datas</span>
              <template v-else>
                <div>{{ formatDateTime(c.startsAt) }}</div>
                <div class="text-muted">até {{ formatDateTime(c.endsAt) }}</div>
              </template>
            </td>
            <td class="text-end text-nowrap">
              <button
                v-if="campaignActions(c).publish"
                type="button"
                class="btn btn-sm btn-soft-success me-1"
                @click.stop="ask('publish', c)"
              >
                {{ startsLater(c) ? 'Agendar' : 'Publicar' }}
              </button>
              <button
                v-if="campaignActions(c).archive"
                type="button"
                class="btn btn-sm btn-light me-1"
                @click.stop="ask('archive', c)"
              >
                Arquivar
              </button>
              <button
                v-if="campaignActions(c).reopen"
                type="button"
                class="btn btn-sm btn-soft-primary me-1"
                :disabled="reopen.isPending.value"
                @click.stop="reopen.mutate(c.id)"
              >
                Reutilizar
              </button>
              <CampaignRowMenu
                :name="c.name"
                :can-remove="campaignActions(c).remove"
                :duplicating="duplicate.isPending.value"
                @duplicate="duplicate.mutate(c.id)"
                @remove="ask('remove', c)"
              />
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
  <CampaignConfirmModal
    :action="confirm.action"
    :campaign="confirm.campaign"
    @close="ask(null, null)"
    @done="ask(null, null)"
  />
  <CreateCampaignModal
    v-if="createOpen"
    @close="createOpen = false"
    @created="(id) => router.push(`/campaigns/${id}`)"
  />
</template>
