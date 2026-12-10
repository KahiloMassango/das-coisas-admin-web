<script setup>
defineProps({
  title: { type: String, required: true },
  subtitle: { type: String, default: undefined },
  crumbs: { type: Array, default: undefined },
})
</script>

<template>
  <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
    <div>
      <nav v-if="crumbs && crumbs.length > 0" aria-label="breadcrumb">
        <ol class="breadcrumb mb-1 fs-13">
          <li v-for="(c, i) in crumbs" :key="i" :class="`breadcrumb-item${c.to ? '' : ' active'}`">
            <RouterLink v-if="c.to" :to="c.to">{{ c.label }}</RouterLink>
            <template v-else>{{ c.label }}</template>
          </li>
        </ol>
      </nav>
      <h4 class="mb-0 fw-semibold text-dark">{{ title }}</h4>
      <div v-if="subtitle || $slots.subtitle" class="text-muted fs-13 mt-1">
        <slot name="subtitle">{{ subtitle }}</slot>
      </div>
    </div>
    <div v-if="$slots.actions" class="d-flex flex-wrap gap-2">
      <slot name="actions" />
    </div>
  </div>
</template>
