<script setup>
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { settlementsApi } from '../../api/endpoints'
import { ErrorAlert, Loading, Modal } from '../../components/ui'
import PayoutDetailBody from './PayoutDetailBody.vue'

const props = defineProps({
  payoutId: { type: String, required: true },
})

defineEmits(['close'])

const { data: payout, isLoading, error, refetch } = useQuery({
  queryKey: computed(() => ['settlements', 'payout', props.payoutId]),
  queryFn: () => settlementsApi.getPayout(props.payoutId),
})
</script>

<template>
  <Modal open size="lg" title="Detalhe do pagamento" @close="$emit('close')">
    <Loading v-if="isLoading" />
    <ErrorAlert v-else-if="error || !payout" :error="error" :on-retry="() => refetch()" />
    <PayoutDetailBody v-else :key="`${payout.id}:${payout.version}`" :payout="payout" @reload="refetch()" />
    <template #footer>
      <button type="button" class="btn btn-light" @click="$emit('close')">Fechar</button>
    </template>
  </Modal>
</template>
