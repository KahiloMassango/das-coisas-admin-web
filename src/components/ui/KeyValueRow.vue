<script setup>
defineProps({
  label: { type: String, default: undefined },
  value: { type: [String, Number], default: undefined },
})
</script>

<template>
  <div class="col-12 d-flex justify-content-between gap-3 py-1 border-bottom border-dashed">
    <dt class="fw-normal text-muted mb-0">
      <slot name="label">{{ label }}</slot>
    </dt>
    <dd class="mb-0 text-end text-dark">
      <slot>{{ value ?? '—' }}</slot>
    </dd>
  </div>
</template>
