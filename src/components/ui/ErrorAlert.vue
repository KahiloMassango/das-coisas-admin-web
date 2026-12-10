<script setup>
import { computed } from 'vue'
import { ApiError } from '../../api/client'
import { errorMessage } from './helpers'
import Icon from './Icon.vue'

const props = defineProps({
  error: { type: null, default: null },
  onRetry: { type: Function, default: undefined },
})

const code = computed(() => (props.error instanceof ApiError ? props.error.code : null))
const fields = computed(() => (props.error instanceof ApiError ? props.error.fieldErrors : {}))
const message = computed(() => errorMessage(props.error))
</script>

<template>
  <div v-if="error" class="alert alert-danger d-flex align-items-start gap-2 mb-3" role="alert">
    <Icon name="bx-error-circle" class="fs-20" />
    <div class="flex-grow-1">
      <div>{{ message }}</div>
      <ul v-if="Object.keys(fields).length > 0" class="mb-0 mt-1 ps-3 fs-13">
        <li v-for="(v, k) in fields" :key="k">
          <code>{{ k }}</code>: {{ v }}
        </li>
      </ul>
      <div v-if="code" class="fs-12 opacity-75 mt-1">{{ code }}</div>
    </div>
    <button v-if="onRetry" type="button" class="btn btn-sm btn-outline-danger" @click="onRetry">
      Tentar novamente
    </button>
  </div>
</template>
