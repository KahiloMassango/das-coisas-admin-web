<script setup>
import Spinner from './Spinner.vue'

defineProps({
  hasMore: { type: Boolean, required: true },
  loading: { type: Boolean, required: true },
})

defineEmits(['click'])
</script>

<template>
  <div v-if="hasMore" class="text-center py-2 border-top">
    <button type="button" class="btn btn-sm btn-light" :disabled="loading" @click="$emit('click')">
      <Spinner v-if="loading" small />
      <template v-else>Carregar mais</template>
    </button>
  </div>
</template>
