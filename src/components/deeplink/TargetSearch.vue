<script setup>
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useDebounced } from '../../lib/hooks'
import { ErrorAlert, Icon, SearchInput, Spinner } from '../ui'
import { TARGETS } from './targets'

const props = defineProps({
  type: { type: String, required: true },
  icon: { type: String, required: true },
})

defineEmits(['select'])

const target = computed(() => TARGETS[props.type])
const text = ref('')
const q = useDebounced(() => text.value.trim(), 300)
const enabled = computed(() => q.value.length >= target.value.minChars)

const { data, isFetching, error, refetch } = useQuery({
  queryKey: computed(() => ['deep-link-targets', props.type, 'search', q.value]),
  queryFn: () => target.value.search(q.value),
  enabled,
  placeholderData: keepPreviousData,
  retry: false,
})
</script>

<template>
  <div>
    <!-- Enter must not submit the surrounding form. -->
    <SearchInput v-model="text" :placeholder="target.placeholder" :aria-label="target.placeholder" @keydown.enter.prevent />
    <div v-if="!enabled" class="form-text">Escreva pelo menos {{ target.minChars }} letras.</div>
    <ErrorAlert v-else-if="error" class="mt-2" :error="error" :on-retry="() => refetch()" />
    <div v-else-if="!data" class="text-center py-2"><Spinner small /></div>
    <div v-else-if="data.length === 0" class="form-text">Sem resultados{{ q ? ` para “${q}”` : '' }}.</div>
    <div v-else :class="['list-group mt-2 target-results', { 'opacity-50': isFetching }]">
      <button
        v-for="item in data"
        :key="item.id"
        type="button"
        class="list-group-item list-group-item-action d-flex align-items-center gap-2 py-2"
        @click="$emit('select', item.id)"
      >
        <img v-if="item.image" :src="item.image" alt="" class="target-thumb" loading="lazy" />
        <span v-else class="target-thumb"><Icon :name="icon" /></span>
        <span class="min-w-0">
          <span class="d-block text-truncate">{{ item.title }}</span>
          <span v-if="item.subtitle" class="d-block text-truncate text-muted fs-12">{{ item.subtitle }}</span>
        </span>
      </button>
    </div>
  </div>
</template>
