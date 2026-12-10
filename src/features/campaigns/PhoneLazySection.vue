<script setup>
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { request } from '../../api/client'
import { formatMoney } from '../../lib/format'
import { sectionLabel } from '../../lib/labels'

// Lazy endpoints under these paths are public GETs (spec 14.2) and can be loaded from the admin session.
const PUBLIC_PREFIXES = ['/api/v1/products', '/api/v1/merchants', '/api/v1/search', '/api/v1/categories']

function toThumb(x) {
  const str = (v) => (typeof v === 'string' ? v : null)
  return {
    name: str(x.name) ?? str(x.storeName) ?? str(x.product?.name) ?? '—',
    image: str(x.imageUrl) ?? str(x.logoUrl) ?? str(x.coverUrl) ?? null,
    price: str(x.price),
  }
}

/** Pull the first list out of any lazy-section response (array, Cursor/Paged `items`, or first array field). */
function extractItems(data) {
  const pick = (v) => {
    if (Array.isArray(v)) return v
    if (v && typeof v === 'object') {
      if (Array.isArray(v.items)) return v.items
      for (const value of Object.values(v)) if (Array.isArray(value)) return value
    }
    return null
  }
  return (pick(data) ?? []).filter((x) => !!x && typeof x === 'object').map(toThumb)
}

const props = defineProps({
  section: { type: Object, required: true },
})

const endpoint = computed(() => props.section.endpoint ?? '')
const isPublic = computed(() => PUBLIC_PREFIXES.some((p) => endpoint.value.startsWith(p)))

const { data, isLoading, error } = useQuery({
  queryKey: computed(() => ['preview-lazy', endpoint.value]),
  queryFn: () => request(endpoint.value, { root: true }),
  enabled: isPublic,
  staleTime: 60_000,
  retry: false,
})

const items = computed(() => (data.value ? extractItems(data.value) : []))
</script>

<template>
  <div v-if="!isPublic" class="ph-placeholder">Conteúdo personalizado do utilizador (carregado pela app)</div>
  <div v-else-if="isLoading" class="ph-placeholder">A carregar…</div>
  <div v-else-if="error || items.length === 0" class="ph-placeholder">
    Sem dados de exemplo para {{ sectionLabel(section.type) }}
  </div>
  <div v-else class="ph-thumbs">
    <div v-for="(t, i) in items.slice(0, 3)" :key="i" class="ph-thumb">
      <div class="img" :style="t.image ? { backgroundImage: `url(&quot;${t.image}&quot;)` } : undefined" />
      <div class="name">{{ t.name }}</div>
      <div v-if="t.price" class="price">{{ formatMoney(t.price) }}</div>
    </div>
  </div>
</template>
