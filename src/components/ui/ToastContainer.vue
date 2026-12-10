<script setup>
import { dismissToast, toasts } from './toast'

const ICONS = {
  success: 'bx-check-circle',
  danger: 'bx-error-circle',
  warning: 'bx-error',
  info: 'bx-info-circle',
}
</script>

<template>
  <div class="toast-container position-fixed top-0 end-0 p-3" style="z-index: 2000" aria-live="polite">
    <div
      v-for="t in toasts"
      :key="t.id"
      :class="`toast show align-items-center text-bg-${t.tone} border-0 mb-2`"
      role="status"
    >
      <div class="d-flex">
        <div class="toast-body d-flex align-items-start gap-2">
          <i :class="`bx ${ICONS[t.tone]} fs-18`" />
          <span>{{ t.message }}</span>
        </div>
        <button
          type="button"
          class="btn-close btn-close-white me-2 m-auto"
          aria-label="Fechar"
          @click="dismissToast(t.id)"
        />
      </div>
    </div>
  </div>
</template>
