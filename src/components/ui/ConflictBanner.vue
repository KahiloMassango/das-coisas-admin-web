<script setup>
import { computed } from 'vue'
import { ApiError } from '../../api/client'
import Icon from './Icon.vue'

const props = defineProps({
  error: { type: null, default: null },
  onReload: { type: Function, required: true },
})

const show = computed(() => props.error instanceof ApiError && props.error.code === 'CONCURRENT_MODIFICATION')
</script>

<template>
  <div v-if="show" class="alert alert-warning d-flex align-items-center justify-content-between gap-2 mb-3" role="alert">
    <div class="d-flex align-items-center gap-2">
      <Icon name="bx-error" class="fs-20" />
      <span>Este registo foi alterado por outro utilizador. Recarregar?</span>
    </div>
    <button type="button" class="btn btn-sm btn-warning text-nowrap" @click="onReload">
      <Icon name="bx-refresh" class="me-1" /> Recarregar
    </button>
  </div>
</template>
