<script setup>
import { useQueryClient } from '@tanstack/vue-query'
import { computed } from 'vue'
import { ApiError } from '../../api/client'
import { campaignsApi } from '../../api/endpoints'
import { ConflictBanner } from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import SectionsEditor from './SectionsEditor.vue'
import { extractCampaignErrors } from './campaignDetails'

const props = defineProps({
  campaign: { type: Object, required: true },
  editable: { type: Boolean, required: true },
})

const emit = defineEmits(['reload', 'live-errors'])

const qc = useQueryClient()

const save = useApiMutation(
  (sections) => campaignsApi.replaceSections(props.campaign.id, sections, props.campaign.version),
  {
    invalidate: [
      ['campaigns', 'detail', props.campaign.id],
      ['campaign-resolve', props.campaign.id],
    ],
    refreshOnConflict: false,
    success: 'Secções guardadas.',
    onSuccess: (updated) => {
      emit('live-errors', null)
      qc.setQueryData(['campaigns', 'detail', props.campaign.id], updated)
    },
    onError: (err) => {
      const issues = extractCampaignErrors(err)
      if (issues) emit('live-errors', issues)
    },
  },
)

const isInvalidError = computed(() => save.error.value instanceof ApiError && save.error.value.code === 'CAMPAIGN_INVALID')
const isConflictError = computed(
  () => save.error.value instanceof ApiError && save.error.value.code === 'CONCURRENT_MODIFICATION',
)

function onReload() {
  save.reset()
  emit('reload')
}
</script>

<template>
  <ConflictBanner :error="save.error.value" :on-reload="onReload" />
  <SectionsEditor
    :key="`${campaign.version}:${JSON.stringify(campaign.sections)}`"
    :sections="campaign.sections"
    :editable="editable"
    :pending="save.isPending.value"
    :error="isInvalidError || isConflictError ? null : save.error.value"
    @save="(s) => save.mutate(s)"
  />
</template>
