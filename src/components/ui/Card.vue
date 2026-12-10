<script setup>
defineProps({
  title: { type: String, default: undefined },
  bodyClassName: { type: String, default: '' },
  noBody: { type: Boolean, default: false },
  className: { type: String, default: '' },
})
</script>

<template>
  <div :class="`card ${className}`.trim()">
    <div v-if="title || $slots.title || $slots.actions" class="card-header d-flex flex-wrap align-items-center justify-content-between gap-2">
      <h4 v-if="title || $slots.title" class="card-title mb-0">
        <slot name="title">{{ title }}</slot>
      </h4>
      <div v-if="$slots.actions" class="d-flex flex-wrap gap-2">
        <slot name="actions" />
      </div>
    </div>
    <slot v-if="noBody" />
    <div v-else :class="`card-body ${bodyClassName}`.trim()">
      <slot />
    </div>
  </div>
</template>
