<script setup>
import { computed } from 'vue'
import { ColumnChart } from '../../components/charts'
import { formatDate, formatInt } from '../../lib/format'

const props = defineProps({
  overview: { type: Object, required: true },
  refetching: { type: Boolean, default: false },
})

const data = computed(() =>
  props.overview.activeUsers.daily.map((d) => ({
    key: d.day,
    label: formatDate(d.day).slice(0, 5),
    value: d.dau,
    display: `${formatInt(d.dau)} utilizadores`,
  })),
)
</script>

<template>
  <ColumnChart :refetching="refetching" table-label="Utilizadores activos por dia" value-label="DAU" :data="data" />
</template>
