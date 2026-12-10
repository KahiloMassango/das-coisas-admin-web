<script setup>
import { inputCls } from '../../components/ui/helpers'
import StringListInput from './StringListInput.vue'

defineProps({
  setting: { type: Object, required: true },
  modelValue: { type: String, required: true },
  invalid: { type: Boolean, default: false },
})

defineEmits(['update:modelValue'])
</script>

<template>
  <div v-if="setting.valueType === 'BOOLEAN'" class="form-check form-switch pt-1">
    <input
      :id="`setting-${setting.key}`"
      type="checkbox"
      class="form-check-input"
      :checked="modelValue === 'true'"
      @change="$emit('update:modelValue', $event.target.checked ? 'true' : 'false')"
    />
    <label class="form-check-label fs-13" :for="`setting-${setting.key}`">
      {{ modelValue === 'true' ? 'Activado (true)' : 'Desactivado (false)' }}
    </label>
  </div>
  <input
    v-else-if="setting.valueType === 'INTEGER'"
    type="number"
    step="1"
    :class="inputCls(invalid ? 'x' : undefined)"
    :value="modelValue"
    @input="$emit('update:modelValue', $event.target.value)"
  />
  <input
    v-else-if="setting.valueType === 'DECIMAL'"
    type="number"
    step="any"
    :class="inputCls(invalid ? 'x' : undefined)"
    :value="modelValue"
    @input="$emit('update:modelValue', $event.target.value)"
  />
  <div v-else-if="setting.valueType === 'DURATION'">
    <input
      :class="inputCls(invalid ? 'x' : undefined, 'form-control font-monospace')"
      placeholder="Ex.: 10m, 2h, PT15M"
      :value="modelValue"
      @input="$emit('update:modelValue', $event.target.value)"
    />
    <div class="form-text fs-11">Exemplos: <code>10m</code>, <code>2h</code>, <code>PT15M</code></div>
  </div>
  <StringListInput
    v-else-if="setting.valueType === 'STRING_LIST'"
    :model-value="modelValue"
    :invalid="invalid"
    @update:model-value="$emit('update:modelValue', $event)"
  />
  <input
    v-else
    :class="inputCls(invalid ? 'x' : undefined)"
    :value="modelValue"
    @input="$emit('update:modelValue', $event.target.value)"
  />
</template>
