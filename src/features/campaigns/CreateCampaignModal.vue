<script setup>
import { campaignsApi } from '../../api/endpoints'
import { Modal } from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import CampaignDetailsFields from './CampaignDetailsFields.vue'
import { detailsFrom, detailsProblems, detailsToRequest, useDetailsState } from './campaignDetails'

const emit = defineEmits(['close', 'created'])

const { value, touched } = useDetailsState(detailsFrom(null))

const mutation = useApiMutation(campaignsApi.create, {
  invalidate: [['campaigns']],
  success: 'Rascunho criado. Adicione secções e banners.',
  onSuccess: (c) => emit('created', c.id),
})

function onSubmit() {
  touched.value = true
  if (Object.keys(detailsProblems(value.value)).length === 0) {
    mutation.mutate(detailsToRequest(value.value))
  }
}
</script>

<template>
  <Modal open size="lg" title="Nova campanha" :on-submit="onSubmit" @close="$emit('close')">
    <CampaignDetailsFields v-model="value" :touched="touched" :error="mutation.error.value" />
    <template #footer>
      <button type="button" class="btn btn-light" @click="$emit('close')">Cancelar</button>
      <button type="submit" class="btn btn-primary" :disabled="mutation.isPending.value">Criar rascunho</button>
    </template>
  </Modal>
</template>
