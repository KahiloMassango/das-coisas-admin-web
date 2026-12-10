<script setup>
import { sectionLabel, themeLabel, variantLabel } from '../../lib/labels'
import PhoneSectionBody from './PhoneSectionBody.vue'

defineProps({
  data: { type: Object, required: true },
})
</script>

<template>
  <div :class="`phone-frame theme-${data.flags.campaignTheme}`">
    <div class="phone-screen">
      <div v-if="data.flags.isPreview" class="phone-banner-preview">PRÉ-VISUALIZAÇÃO</div>
      <div class="d-flex justify-content-between align-items-center mb-2 fs-11 opacity-75">
        <span>{{ themeLabel(data.flags.campaignTheme) }}</span>
        <span>
          {{ data.flags.homeLayoutVariant ? variantLabel(data.flags.homeLayoutVariant) : '' }} · v{{ data.layoutVersion }}
        </span>
      </div>
      <div class="ph-chip mb-3 text-muted" style="border-radius: 10px">
        <i class="bx bx-search me-1" aria-hidden="true" />
        {{ data.context?.searchPlaceholders?.[0] ?? 'Procurar…' }}
      </div>
      <div v-if="data.sections.length === 0" class="ph-placeholder">
        Nenhuma secção para esta variante / versão da app
      </div>
      <div v-for="s in data.sections" :key="s.id" class="ph-section">
        <div v-if="s.type !== 'CAMPAIGN_BANNER'" class="ph-title">{{ s.title ?? sectionLabel(s.type) }}</div>
        <PhoneSectionBody :section="s" :data="data" />
      </div>
    </div>
  </div>
</template>
