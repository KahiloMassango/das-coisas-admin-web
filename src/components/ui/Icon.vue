<script setup>
import { computed } from 'vue'

const props = defineProps({
  name: { type: String, required: true },
  className: { type: String, default: '' },
})

const iconClass = computed(() => {
  const set = props.name.startsWith('bxs-') || props.name.startsWith('bx-') ? 'bx' : ''
  return `${set} ${props.name} ${props.className}`.trim()
})
</script>

<template>
  <i :class="iconClass" aria-hidden="true" />
</template>
