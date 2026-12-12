<script setup>
import { RouterLink } from 'vue-router'
import Icon from './Icon.vue'

defineProps({
  icon: { type: String, required: true },
  label: { type: String, required: true },
  value: { type: [String, Number], default: undefined },
  tone: { type: String, default: 'primary' },
  to: { type: String, default: undefined },
  hint: { type: String, default: undefined },
})
</script>

<template>
  <component :is="to ? RouterLink : 'div'" :to="to" :class="to ? 'card text-decoration-none stat-tile h-100' : 'card h-100'">
    <div class="card-body">
      <div class="d-flex align-items-center justify-content-between gap-2">
        <div class="min-w-0">
          <p class="text-muted mb-1 text-truncate">{{ label }}</p>
          <h3 class="text-dark mb-0 text-nowrap">
            <slot name="value">{{ value }}</slot>
          </h3>
          <div v-if="hint || $slots.hint" class="fs-12 text-muted mt-1">
            <slot name="hint">{{ hint }}</slot>
          </div>
        </div>
        <div :class="`avatar-md bg-${tone} bg-opacity-10 rounded flex-shrink-0`">
          <Icon :name="icon" :class="`avatar-title fs-32 text-${tone}`" class="d-flex align-items-center justify-content-center" />
        </div>
      </div>
    </div>
  </component>
</template>
