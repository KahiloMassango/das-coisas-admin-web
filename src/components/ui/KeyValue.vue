<script setup>
defineProps({
  items: { type: Array, default: () => [] },
})
</script>

<template>
  <dl class="row mb-0 kv-list">
    <div v-for="([k, v], i) in items" :key="i" class="col-12 d-flex justify-content-between gap-3 py-1 border-bottom border-dashed">
      <dt class="fw-normal text-muted mb-0">{{ k }}</dt>
      <dd class="mb-0 text-end text-dark">{{ v ?? '—' }}</dd>
    </div>
    <slot />
  </dl>
</template>
