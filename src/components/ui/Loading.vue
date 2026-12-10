<script setup>
import Spinner from './Spinner.vue'

defineProps({
  label: { type: String, default: 'A carregar…' },
})
</script>

<template>
  <div class="d-flex align-items-center justify-content-center gap-2 py-5 text-muted">
    <Spinner small /> {{ label }}
  </div>
</template>
