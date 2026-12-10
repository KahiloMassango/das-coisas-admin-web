<script setup>
import Icon from './Icon.vue'

defineProps({
  icon: { type: String, default: 'bx-package' },
  title: { type: String, default: 'Sem resultados' },
})
</script>

<template>
  <div class="text-center py-5 text-muted">
    <Icon :name="icon" class="fs-1 d-block mb-2 opacity-50" />
    <div class="fw-medium">{{ title }}</div>
    <div v-if="$slots.default" class="fs-13 mt-1">
      <slot />
    </div>
  </div>
</template>
