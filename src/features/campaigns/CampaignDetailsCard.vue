<script setup>
import { useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { ApiError } from '../../api/client'
import { campaignsApi } from '../../api/endpoints'
import { Card, ConflictBanner } from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, shortId } from '../../lib/format'
import CampaignDetailsFields from './CampaignDetailsFields.vue'
import { detailsFrom, detailsProblems, detailsToRequest, extractCampaignErrors } from './campaignDetails'

const props = defineProps({
  campaign: { type: Object, required: true },
  editable: { type: Boolean, required: true },
})

const emit = defineEmits(['reload', 'live-errors'])

const qc = useQueryClient()
const value = ref(detailsFrom(props.campaign))
const touched = ref(false)
const original = JSON.stringify(detailsFrom(props.campaign))
const dirty = computed(() => JSON.stringify(value.value) !== original)

const save = useApiMutation(
  () => campaignsApi.update(props.campaign.id, { ...detailsToRequest(value.value), version: props.campaign.version }),
  {
    invalidate: computed(() => [['campaigns'], ['campaign-resolve', props.campaign.id]]).value,
    refreshOnConflict: false,
    success: 'Detalhes guardados.',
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

function onSave() {
  touched.value = true
  if (Object.keys(detailsProblems(value.value)).length === 0) save.mutate(undefined)
}

function onReload() {
  save.reset()
  emit('reload')
}
</script>

<template>
  <Card title="Detalhes">
    <template v-if="editable" #actions>
      <button
        type="button"
        class="btn btn-sm btn-primary"
        :disabled="!dirty || save.isPending.value"
        @click="onSave"
      >
        <span v-if="save.isPending.value" class="spinner-border spinner-border-sm me-1" />
        Guardar detalhes
      </button>
    </template>
    <ConflictBanner :error="save.error.value" :on-reload="onReload" />
    <CampaignDetailsFields
      v-model="value"
      :touched="touched"
      :error="isInvalidError || isConflictError ? null : save.error.value"
      :disabled="!editable"
    />
    <div class="text-muted fs-12 mt-3">
      Criada {{ formatDateTime(campaign.createdAt) }} · actualizada {{ formatDateTime(campaign.updatedAt) }}
      {{ campaign.updatedById ? ` por ${shortId(campaign.updatedById)}` : '' }}
      {{ campaign.publishedAt ? ` · publicada ${formatDateTime(campaign.publishedAt)}` : '' }}
    </div>
  </Card>
</template>
