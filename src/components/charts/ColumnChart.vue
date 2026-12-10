<script setup>
import { computed, ref, useId } from 'vue'

const props = defineProps({
  data: { type: Array, required: true },
  height: { type: Number, default: 220 },
  tickEvery: { type: Number, default: undefined },
  tableLabel: { type: String, default: undefined },
  valueLabel: { type: String, default: 'Valor' },
  refetching: { type: Boolean, default: false },
})

/** Clean tick step (1, 2, 5 × 10^n) so axis labels are round numbers. */
function niceStep(max, ticks = 4) {
  if (max <= 0) return 1
  const raw = max / ticks
  const mag = 10 ** Math.floor(Math.log10(raw))
  const norm = raw / mag
  return (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag
}

function compact(n) {
  if (n >= 10_000) return new Intl.NumberFormat('pt-AO', { notation: 'compact', maximumFractionDigits: 1 }).format(n)
  return new Intl.NumberFormat('pt-AO').format(n)
}

/** Column path: 4px rounded data end at the top, square at the baseline. */
function columnPath(x, y, w, h, r = 4) {
  if (h <= 0) return ''
  const rr = Math.min(r, w / 2, h)
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`
}

const active = ref(null)
const showTable = ref(false)
const titleId = useId()

const W = 640
const m = { top: 12, right: 8, bottom: 26, left: 44 }
const innerW = W - m.left - m.right

const H = computed(() => props.height)
const innerH = computed(() => H.value - m.top - m.bottom)
const max = computed(() => Math.max(0, ...props.data.map((d) => d.value)))
const step = computed(() => niceStep(max.value))
const top = computed(() => Math.max(step.value, Math.ceil(max.value / step.value) * step.value))
const ticks = computed(() => {
  const arr = []
  for (let t = 0; t <= top.value + 1e-9; t += step.value) arr.push(t)
  return arr
})
const band = computed(() => (props.data.length ? innerW / props.data.length : innerW))
const barW = computed(() => Math.max(2, Math.min(24, band.value - 2)))
const every = computed(() => props.tickEvery ?? Math.max(1, Math.ceil(props.data.length / 7)))

function y(v) {
  return m.top + innerH.value - (v / top.value) * innerH.value
}

const activeDatum = computed(() => (active.value !== null ? props.data[active.value] : null))
</script>

<template>
  <div v-if="data.length === 0" class="text-muted text-center py-5">Sem dados no período.</div>
  <div v-else>
    <div :class="`chart-wrap${refetching ? ' is-refetching' : ''}`">
      <svg
        class="chart-svg"
        :viewBox="`0 0 ${W} ${H}`"
        role="img"
        :aria-labelledby="titleId"
        @mouseleave="active = null"
      >
        <title :id="titleId">{{ tableLabel ?? valueLabel }}</title>
        <g v-for="t in ticks" :key="t">
          <line v-if="t > 0" class="grid-line" :x1="m.left" :x2="W - m.right" :y1="y(t)" :y2="y(t)" />
          <text class="axis-label" :x="m.left - 6" :y="y(t) + 4" text-anchor="end">
            {{ compact(t) }}
          </text>
        </g>
        <line class="baseline" :x1="m.left" :x2="W - m.right" :y1="y(0)" :y2="y(0)" />
        <g v-for="(d, i) in data" :key="d.key">
          <path
            :class="`bar${active === i ? ' is-active' : ''}`"
            :d="columnPath(m.left + i * band + (band - barW) / 2, y(d.value), barW, y(0) - y(d.value))"
          />
          <rect
            class="hit"
            :x="m.left + i * band"
            :y="m.top"
            :width="band"
            :height="innerH"
            tabindex="0"
            :aria-label="`${d.label}: ${d.display ?? d.value}`"
            @mouseenter="active = i"
            @focus="active = i"
            @blur="active = null"
          />
          <text
            v-if="i % every === 0"
            class="axis-label"
            :x="m.left + i * band + band / 2"
            :y="H - 8"
            text-anchor="middle"
          >
            {{ d.label }}
          </text>
        </g>
      </svg>
      <div
        v-if="activeDatum && active !== null"
        class="chart-tooltip"
        :style="{ left: `${((m.left + active * band + band / 2) / W) * 100}%`, top: `${(y(activeDatum.value) / H) * 100}%` }"
      >
        <span class="value">{{ activeDatum.display ?? activeDatum.value }}</span>
        <span class="label">{{ activeDatum.label }}</span>
      </div>
    </div>
    <template v-if="tableLabel">
      <button type="button" class="btn btn-link btn-sm px-0" :aria-expanded="showTable" @click="showTable = !showTable">
        {{ showTable ? 'Ocultar tabela' : 'Ver como tabela' }}
      </button>
      <div v-if="showTable" class="table-responsive" style="max-height: 240px">
        <table class="table table-sm mb-0">
          <caption class="visually-hidden">{{ tableLabel }}</caption>
          <thead>
            <tr>
              <th>Dia</th>
              <th class="text-end">{{ valueLabel }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="d in data" :key="d.key">
              <td>{{ d.label }}</td>
              <td class="text-end num">{{ d.display ?? d.value }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>
