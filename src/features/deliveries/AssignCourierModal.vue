<script setup>
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { couriersApi, deliveriesApi } from '../../api/endpoints'
import { Empty, ErrorAlert, Modal, SearchInput, Spinner } from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import { useToast } from '../../components/ui/toast'
import { formatDateTime, fullName } from '../../lib/format'
import { useDebounced } from '../../lib/hooks'
import { vehicleLabel } from '../../lib/labels'

const props = defineProps({
  delivery: { type: Object, required: true },
})

const emit = defineEmits(['close'])

const toast = useToast()
const search = ref('')
const q = useDebounced(search)
const selected = ref(null)

const {
  data: couriers,
  isLoading,
  error,
} = useQuery({
  queryKey: computed(() => ['couriers', 'list', { status: 'ACTIVE', availability: 'ON_DUTY', q: q.value, size: 50 }]),
  queryFn: () => couriersApi.list({ status: 'ACTIVE', availability: 'ON_DUTY', q: q.value || undefined, size: 50 }),
})

const mutation = useApiMutation((courierId) => deliveriesApi.assign(props.delivery.id, courierId), {
  invalidate: [['deliveries'], ['couriers'], ['orders']],
  onSuccess: (res) => {
    if (res.warnings.includes('COURIER_MAX_ACTIVE_EXCEEDED')) {
      toast.push('Estafeta atribuído. Atenção: ultrapassou o limite de entregas activas.', 'warning')
    } else {
      toast.push('Estafeta atribuído.')
    }
    emit('close')
  },
})
</script>

<template>
  <Modal open size="lg" :title="`Atribuir estafeta — ${delivery.subOrderNumber}`" @close="$emit('close')">
    <p class="text-muted fs-13">
      Apenas estafetas activos e em serviço. O limite de entregas activas é ignorado pelo administrador (fica registado um aviso).
    </p>
    <ErrorAlert v-if="mutation.error.value !== null && mutation.error.value !== undefined" :error="mutation.error.value" />
    <div class="mb-2">
      <SearchInput v-model="search" placeholder="Nome ou telefone…" />
    </div>
    <div v-if="isLoading" class="py-4 text-center">
      <Spinner />
    </div>
    <ErrorAlert v-else-if="error" :error="error" />
    <Empty v-else-if="couriers?.items.length === 0" icon="bx-cycling" title="Nenhum estafeta em serviço" />
    <div v-else class="list-group">
      <button
        v-for="c in couriers?.items"
        :key="c.id"
        type="button"
        :class="`list-group-item list-group-item-action d-flex justify-content-between align-items-center${selected?.id === c.id ? ' active' : ''}`"
        @click="selected = c"
      >
        <span>
          <span class="fw-medium">{{ fullName(c.firstName, c.lastName) }}</span>
          <span class="d-block fs-12 opacity-75">
            {{ c.phoneNumber }} · {{ vehicleLabel(c.vehicleType) }}
          </span>
        </span>
        <span class="fs-12 opacity-75">Visto {{ formatDateTime(c.lastLocationAt) }}</span>
      </button>
    </div>
    <template #footer>
      <button type="button" class="btn btn-light" @click="$emit('close')">Cancelar</button>
      <button
        type="button"
        class="btn btn-primary"
        :disabled="!selected || mutation.isPending.value"
        @click="selected && mutation.mutate(selected.id)"
      >
        <span v-if="mutation.isPending.value" class="spinner-border spinner-border-sm me-1" />
        Atribuir {{ selected ? `a ${selected.firstName}` : '' }}
      </button>
    </template>
  </Modal>
</template>
