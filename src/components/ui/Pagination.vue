<script setup>
import { computed } from 'vue'
import Icon from './Icon.vue'

const props = defineProps({
  page: { type: Number, required: true },
  totalPages: { type: Number, required: true },
  totalItems: { type: Number, default: undefined },
})

defineEmits(['change'])

const pages = computed(() => {
  const arr = []
  const start = Math.max(0, Math.min(props.page - 2, props.totalPages - 5))
  for (let i = start; i < Math.min(props.totalPages, start + 5); i++) arr.push(i)
  return arr
})
</script>

<template>
  <div
    v-if="totalPages > 1 || totalItems !== undefined"
    class="d-flex flex-wrap align-items-center justify-content-between gap-2 px-3 py-2 border-top"
  >
    <span class="text-muted fs-13">{{ totalItems !== undefined ? `${totalItems} registo(s)` : '' }}</span>
    <ul v-if="totalPages > 1" class="pagination pagination-sm mb-0">
      <li :class="`page-item${page === 0 ? ' disabled' : ''}`">
        <button type="button" class="page-link" aria-label="Anterior" @click="$emit('change', page - 1)">
          <Icon name="bx-chevron-left" />
        </button>
      </li>
      <li v-for="p in pages" :key="p" :class="`page-item${p === page ? ' active' : ''}`">
        <button type="button" class="page-link" @click="$emit('change', p)">
          {{ p + 1 }}
        </button>
      </li>
      <li :class="`page-item${page >= totalPages - 1 ? ' disabled' : ''}`">
        <button type="button" class="page-link" aria-label="Seguinte" @click="$emit('change', page + 1)">
          <Icon name="bx-chevron-right" />
        </button>
      </li>
    </ul>
  </div>
</template>
