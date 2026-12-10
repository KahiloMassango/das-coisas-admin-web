<script setup>
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '../../api/client'
import { campaignsApi } from '../../api/endpoints'
import { Badge, Card, ConfirmModal, ErrorAlert, Icon, Loading, PageTitle, Spinner, StatusBadge } from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, shortId } from '../../lib/format'
import { themeLabel } from '../../lib/labels'
import CampaignBannersTab from './CampaignBannersTab.vue'
import CampaignDetailsCard from './CampaignDetailsCard.vue'
import CampaignPreviewCard from './CampaignPreviewCard.vue'
import CampaignSectionsTab from './CampaignSectionsTab.vue'
import { issueWhere } from './campaignDetails'

const route = useRoute()
const router = useRouter()
const id = computed(() => String(route.params.id ?? ''))
const openedAt = Date.now()

const validation = ref(null)
const liveErrors = ref(null)
const confirmState = ref(null)

const { data: campaign, isLoading, error, refetch } = useQuery({
  queryKey: computed(() => ['campaigns', 'detail', id.value]),
  queryFn: () => campaignsApi.get(id.value),
})

const invalidateKeys = computed(() => [['campaigns'], ['campaign-resolve', id.value]])

const validate = useApiMutation(() => campaignsApi.validate(id.value), {
  onSuccess: (res) => {
    validation.value = res
  },
  toastErrors: true,
})

const publish = useApiMutation(() => campaignsApi.publish(id.value), {
  invalidate: invalidateKeys.value,
  // 409 CAMPAIGN_INVALID carries details.errors: show them in the validation card.
  onError: (err) => {
    if (err instanceof ApiError && err.code === 'CAMPAIGN_INVALID' && Array.isArray(err.details.errors)) {
      validation.value = { errors: err.details.errors, warnings: [] }
      confirmState.value = null
    }
  },
  success: (c) =>
    c.status === 'SCHEDULED' ? `Campanha agendada para ${formatDateTime(c.startsAt)}.` : 'Campanha publicada.',
  onSuccess: () => {
    confirmState.value = null
    validation.value = null
  },
})

const archive = useApiMutation(() => campaignsApi.archive(id.value), {
  invalidate: invalidateKeys.value,
  success: 'Campanha arquivada.',
  onSuccess: () => {
    confirmState.value = null
  },
})

const duplicate = useApiMutation(() => campaignsApi.duplicate(id.value), {
  invalidate: [['campaigns']],
  success: 'Duplicada como novo rascunho.',
  toastErrors: true,
  onSuccess: (c) => router.push(`/campaigns/${c.id}`),
})

const editable = computed(() => campaign.value?.status !== 'ARCHIVED')
const isDraft = computed(() => campaign.value?.status === 'DRAFT')
const scheduled = computed(
  () => !campaign.value?.isDefault && !!campaign.value?.startsAt && new Date(campaign.value.startsAt).getTime() > openedAt,
)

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
          v-if="campaign.status === 'PUBLISHED' || campaign.status === 'SCHEDULED'"
          type="button"
          class="btn btn-dark"
          @click="
            () => {
              archive.reset()
              confirmState = 'archive'
            }
          "
        >
          <Icon name="bx-archive" class="me-1" /> Arquivar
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
          v-if="isDraft"
          type="button"
          class="btn btn-success"
          @click="
            () => {
              publish.reset()
              confirmState = 'publish'
            }
          "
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
      Campanhas arquivadas não são editáveis. Para alterar esta campanha, duplique-a como novo rascunho.
    </div>

    <div class="row">
      <div class="col-xxl-7">
        <CampaignDetailsCard
          :key="`${campaign.version}:${campaign.updatedAt}`"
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
              <span v-if="issue.code || issueWhere(issue)" class="text-muted ms-1 fs-12">
                ({{ [issue.code, issueWhere(issue)].filter(Boolean).join(' · ') }})
              </span>
            </li>
          </ul>
        </div>
        <CampaignSectionsTab
          :campaign="campaign"
          :editable="editable"
          @reload="refetch()"
          @live-errors="liveErrors = $event"
        />
        <CampaignBannersTab
          :campaign="campaign"
          :editable="editable"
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
            <div class="fs-12 opacity-75">
              {{ item.issue.code }}{{ issueWhere(item.issue) ? ` · ${issueWhere(item.issue)}` : '' }}
            </div>
          </div>
        </Card>
        <CampaignPreviewCard :campaign="campaign" />
      </div>
    </div>

    <ConfirmModal
      :open="confirmState === 'publish'"
      :title="scheduled ? 'Agendar campanha' : 'Publicar campanha'"
      tone="success"
      :confirm-label="scheduled ? 'Agendar' : 'Publicar agora'"
      :pending="publish.isPending.value"
      :error="
        publish.error.value instanceof ApiError && publish.error.value.code === 'CAMPAIGN_INVALID'
          ? null
          : publish.error.value
      "
      @close="confirmState = null"
      @confirm="publish.mutate(undefined)"
    >
      <template #message>
        {{
          campaign.isDefault
            ? 'Este layout passa a ser o padrão e substitui o layout padrão publicado.'
            : scheduled
              ? `A campanha fica agendada e entra em vigor a ${formatDateTime(campaign.startsAt)} (até ${formatDateTime(campaign.endsAt)}).`
              : `A campanha entra em vigor imediatamente, até ${formatDateTime(campaign.endsAt)}.`
        }}
        A página inicial da Store App muda sem actualização da app. A publicação é bloqueada se a validação tiver erros.
      </template>
    </ConfirmModal>
    <ConfirmModal
      :open="confirmState === 'archive'"
      title="Arquivar campanha"
      tone="dark"
      confirm-label="Arquivar"
      message="A campanha deixa de ser servida. Campanhas arquivadas não podem ser editadas (apenas duplicadas)."
      :pending="archive.isPending.value"
      :error="archive.error.value"
      @close="confirmState = null"
      @confirm="archive.mutate(undefined)"
    />
  </template>
</template>
