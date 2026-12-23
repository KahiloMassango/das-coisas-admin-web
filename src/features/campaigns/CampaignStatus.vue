<script setup>
import { computed } from 'vue'
import { statusLabel } from '../../lib/labels'

const props = defineProps({
  value: { type: String, required: true },
})

const label = computed(() => statusLabel('campaign', props.value)[0])
</script>

<template>
  <span :class="`campaign-status is-${value.toLowerCase()} ${value === 'ARCHIVED' ? 'text-muted' : 'text-dark'}`">{{ label }}</span>
</template>
