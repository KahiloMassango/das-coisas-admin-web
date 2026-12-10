<script setup>
defineProps({
  small: { type: Boolean, default: false },
})
</script>

<template>
  <span
    :class="`spinner-border text-primary${small ? ' spinner-border-sm' : ''}`"
    role="status"
    aria-label="A carregar"
  />
</template>
