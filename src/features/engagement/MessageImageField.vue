<script setup>
import { useQuery } from '@tanstack/vue-query'
import { computed, watch } from 'vue'
import { TARGETS } from '../../components/deeplink/targets'
import { Field } from '../../components/ui'
import { parseDeepLink } from '../../lib/deepLinks'

const props = defineProps({
  modelValue: { type: String, required: true },
  /** The message's link: when it opens a product, that product's photos are offered. */
  deepLink: { type: String, required: true },
  /** Only Store App messages can open a product. */
  storeApp: { type: Boolean, default: true },
})

const emit = defineEmits(['update:modelValue'])

const productId = computed(() => {
  if (!props.storeApp) return null
  const target = parseDeepLink(props.deepLink)
  return target?.type === 'product' ? target.value : null
})

const hint = computed(() =>
  props.storeApp && !productId.value ? 'Escolha um produto como destino para usar as fotos dele.' : undefined,
)

// Same key as TargetSummary, so the product is loaded only once.
const { data } = useQuery({
  queryKey: computed(() => ['deep-link-targets', 'product', 'item', productId.value]),
  queryFn: () => TARGETS.product.get(productId.value),
  enabled: computed(() => productId.value !== null),
  retry: false,
})
const photos = computed(() => (productId.value ? (data.value?.images ?? []) : []))

// A photo of the previous product must not stay in a message that now opens something else.
let offered = []
watch(
  [productId, photos],
  ([id, list], [previousId]) => {
    if (id !== previousId && offered.includes(props.modelValue)) emit('update:modelValue', '')
    offered = list
  },
)
offered = photos.value
</script>

<template>
  <Field label="Imagem (opcional)" :hint="hint">
    <div v-if="photos.length" class="mb-2">
      <div class="fs-12 text-muted mb-1">Usar foto do produto</div>
      <div class="d-flex flex-wrap gap-2" role="group" aria-label="Fotos do produto">
        <button
          v-for="(url, i) in photos"
          :key="url"
          type="button"
          :class="['photo-option', { 'is-picked': url === modelValue }]"
          :aria-pressed="url === modelValue"
          :aria-label="`Foto ${i + 1} do produto`"
          @click="$emit('update:modelValue', url === modelValue ? '' : url)"
        >
          <img :src="url" alt="" loading="lazy" />
        </button>
      </div>
    </div>
    <div v-else-if="productId && data" class="fs-12 text-muted mb-1">Este produto não tem fotos.</div>
    <input
      class="form-control"
      maxlength="500"
      placeholder="https://…"
      aria-label="URL da imagem"
      :value="modelValue"
      @input="$emit('update:modelValue', $event.target.value)"
    />
  </Field>
</template>
