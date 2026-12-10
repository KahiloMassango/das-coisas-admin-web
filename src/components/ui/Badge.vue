<script setup>
defineProps({
  tone: { type: String, required: true },
  className: { type: String, default: '' },
})
</script>

<template>
  <span :class="`badge badge-soft-${tone} px-2 py-1 fs-12 ${className}`.trim()">
    <slot />
  </span>
</template>
