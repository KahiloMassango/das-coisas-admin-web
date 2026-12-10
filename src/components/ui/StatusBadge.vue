<script setup>
import { computed } from 'vue'
import { statusLabel } from '../../lib/labels'
import Badge from './Badge.vue'

const props = defineProps({
  kind: { type: String, required: true },
  value: { type: [String, Boolean], default: null },
})

const resolved = computed(() => statusLabel(props.kind, props.value))
</script>

<template>
  <Badge :tone="resolved[1]">{{ resolved[0] }}</Badge>
</template>
