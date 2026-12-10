<script setup>
import { computed } from 'vue'
import { HBarList } from '../../components/charts'
import { formatInt, formatPercent } from '../../lib/format'

const props = defineProps({
  funnel: { type: Object, required: true },
})

const items = computed(() => [
  { key: 'view', label: 'Viram um produto', value: props.funnel.productViewSessions, count: props.funnel.productViewSessions, rate: null },
  { key: 'cart', label: 'Adicionaram ao carrinho', value: props.funnel.addToCartSessions, count: props.funnel.addToCartSessions, rate: props.funnel.addToCartRate },
  { key: 'checkout', label: 'Iniciaram checkout', value: props.funnel.checkoutStartedSessions, count: props.funnel.checkoutStartedSessions, rate: props.funnel.checkoutStartedRate },
  { key: 'paid', label: 'Encomendas pagas', value: props.funnel.paidOrders, count: props.funnel.paidOrders, rate: props.funnel.paidOrderRate },
])
</script>

<template>
  <HBarList :data="items">
    <template #display="{ item }">
      {{ formatInt(item.count) }}
      <span v-if="item.rate !== null" class="text-muted">· {{ formatPercent(item.rate) }}</span>
    </template>
  </HBarList>
</template>
