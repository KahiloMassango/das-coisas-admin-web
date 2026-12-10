<script setup>
import { computed } from 'vue'
import { PRESETS, presetRange } from '../lib/dateRange'

const props = defineProps({
  modelValue: { type: Object, required: true },
})

const emit = defineEmits(['update:modelValue'])

const activePreset = computed(() =>
  PRESETS.find((p) => {
    const r = presetRange(p.days)
    return r.from === props.modelValue.from && r.to === props.modelValue.to
  }),
)

function setFrom(val) {
  if (val) emit('update:modelValue', { ...props.modelValue, from: val })
}

function setTo(val) {
  if (val) emit('update:modelValue', { ...props.modelValue, to: val })
}
</script>

<template>
  <div class="d-flex flex-wrap align-items-center gap-2 mb-3">
    <div class="btn-group btn-group-sm" role="group" aria-label="Período">
      <button
        v-for="p in PRESETS"
        :key="p.days"
        type="button"
        :class="`btn ${activePreset?.days === p.days ? 'btn-primary' : 'btn-light'}`"
        @click="$emit('update:modelValue', presetRange(p.days))"
      >
        {{ p.label }}
      </button>
    </div>
    <div class="d-flex align-items-center gap-1">
      <input
        type="date"
        class="form-control form-control-sm w-auto"
        :value="modelValue.from"
        :max="modelValue.to"
        aria-label="Desde"
        @change="setFrom($event.target.value)"
      />
      <span class="text-muted">–</span>
      <input
        type="date"
        class="form-control form-control-sm w-auto"
        :value="modelValue.to"
        :min="modelValue.from"
        aria-label="Até"
        @change="setTo($event.target.value)"
      />
    </div>
    <slot />
  </div>
</template>
