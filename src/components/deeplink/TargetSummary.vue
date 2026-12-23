<script setup>
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { ApiError } from '../../api/client'
import { Icon } from '../ui'
import { TARGETS } from './targets'

const props = defineProps({
  type: { type: String, required: true },
  id: { type: String, required: true },
  icon: { type: String, required: true },
  disabled: { type: Boolean, default: false },
})

defineEmits(['change'])

const { data, isLoading, error } = useQuery({
  queryKey: computed(() => ['deep-link-targets', props.type, 'item', props.id]),
  queryFn: () => TARGETS[props.type].get(props.id),
  retry: false,
})

// 400: the stored value is not a valid id.
const missing = computed(
  () => data.value === null || (error.value instanceof ApiError && [400, 404].includes(error.value.status)),
)
const title = computed(() => {
  if (isLoading.value) return 'A carregar…'
  if (missing.value) return 'Destino não encontrado'
  return data.value?.title ?? 'Não foi possível carregar o nome'
})
const warning = computed(() => missing.value || data.value?.isActive === false)
</script>

<template>
  <div>
    <div class="d-flex align-items-center gap-2 border rounded p-2">
      <img v-if="data?.image" :src="data.image" alt="" class="target-thumb" />
      <span v-else class="target-thumb"><Icon :name="icon" /></span>
      <span class="min-w-0 flex-grow-1">
        <span class="d-block text-truncate fw-medium">{{ title }}</span>
        <span v-if="data?.subtitle" class="d-block text-truncate text-muted fs-12">{{ data.subtitle }}</span>
      </span>
      <button v-if="!disabled" type="button" class="btn btn-sm btn-light" @click="$emit('change')">Alterar</button>
    </div>
    <div v-if="warning" class="text-warning fs-12 mt-1">
      <Icon name="bx-error" /> {{ TARGETS[type].inactiveNote }}
    </div>
  </div>
</template>
