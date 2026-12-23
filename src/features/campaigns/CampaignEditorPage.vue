<script setup>
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { campaignsApi } from '../../api/endpoints'
import { Badge, Card, ErrorAlert, Icon, Loading, PageTitle, Spinner, StatusBadge } from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, shortId } from '../../lib/format'
import { themeLabel } from '../../lib/labels'
import CampaignBannersTab from './CampaignBannersTab.vue'
import CampaignConfirmModal from './CampaignConfirmModal.vue'
import CampaignDetailsCard from './CampaignDetailsCard.vue'
import CampaignExperimentCard from './CampaignExperimentCard.vue'
import CampaignPreviewCard from './CampaignPreviewCard.vue'
import CampaignSectionsTab from './CampaignSectionsTab.vue'
import ExperimentResultsCard from './ExperimentResultsCard.vue'
import { campaignActions, detailsFrom, hasEnded, issueWhere, startsLater } from './campaignDetails'

const route = useRoute()
const router = useRouter()
const id = computed(() => String(route.params.id ?? ''))
const openedAt = Date.now()

const validation = ref(null)
const liveErrors = ref(null)
const confirmState = ref(null)
const sectionsTab = ref(null)
const sectionTypes = ref([])

const { data: campaign, isLoading, error, refetch } = useQuery({
  queryKey: computed(() => ['campaigns', 'detail', id.value]),
  queryFn: () => campaignsApi.get(id.value),
})

const validate = useApiMutation(() => campaignsApi.validate(id.value), {
  onSuccess: (res) => {
    validation.value = res
  },
  toastErrors: true,
})

const reopen = useApiMutation(() => campaignsApi.reopen(id.value), {
  invalidate: [['campaigns']],
  success: 'Campanha reaberta como rascunho. Defina as novas datas e publique.',
  toastErrors: true,
})

const duplicate = useApiMutation(() => campaignsApi.duplicate(id.value), {
  invalidate: [['campaigns']],
  success: 'Duplicada como novo rascunho.',
  toastErrors: true,
  onSuccess: (c) => router.push(`/campaigns/${c.id}`),
})

const editable = computed(() => campaign.value?.status !== 'ARCHIVED')
const actions = computed(() => (campaign.value ? campaignActions(campaign.value) : {}))
const scheduled = computed(() => !!campaign.value && startsLater(campaign.value, openedAt))
const ended = computed(() => !!campaign.value && hasEnded(campaign.value, openedAt))

function onDone(type) {
  confirmState.value = null
  validation.value = null
  if (type === 'remove') router.replace('/campaigns')
}

const validationOk = computed(() => (validation.value?.errors.length ?? 0) === 0)
const validationItems = computed(() => {
  if (!validation.value) return []
  return [
    ...validation.value.errors.map((i) => ({ tone: 'danger', issue: i })),
    ...validation.value.warnings.map((i) => ({ tone: 'warning', issue: i })),
  ]
})
</script>

