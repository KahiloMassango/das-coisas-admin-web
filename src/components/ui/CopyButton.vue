<script setup>
import { ref } from 'vue'
import Icon from './Icon.vue'

const props = defineProps({
  value: { type: String, required: true },
  label: { type: String, default: 'Copiar' },
})

const copied = ref(false)

function copy() {
  void navigator.clipboard?.writeText(props.value).then(() => {
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 1500)
  })
}
</script>

<template>
  <button type="button" class="btn btn-sm btn-soft-primary" @click="copy">
    <Icon :name="copied ? 'bx-check' : 'bx-copy'" /> {{ copied ? 'Copiado' : label }}
  </button>
</template>
