<script setup>
import { ref, watch } from 'vue'
import { Icon } from '../../components/ui'

const props = defineProps({
  src: { type: String, required: true },
})

const broken = ref(false)
watch(
  () => props.src,
  () => (broken.value = false),
)
</script>

<template>
  <div v-if="broken" class="preview-img-broken" role="status">
    <Icon name="bx-error" /> Não foi possível carregar a imagem.
  </div>
  <img v-else :src="src" alt="Imagem da mensagem" @error="broken = true" />
</template>
