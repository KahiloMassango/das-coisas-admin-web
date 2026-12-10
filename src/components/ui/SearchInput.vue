<script setup>
import Icon from './Icon.vue'

defineProps({
  modelValue: { type: String, required: true },
  placeholder: { type: String, default: 'Pesquisar…' },
})

defineEmits(['update:modelValue'])
</script>

<template>
  <div class="position-relative search-input">
    <Icon name="bx-search" class="position-absolute top-50 translate-middle-y ms-2 text-muted" />
    <input
      type="search"
      class="form-control form-control-sm ps-4"
      :placeholder="placeholder"
      :value="modelValue"
      @input="$emit('update:modelValue', $event.target.value)"
    />
  </div>
</template>
