<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import { Icon } from '../../components/ui'
import { errorMessage } from '../../components/ui/helpers'
import { IMAGE_TYPES, uploadImage } from '../../lib/imageUpload'

const MIN_WIDTH = 1080

const props = defineProps({
  modelValue: { type: String, required: true },
  error: { type: String, default: undefined },
  disabled: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue', 'uploading'])

const input = ref(null)
const over = ref(false)
const progress = ref(null)
const localUrl = ref(null)
const problem = ref(null)
const size = ref(null)
const broken = ref(false)
const byUrl = ref(false)
let controller = null

const uploading = computed(() => progress.value !== null)
const src = computed(() => localUrl.value ?? props.modelValue.trim())
const sizeWarning = computed(() => {
  if (!size.value) return null
  const { width, height } = size.value
  if (width < MIN_WIDTH) return `A imagem tem ${width} px de largura; o recomendado é pelo menos ${MIN_WIDTH} px.`
  if (Math.abs(width / height / (16 / 7) - 1) > 0.05) return 'A imagem não está em 16:7 e será cortada como na pré-visualização.'
  return null
})

watch(src, () => {
  size.value = null
  broken.value = false
})

function clearLocal() {
  if (localUrl.value) URL.revokeObjectURL(localUrl.value)
  localUrl.value = null
}

async function upload(file) {
  if (!file || props.disabled || uploading.value) return
  problem.value = null
  clearLocal()
  localUrl.value = URL.createObjectURL(file)
  progress.value = 0
  controller = new AbortController()
  emit('uploading', true)
  try {
    const url = await uploadImage(file, { onProgress: (p) => (progress.value = p), signal: controller.signal })
    emit('update:modelValue', url)
  } catch (err) {
    if (err?.name !== 'AbortError') problem.value = errorMessage(err)
  } finally {
    clearLocal()
    progress.value = null
    controller = null
    emit('uploading', false)
  }
}

function onPick(e) {
  void upload(e.target.files[0])
  e.target.value = ''
}

function onDrop(e) {
  over.value = false
  void upload(e.dataTransfer?.files[0])
}

onUnmounted(() => {
  controller?.abort()
  clearLocal()
})
</script>

<template>
  <div>
    <div
      :class="['ratio rounded overflow-hidden bg-light banner-drop', { 'is-over': over, 'is-invalid': error }]"
      :style="{ '--bs-aspect-ratio': `${(7 / 16) * 100}%` }"
      @dragover.prevent="over = !disabled"
      @dragleave="over = false"
      @drop.prevent="onDrop"
    >
      <img
        v-if="src && !broken"
        :src="src"
        alt=""
        class="object-fit-cover"
        @load="size = { width: $event.target.naturalWidth, height: $event.target.naturalHeight }"
        @error="broken = true"
      />
      <button
        v-else
        type="button"
        class="btn border-0 d-flex flex-column align-items-center justify-content-center text-muted fs-12"
        :disabled="disabled"
        @click="input.click()"
      >
        <Icon :name="broken ? 'bx-error' : 'bx-cloud-upload'" class="fs-24" />
        {{ broken ? 'Imagem inacessível' : 'Arraste ou escolha a imagem' }}
      </button>
      <div v-if="uploading" class="banner-progress d-flex flex-column align-items-center justify-content-center">
        <span role="status">A enviar… {{ progress }}%</span>
        <button type="button" class="btn btn-sm btn-light mt-1" @click="controller?.abort()">Cancelar</button>
      </div>
    </div>
    <input ref="input" type="file" class="d-none" :accept="IMAGE_TYPES.join(',')" @change="onPick" />

    <div v-if="!disabled" class="d-flex flex-wrap gap-2 mt-1 fs-12">
      <button v-if="src" type="button" class="btn btn-link btn-sm p-0 fs-12" :disabled="uploading" @click="input.click()">
        Trocar imagem
      </button>
      <button type="button" class="btn btn-link btn-sm text-muted p-0 fs-12" :disabled="uploading" @click="byUrl = !byUrl">
        Usar URL
      </button>
    </div>
    <input
      v-if="byUrl"
      class="form-control form-control-sm mt-1"
      placeholder="https://…"
      aria-label="URL da imagem"
      maxlength="500"
      :value="modelValue"
      :disabled="disabled || uploading"
      @input="$emit('update:modelValue', $event.target.value)"
    />
    <div v-if="problem || error" class="invalid-feedback d-block">{{ problem ?? error }}</div>
    <div v-else-if="sizeWarning" class="text-warning fs-12 mt-1">{{ sizeWarning }}</div>
    <div v-else-if="!src" class="form-text">16:7, mín. 1080 px de largura. JPG, PNG ou WebP até 5 MB.</div>
  </div>
</template>
