<script setup>
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { campaignsApi } from '../../api/endpoints'
import { Card, ErrorAlert, Icon, Loading } from '../../components/ui'
import { formatDateTime, formatInt, formatMoney, formatPercent, toNumber } from '../../lib/format'
import { variantLabel } from '../../lib/labels'
import { VERDICTS, rate } from './experiment'

const props = defineProps({
  campaign: { type: Object, required: true },
})

const { data, isLoading, isFetching, error, refetch } = useQuery({
  queryKey: computed(() => [
    'campaigns',
    'experiment-results',
    props.campaign.id,
    props.campaign.experimentStartedAt,
    props.campaign.experimentEndedAt,
  ]),
  queryFn: () => campaignsApi.experimentResults(props.campaign.id),
})

const running = computed(() => !data.value?.endedAt)
const verdict = computed(() => VERDICTS[data.value?.verdict] ?? VERDICTS.NOT_ENOUGH_DATA)

const ROWS = [
  { label: 'Pessoas que viram', value: (g) => formatInt(g.people) },
  { label: 'Clicaram num produto', value: (g) => withRate(g.clickers, g.people) },
  { label: 'Adicionaram ao carrinho', value: (g) => withRate(g.cartAdders, g.people) },
  { label: 'Compradores', value: (g) => formatInt(g.buyers) },
  { label: 'Artigos vendidos', value: (g) => formatInt(g.itemsSold) },
  { label: 'Receita', value: (g) => formatMoney(g.revenue) },
  {
    label: 'Receita por pessoa',
    value: (g) => formatMoney(rate(toNumber(g.revenue), g.people)),
  },
]

function withRate(part, people) {
  return `${formatInt(part)} (${formatPercent(rate(part, people))})`
}
</script>

<template>
  <Card title="Resultados do teste A/B">
    <template #actions>
      <button type="button" class="btn btn-sm btn-light" :disabled="isFetching" @click="refetch()">
        <Icon name="bx-refresh" class="me-1" /> Actualizar
      </button>
    </template>
    <Loading v-if="isLoading" />
    <ErrorAlert v-else-if="error" :error="error" :on-retry="() => refetch()" />
    <template v-else-if="data">
      <div :class="`alert alert-${verdict.tone} py-2`">
        <div class="fw-medium"><Icon :name="verdict.icon" class="me-1" />{{ verdict.text }}</div>
        <div class="fs-12">
          {{ verdict.hint }}
          <template v-if="running">Resultado provisório: o teste ainda está a decorrer.</template>
        </div>
      </div>
      <div class="table-responsive">
        <table class="table table-sm align-middle mb-2">
          <thead>
            <tr>
              <th scope="col"><span class="visually-hidden">Medida</span></th>
              <th scope="col" class="text-end">{{ variantLabel('CONTROL') }}</th>
              <th scope="col" class="text-end">{{ variantLabel('VARIANT_B') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in ROWS" :key="r.label">
              <th scope="row" class="fw-normal">{{ r.label }}</th>
              <td class="text-end">{{ r.value(data.control) }}</td>
              <td class="text-end">{{ r.value(data.variantB) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="text-muted fs-12 mb-0">
        De {{ formatDateTime(data.startedAt) }} a {{ running ? 'agora' : formatDateTime(data.endedAt) }}. Conta apenas
        acções com origem nas secções da página inicial.
      </p>
    </template>
  </Card>
</template>
