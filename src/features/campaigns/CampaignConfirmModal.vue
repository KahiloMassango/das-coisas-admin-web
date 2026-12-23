<script setup>
import { useQueryClient } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { campaignsApi } from '../../api/endpoints'
import { ConfirmModal } from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime } from '../../lib/format'
import { extractCampaignErrors, issueWhere, startsLater } from './campaignDetails'
import { usePublishedCampaigns } from './usePublishedCampaigns'

const props = defineProps({
  /** 'publish' | 'archive' | 'remove'; null keeps the dialog closed. */
  action: { type: String, default: null },
  campaign: { type: Object, default: null },
})

const emit = defineEmits(['close', 'done', 'invalid'])

const qc = useQueryClient()
const { active, defaultLayout } = usePublishedCampaigns()

const publish = useApiMutation((c) => campaignsApi.publish(c.id), {
  invalidate: [['campaigns'], ['campaign-resolve']],
  success: (c) =>
    c.status === 'SCHEDULED' ? `Campanha agendada para ${formatDateTime(c.startsAt)}.` : 'Campanha publicada.',
  onSuccess: () => emit('done', 'publish'),
  onError: (err) => {
    const issues = extractCampaignErrors(err)
    if (issues) emit('invalid', issues)
  },
})

const archive = useApiMutation((c) => campaignsApi.archive(c.id), {
  invalidate: [['campaigns'], ['campaign-resolve']],
  success: 'Campanha arquivada. Pode reutilizá-la quando quiser.',
  onSuccess: () => emit('done', 'archive'),
})

const remove = useApiMutation((c) => campaignsApi.remove(c.id), {
  success: 'Campanha eliminada.',
  onSuccess: () => {
    // Not the detail query: the editor may still be mounted and would refetch a campaign that no longer exists.
    void qc.invalidateQueries({ queryKey: ['campaigns', 'list'] })
    emit('done', 'remove')
  },
})

const mutations = { publish, archive, remove }
const mutation = computed(() => mutations[props.action] ?? null)
const later = ref(false)

watch(
  () => props.action,
  (action) => {
    if (!action) return
    mutations[action].reset()
    later.value = startsLater(props.campaign)
  },
)

const error = computed(() => mutation.value?.error.value ?? null)
const issues = computed(() => extractCampaignErrors(error.value))
const replaced = computed(() => {
  const current = props.campaign?.isDefault ? defaultLayout.value : active.value
  return current && current.id !== props.campaign?.id ? current : null
})

const view = computed(() => {
  if (props.action === 'archive') return { title: 'Arquivar campanha', tone: 'dark', label: 'Arquivar' }
  if (props.action === 'remove') return { title: 'Eliminar campanha', tone: 'danger', label: 'Eliminar' }
  return later.value
    ? { title: 'Agendar campanha', tone: 'success', label: 'Agendar' }
    : { title: 'Publicar campanha', tone: 'success', label: 'Publicar agora' }
})
</script>

<template>
  <ConfirmModal
    :open="!!action && !!campaign"
    :title="view.title"
    :tone="view.tone"
    :confirm-label="view.label"
    :pending="mutation?.isPending.value ?? false"
    :error="issues ? null : error"
    @close="$emit('close')"
    @confirm="mutation.mutate(campaign)"
  >
    <template #message>
      <template v-if="action === 'publish'">
        <p class="mb-2">
          <template v-if="campaign.isDefault">
            <strong>{{ campaign.name }}</strong> passa a ser o layout padrão, usado quando não há campanha activa.
          </template>
          <template v-else-if="later">
            <strong>{{ campaign.name }}</strong> entra em vigor a {{ formatDateTime(campaign.startsAt) }}, até
            {{ formatDateTime(campaign.endsAt) }}. Nessa altura substitui a campanha que estiver activa.
          </template>
          <template v-else>
            <strong>{{ campaign.name }}</strong> entra em vigor imediatamente, até
            {{ formatDateTime(campaign.endsAt) }}.
          </template>
        </p>
        <div v-if="replaced && !later" class="alert alert-warning py-2 mb-0">
          Substitui <strong>{{ replaced.name }}</strong>, que passa a arquivada. Pode reutilizá-la depois.
        </div>
      </template>
      <template v-else-if="action === 'archive'">
        <strong>{{ campaign.name }}</strong>
        {{
          campaign.status === 'SCHEDULED'
            ? 'deixa de estar agendada e não entrará em vigor.'
            : 'deixa de aparecer na app, que passa a mostrar o layout padrão.'
        }}
        Pode reutilizá-la depois.
      </template>
      <template v-else>
        <strong>{{ campaign.name }}</strong> será eliminada com as suas secções, banners e imagens enviadas que
        não sejam usadas noutro sítio. Esta acção não pode ser anulada.
      </template>
    </template>
    <div v-if="issues" class="alert alert-danger mb-0" role="alert">
      <strong>Corrija antes de publicar:</strong>
      <ul class="mb-0 mt-1 ps-3 fs-13">
        <li v-for="(issue, idx) in issues" :key="idx">
          {{ issue.message }}
          <span v-if="issueWhere(issue)" class="opacity-75">({{ issueWhere(issue) }})</span>
        </li>
      </ul>
    </div>
  </ConfirmModal>
</template>
