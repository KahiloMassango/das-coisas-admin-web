<script setup>
import { onUnmounted, watch } from 'vue'

const props = defineProps({
  open: { type: Boolean, required: true },
  title: { type: String, default: '' },
  size: { type: String, default: undefined },
  /** When set, body + footer are wrapped in a <form> so Enter submits. */
  onSubmit: { type: Function, default: undefined },
})

const emit = defineEmits(['close'])

function onKey(e) {
  if (e.key === 'Escape') emit('close')
}

function cleanup() {
  document.removeEventListener('keydown', onKey)
  document.body.classList.remove('modal-open')
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      document.addEventListener('keydown', onKey)
      document.body.classList.add('modal-open')
    } else {
      cleanup()
    }
  },
  { immediate: true },
)

onUnmounted(cleanup)

function handleBackdropMouseDown(e) {
  if (e.target === e.currentTarget) emit('close')
}
</script>

<template>
  <Teleport to="body">
    <template v-if="open">
      <div
        class="modal fade show d-block"
        role="dialog"
        aria-modal="true"
        tabindex="-1"
        @mousedown="handleBackdropMouseDown"
      >
        <div :class="`modal-dialog modal-dialog-centered modal-dialog-scrollable${size ? ` modal-${size}` : ''}`">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">
                <slot name="title">{{ title }}</slot>
              </h5>
              <button type="button" class="btn-close" aria-label="Fechar" @click="$emit('close')" />
            </div>
            <form v-if="onSubmit" novalidate class="d-contents" @submit.prevent="onSubmit()">
              <div class="modal-body">
                <slot />
              </div>
              <div v-if="$slots.footer" class="modal-footer">
                <slot name="footer" />
              </div>
            </form>
            <template v-else>
              <div class="modal-body">
                <slot />
              </div>
              <div v-if="$slots.footer" class="modal-footer">
                <slot name="footer" />
              </div>
            </template>
          </div>
        </div>
      </div>
      <div class="modal-backdrop fade show" />
    </template>
  </Teleport>
</template>
