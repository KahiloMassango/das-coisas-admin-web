<script setup>
import { computed } from 'vue'

const props = defineProps({
  data: { type: Array, required: true },
  max: { type: Number, default: undefined },
})

const top = computed(() => props.max ?? Math.max(0, ...props.data.map((d) => d.value)))
</script>

<template>
  <div v-if="data.length === 0" class="text-muted">Sem dados.</div>
  <div v-else class="hbar-list">
    <div v-for="d in data" :key="d.key" class="d-contents">
      <div class="fs-13">
        <slot name="label" :item="d">{{ d.label }}</slot>
      </div>
      <div class="hbar-track">
        <div
          class="hbar-fill"
          :style="{ width: top > 0 ? `${Math.max(0.5, (d.value / top) * 100)}%` : '0%' }"
        />
      </div>
      <div class="hbar-value fs-13">
        <slot name="display" :item="d">{{ d.display }}</slot>
      </div>
    </div>
  </div>
</template>