<template>
  <Loading v-if="isLoading" />
  <ErrorAlert v-else-if="error || !campaign" :error="error" :on-retry="() => refetch()" />
  <template v-else>
    <PageTitle
      :title="campaign.name"
      :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Campanhas', to: '/campaigns' }, { label: campaign.name }]"
    >
      <template #subtitle>
        <span class="d-inline-flex flex-wrap gap-2 align-items-center">
          <StatusBadge kind="campaign" :value="campaign.status" />
          <Badge v-if="campaign.isDefault" tone="primary">layout padrão</Badge>
          <span>{{ themeLabel(campaign.theme) }}</span>
          <span>· layout v{{ campaign.layoutVersion }}</span>
          <span>· v{{ campaign.version }}</span>
          <span>
            · actualizada em {{ formatDateTime(campaign.updatedAt) }}
            {{ campaign.updatedById ? ` por ${shortId(campaign.updatedById)}` : '' }}
          </span>
        </span>
      </template>
      <template #actions>
        <button
          type="button"
          class="btn btn-light"
          :disabled="duplicate.isPending.value"
          @click="duplicate.mutate(undefined)"
        >
          <Icon name="bx-duplicate" class="me-1" /> Duplicar
        </button>
        <button
          v-if="actions.remove"
          type="button"
          class="btn btn-soft-danger"
          @click="confirmState = 'remove'"
        >
          <Icon name="bx-trash" class="me-1" /> Eliminar
        </button>
        <button v-if="actions.archive" type="button" class="btn btn-dark" @click="confirmState = 'archive'">
          <Icon name="bx-archive" class="me-1" /> Arquivar
        </button>
        <button
          v-if="actions.reopen"
          type="button"
          class="btn btn-primary"
          :disabled="reopen.isPending.value"
          @click="reopen.mutate(undefined)"
        >
          <Spinner v-if="reopen.isPending.value" small />
          <Icon v-else name="bx-revision" class="me-1" />
          Reutilizar
        </button>
        <button
          v-if="editable"
          type="button"
          class="btn btn-soft-primary"
          :disabled="validate.isPending.value"
          @click="validate.mutate(undefined)"
        >
          <Spinner v-if="validate.isPending.value" small />
          <Icon v-else name="bx-check-circle" class="me-1" />
          Validar
        </button>
        <button
          v-if="actions.publish"
          type="button"
          class="btn btn-success"
          :disabled="ended"
          :title="ended ? 'Defina e guarde novas datas antes de publicar' : undefined"
          @click="confirmState = 'publish'"
        >
          <Icon name="bx-send" class="me-1" /> {{ scheduled ? 'Agendar' : 'Publicar' }}
        </button>
      </template>
    </PageTitle>

    <div v-if="campaign.status === 'PUBLISHED'" class="alert alert-warning">
      <Icon name="bx-error" class="me-1" />
      A editar o layout activo em produção. As alterações serão publicadas imediatamente após validação.
    </div>
    <div v-if="campaign.status === 'SCHEDULED'" class="alert alert-info">
      <Icon name="bx-time-five" class="me-1" />
      A editar uma campanha agendada. As alterações são validadas antes de serem guardadas.
    </div>
    <div v-if="campaign.status === 'ARCHIVED'" class="alert alert-secondary">
      <Icon name="bx-lock-alt" class="me-1" />
      Campanhas arquivadas não são editáveis. Escolha “Reutilizar” para voltar a editar e publicar esta campanha.
    </div>
    <div v-if="campaign.status === 'DRAFT' && ended" class="alert alert-info">
      <Icon name="bx-calendar" class="me-1" />
      As datas desta campanha já passaram. Defina o novo início e fim, guarde os detalhes e publique.
    </div>

    <div class="row">
      <div class="col-xxl-7">
        <CampaignDetailsCard
          :key="`${campaign.id}:${campaign.status}:${JSON.stringify(detailsFrom(campaign))}`"
          :campaign="campaign"
          :editable="editable"
          @reload="refetch()"
          @live-errors="liveErrors = $event"
        />
        <div v-if="liveErrors && liveErrors.length > 0" class="alert alert-danger mb-3" role="alert">
          <div class="d-flex align-items-center justify-content-between mb-2">
            <strong>
              <Icon name="bx-error-circle" class="me-1" />
              Edição rejeitada pela validação ({{ liveErrors.length }} erro(s)):
            </strong>
            <button type="button" class="btn-close" aria-label="Fechar" @click="liveErrors = null" />
          </div>
          <ul class="mb-0 ps-3 fs-13">
            <li v-for="(issue, idx) in liveErrors" :key="idx">
              <span class="fw-medium">{{ issue.message }}</span>
              <span v-if="issueWhere(issue)" class="text-muted ms-1 fs-12">({{ issueWhere(issue) }})</span>
            </li>
          </ul>
        </div>
        <CampaignExperimentCard
          :key="`experiment:${campaign.id}:${campaign.status}:${campaign.variantBPercent}`"
          :campaign="campaign"
          :editable="editable"
          @reload="refetch()"
        />
        <CampaignSectionsTab
          ref="sectionsTab"
          :key="`sections:${campaign.id}`"
          :campaign="campaign"
          :editable="editable"
          @reload="refetch()"
          @types-change="sectionTypes = $event"
          @live-errors="liveErrors = $event"
        />
        <CampaignBannersTab
          :key="`banners:${campaign.id}`"
          :campaign="campaign"
          :editable="editable"
          :section-types="sectionTypes"
          @add-section="sectionsTab?.addSection('CAMPAIGN_BANNER')"
          @reload="refetch()"
          @live-errors="liveErrors = $event"
        />
      </div>
      <div class="col-xxl-5">
        <Card v-if="validation">
          <template #title>
            <span :class="validationOk ? 'text-success' : 'text-danger'">
              <Icon :name="validationOk ? 'bx-check-circle' : 'bx-error-circle'" class="me-1" />
              {{ validationOk ? 'Pronta a publicar' : `${validation.errors.length} erro(s) bloqueiam a publicação` }}
            </span>
          </template>
          <template #actions>
            <button type="button" class="btn-close" aria-label="Fechar" @click="validation = null" />
          </template>
          <p v-if="validation.errors.length === 0 && validation.warnings.length === 0" class="mb-0 text-muted">
            Sem erros nem avisos.
          </p>
          <div v-for="(item, idx) in validationItems" :key="idx" :class="`alert alert-${item.tone} py-2 mb-2 fs-13`">
            <div class="fw-medium">{{ item.issue.message }}</div>
            <div v-if="issueWhere(item.issue)" class="fs-12 opacity-75">{{ issueWhere(item.issue) }}</div>
          </div>
        </Card>
        <ExperimentResultsCard v-if="campaign.experimentStartedAt" :campaign="campaign" />
        <CampaignPreviewCard :campaign="campaign" />
      </div>
    </div>

    <CampaignConfirmModal
      :action="confirmState"
      :campaign="campaign"
      @close="confirmState = null"
      @done="onDone"
      @invalid="validation = { errors: $event, warnings: [] }"
    />
  </template>
</template>
