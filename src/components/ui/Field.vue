<script setup>
defineProps({
  label: { type: String, default: undefined },
  error: { type: String, default: undefined },
  hint: { type: String, default: undefined },
  required: { type: Boolean, default: false },
  className: { type: String, default: 'mb-3' },
})
</script>

<template>
  <div :class="className">
    <label class="form-label">
      <slot name="label">{{ label }}</slot>
      <span v-if="required" class="text-danger"> *</span>
    </label>
    <slot />
    <div v-if="error" class="invalid-feedback d-block">{{ error }}</div>
    <div v-if="(hint || $slots.hint) && !error" class="form-text">
      <slot name="hint">{{ hint }}</slot>
    </div>
  </div>
</template>
