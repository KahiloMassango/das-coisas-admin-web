<script setup>
import { watch } from 'vue'
import DestinationPicker from '../../components/deeplink/DestinationPicker.vue'
import { Field } from '../../components/ui'
import { inputCls } from '../../components/ui/helpers'
import { MAX_DEEP_LINK, MESSAGE_DESTINATIONS } from '../../lib/deepLinks'

const props = defineProps({
  label: { type: String, default: 'Ao tocar, abrir (opcional)' },
  modelValue: { type: String, required: true },
  error: { type: String, default: undefined },
  /** Couriers and merchants do not use the Store App, so its destinations do not apply to them. */
  storeApp: { type: Boolean, default: true },
})

const emit = defineEmits(['update:modelValue', 'incomplete'])

watch(
  () => props.storeApp,
  (v) => {
    if (!v) emit('incomplete', false)
  },
)
</script>

<template>
  <Field v-if="storeApp" :label="label">
    <DestinationPicker
      :model-value="modelValue"
      :types="MESSAGE_DESTINATIONS"
      :error="error"
      optional
      @incomplete="$emit('incomplete', $event)"
      @update:model-value="$emit('update:modelValue', $event)"
    />
  </Field>
  <Field
    v-else
    :label="label"
    :error="error"
    hint="Os destinos da loja não existem na app deste público. Deixe vazio para apenas abrir a app."
  >
    <input
      :class="inputCls(error)"
      :maxlength="MAX_DEEP_LINK"
      placeholder="Link (opcional)"
      :value="modelValue"
      @input="$emit('update:modelValue', $event.target.value)"
    />
  </Field>
</template>
