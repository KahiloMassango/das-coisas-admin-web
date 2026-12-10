<script setup>
import { Field } from '../../components/ui'
import { inputCls } from '../../components/ui/helpers'

const DEEP_LINK_PREFIXES = [
  { label: 'Produto', prefix: 'ldc://product/' },
  { label: 'Categoria', prefix: 'ldc://category/' },
  { label: 'Loja', prefix: 'ldc://merchant/' },
  { label: 'Campanha', prefix: 'ldc://campaign/' },
  { label: 'Pesquisa', prefix: 'ldc://search/' },
]

defineProps({
  label: { type: String, default: 'Deep link (opcional)' },
  modelValue: { type: String, required: true },
  error: { type: String, default: undefined },
  placeholder: { type: String, default: 'ldc://product/… ou ldc://campaign/…' },
})

defineEmits(['update:modelValue'])
</script>

<template>
  <Field :label="label" :error="error">
    <input
      :class="inputCls(error)"
      maxlength="300"
      :placeholder="placeholder"
      :value="modelValue"
      @input="$emit('update:modelValue', $event.target.value)"
    />
    <template #hint>
      <span class="d-inline-flex flex-wrap gap-1 mt-1">
        <button
          v-for="p in DEEP_LINK_PREFIXES"
          :key="p.prefix"
          type="button"
          class="btn btn-xs btn-light border py-0 px-2 fs-11"
          @click="$emit('update:modelValue', p.prefix)"
        >
          {{ p.label }}
        </button>
      </span>
    </template>
  </Field>
</template>
