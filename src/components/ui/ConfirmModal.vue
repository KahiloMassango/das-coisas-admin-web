<script setup>
import { computed, ref, watch } from 'vue'
import { ApiError } from '../../api/client'
import ErrorAlert from './ErrorAlert.vue'
import Modal from './Modal.vue'

const props = defineProps({
  open: { type: Boolean, required: true },
  title: { type: String, required: true },
  message: { type: String, default: undefined },
  confirmLabel: { type: String, default: 'Confirmar' },
  tone: { type: String, default: 'primary' },
  textLabel: { type: String, default: undefined },
  textRequired: { type: Boolean, default: false },
  textMaxLength: { type: Number, default: 500 },
  pending: { type: Boolean, default: false },
  error: { type: null, default: null },
})

const emit = defineEmits(['confirm', 'close'])

const text = ref('')
const touched = ref(false)

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      text.value = ''
      touched.value = false
    }
  },
)

const missing = computed(() => !!props.textLabel && !!props.textRequired && text.value.trim() === '')
const fieldError = computed(() =>
  props.error instanceof ApiError ? Object.values(props.error.fieldErrors)[0] : undefined,
)

function handleSubmit() {
  touched.value = true
  if (!missing.value) emit('confirm', text.value.trim())
}
</script>

<template>
  <Modal :open="open" :title="title" :on-submit="handleSubmit" @close="$emit('close')">
    <div v-if="message || $slots.message" class="mb-3">
      <slot name="message">{{ message }}</slot>
    </div>
    <slot />
    <div v-if="textLabel" class="mb-2">
      <label class="form-label">
        {{ textLabel }}
        <span v-if="textRequired" class="text-danger"> *</span>
      </label>
      <textarea
        v-model="text"
        :class="`form-control${(touched && missing) || fieldError ? ' is-invalid' : ''}`"
        rows="3"
        :maxlength="textMaxLength"
        autofocus
      />
      <div class="invalid-feedback">{{ fieldError ?? 'Campo obrigatório.' }}</div>
    </div>
    <ErrorAlert v-if="error !== undefined && error !== null && !fieldError" :error="error" />
    <template #footer>
      <button type="button" class="btn btn-light" :disabled="pending" @click="$emit('close')">
        Cancelar
      </button>
      <button type="submit" :class="`btn btn-${tone}`" :disabled="pending">
        <span v-if="pending" class="spinner-border spinner-border-sm me-1" />
        {{ confirmLabel }}
      </button>
    </template>
  </Modal>
</template>
