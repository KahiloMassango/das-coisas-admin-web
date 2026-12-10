<script setup>
import { computed } from 'vue'
import { formatDateTime, formatMoney } from '../../lib/format'
import { sectionLabel } from '../../lib/labels'
import PhoneLazySection from './PhoneLazySection.vue'

const LAZY_OR_PLACEHOLDER_TYPES = new Set([
  'WISHLIST_PRICE_DROP',
  'CONTINUE_BROWSING',
  'RECOMMENDED_FOR_YOU',
  'NEARBY_MERCHANTS',
  'BUY_AGAIN',
  'FOLLOWED_MERCHANTS_NEW',
  'TRENDING',
  'DISCOVERY_FEED',
])

const props = defineProps({
  section: { type: Object, required: true },
  data: { type: Object, required: true },
})

const inline = computed(() => props.data.inline ?? {})
const bannerItems = computed(() => inline.value.campaignBanner?.items ?? [])
const categories = computed(() => inline.value.categories ?? [])
const flashDeals = computed(() => inline.value.flashDeals)
const flashItems = computed(() =>
  (flashDeals.value?.items ?? []).map((p) => ({ name: p.name, image: p.imageUrl, price: p.price })),
)
</script>

<template>
  <template v-if="section.type === 'CAMPAIGN_BANNER'">
    <div v-if="bannerItems.length === 0" class="ph-placeholder">Sem banners</div>
    <template v-else>
      <div class="ph-banner" :style="{ backgroundImage: `url(&quot;${bannerItems[0].imageUrl}&quot;)` }">
        {{ bannerItems[0].altText }}
      </div>
      <div v-if="bannerItems.length > 1" class="text-center fs-11 mt-1">
        {{ bannerItems.map((_, i) => (i === 0 ? '●' : '○')).join(' ') }}
      </div>
    </template>
  </template>

  <template v-else-if="section.type === 'CATEGORIES'">
    <div v-if="categories.length === 0" class="ph-placeholder">Sem categorias activas</div>
    <div v-else class="ph-chips">
      <span v-for="c in categories" :key="c.id" class="ph-chip">{{ c.name }}</span>
    </div>
  </template>

  <template v-else-if="section.type === 'FLASH_DEALS'">
    <div v-if="flashItems.length === 0" class="ph-placeholder">Sem promoções relâmpago neste momento</div>
    <template v-else>
      <div v-if="flashDeals?.endsAt" class="fs-11 mb-1">Termina {{ formatDateTime(flashDeals.endsAt) }}</div>
      <div class="ph-thumbs">
        <div v-for="(t, i) in flashItems.slice(0, 3)" :key="i" class="ph-thumb">
          <div class="img" :style="t.image ? { backgroundImage: `url(&quot;${t.image}&quot;)` } : undefined" />
          <div class="name">{{ t.name }}</div>
          <div v-if="t.price" class="price">{{ formatMoney(t.price) }}</div>
        </div>
      </div>
    </template>
  </template>

  <div v-else-if="section.type === 'ONBOARDING_INTERESTS'" class="ph-chips">
    <span v-for="c in ['Electrónica', 'Moda', 'Casa', 'Beleza']" :key="c" class="ph-chip">{{ c }}</span>
  </div>

  <div v-else-if="section.type === 'ABANDONED_CART_NUDGE'" class="ph-placeholder">
    Lembrete do carrinho (só com artigos no carrinho)
  </div>

  <template v-else-if="LAZY_OR_PLACEHOLDER_TYPES.has(section.type)">
    <PhoneLazySection v-if="section.load === 'LAZY' && section.endpoint" :section="section" />
    <div v-else class="ph-placeholder">{{ sectionLabel(section.type) }}</div>
  </template>

  <template v-else>
    <PhoneLazySection v-if="section.endpoint" :section="section" />
    <div v-else class="ph-placeholder">Secção {{ section.type }}</div>
  </template>
</template>
