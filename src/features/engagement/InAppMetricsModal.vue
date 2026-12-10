<script setup>
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { inAppMessagesApi } from '../../api/endpoints'
import { ErrorAlert, Loading, Modal, StatTile } from '../../components/ui'
import { formatPercent } from '../../lib/format'

const props = defineProps({
  message: { type: Object, required: true },
})

defineEmits(['close'])

const { data: metrics, isLoading, error, refetch } = useQuery({
  queryKey: computed(() => ['in-app-messages', 'metrics', props.message.id]),
  queryFn: () => inAppMessagesApi.metrics(props.message.id),
})

const ctr = computed(() =>
  metrics.value && metrics.value.totalImpressions > 0
    ? metrics.value.totalClicks / metrics.value.totalImpressions
    : 0,
)
</script>

<template>
  <Modal open size="lg" :title="`Métricas — ${message.title}`" @close="$emit('close')">
    <Loading v-if="isLoading" />
    <ErrorAlert v-else-if="error || !metrics" :error="error" :on-retry="() => refetch()" />
    <div v-else class="row g-3">
      <div class="col-sm-6 col-md-4">
        <StatTile icon="bx-user" label="Utilizadores alcançados" :value="metrics.uniqueUsersReached" tone="primary" />
      </div>
      <div class="col-sm-6 col-md-4">
        <StatTile icon="bx-show" label="Impressões totais" :value="metrics.totalImpressions" tone="info" />
      </div>
      <div class="col-sm-6 col-md-4">
        <StatTile
          icon="bx-pointer"
          label="Cliques"
          :value="metrics.totalClicks"
          tone="success"
          :hint="`CTR: ${formatPercent(ctr, 1)}`"
        />
      </div>
      <div class="col-sm-6 col-md-4">
        <StatTile icon="bx-x" label="Dispensadas" :value="metrics.totalDismissals" tone="secondary" />
      </div>
      <div class="col-sm-6 col-md-4">
        <StatTile icon="bx-trending-up" label="Taxa de clique (CTR)" :value="formatPercent(ctr, 2)" tone="warning" />
      </div>
    </div>
    <template #footer>
      <button type="button" class="btn btn-light" @click="$emit('close')">Fechar</button>
    </template>
  </Modal>
</template>
