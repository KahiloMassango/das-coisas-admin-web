<script setup>
import { computed, ref, watch } from 'vue'
import { Card, ErrorAlert, Icon, Tabs } from '../../components/ui'
import { SECTION_TYPES, sectionLabel, variantLabel } from '../../lib/labels'
import SectionCatalogModal from './SectionCatalogModal.vue'
import { effectiveRows, sameForBothGroups } from './experiment'
import { sectionIcon } from './sectionCatalog'

const VARIANTS = ['ALL', 'CONTROL', 'VARIANT_B']

let seq = 0
const nextKey = () => `r${++seq}`

function toDraft(sections) {
  const d = { ALL: [], CONTROL: [], VARIANT_B: [] }
  for (const s of [...sections].sort((a, b) => a.position - b.position)) {
    ;(d[s.variant] ?? d.ALL).push({ key: nextKey(), sectionType: s.sectionType, title: s.title ?? '' })
  }
  return d
}

function fromDraft(d) {
  return VARIANTS.flatMap((variant) =>
    d[variant].map((r, position) => ({
      variant,
      sectionType: r.sectionType,
      position,
      title: r.title.trim() || null,
    })),
  )
}

const props = defineProps({
  sections: { type: Array, required: true },
  editable: { type: Boolean, required: true },
  /** The campaign has an A/B test; without one only "Todas" is served. */
  experiment: { type: Boolean, default: false },
  /** The campaign is live, so edits mix with the results already measured. */
  measuring: { type: Boolean, default: false },
  pending: { type: Boolean, required: true },
  error: { type: null, default: null },
})

const emit = defineEmits(['save', 'types-change'])

const selected = ref('ALL')
const variant = computed(() => (props.experiment ? selected.value : 'ALL'))
const draft = ref(toDraft(props.sections))
const dragIndex = ref(null)
const overIndex = ref(null)
const adding = ref(false)

const original = computed(() => JSON.stringify(fromDraft(toDraft(props.sections))))
const dirty = computed(() => JSON.stringify(fromDraft(draft.value)) !== original.value)

const rows = computed(() => draft.value[variant.value])
const used = computed(() => new Set(rows.value.map((r) => r.sectionType)))
const unusedGroups = computed(() =>
  props.experiment ? [] : ['CONTROL', 'VARIANT_B'].filter((v) => draft.value[v].length > 0),
)
const sameGroups = computed(() => props.experiment && sameForBothGroups(draft.value))
const allUsed = computed(() => SECTION_TYPES.every((t) => used.value.has(t)))

function setRows(next) {
  draft.value = { ...draft.value, [variant.value]: next }
}

function move(from, to) {
  if (to < 0 || to >= rows.value.length || from === to) return
  const next = [...rows.value]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  setRows(next)
}

function updateTitle(key, title) {
  setRows(rows.value.map((x) => (x.key === key ? { ...x, title } : x)))
}

function removeRow(key) {
  setRows(rows.value.filter((x) => x.key !== key))
}

const newRow = (sectionType) => ({ key: nextKey(), sectionType, title: '' })

function copyFromAll() {
  setRows(draft.value.ALL.map((r) => ({ ...r, key: nextKey() })))
}

function addTypes(types) {
  setRows([...rows.value, ...types.map(newRow)])
  adding.value = false
}

/** Adds a section at the top of every variant in use: A/B variants replace "Todas" for their group. */
function addToAllVariants(type) {
  const next = { ...draft.value }
  const inUse = VARIANTS.filter((v) => next[v].length > 0)
  for (const v of inUse.length > 0 ? inUse : ['ALL']) {
    if (!next[v].some((r) => r.sectionType === type)) next[v] = [newRow(type), ...next[v]]
  }
  draft.value = next
}
defineExpose({ addToAllVariants })

watch(
  draft,
  (d) => emit('types-change', [...new Set(VARIANTS.flatMap((v) => d[v].map((r) => r.sectionType)))]),
  { immediate: true },
)

function onDragStart(i, e) {
  dragIndex.value = i
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'
}

function onDragOver(i, e) {
  if (dragIndex.value === null) return
  e.preventDefault()
  overIndex.value = i
}

function onDragLeave(i) {
  if (overIndex.value === i) overIndex.value = null
}

function onDrop(i) {
  if (dragIndex.value !== null) move(dragIndex.value, i)
  dragIndex.value = null
  overIndex.value = null
}

function onDragEnd() {
  dragIndex.value = null
  overIndex.value = null
}
</script>

<template>
  <Card title="Secções">
    <template v-if="editable" #actions>
      <button
        type="button"
        class="btn btn-sm btn-light"
        :disabled="!dirty || pending"
        @click="draft = toDraft(sections)"
      >
        Repor
      </button>
      <button
        type="button"
        class="btn btn-sm btn-primary"
        :disabled="!dirty || pending"
        @click="$emit('save', fromDraft(draft))"
      >
        <span v-if="pending" class="spinner-border spinner-border-sm me-1" />
        Guardar secções
      </button>
    </template>

    <div v-if="experiment" class="mb-3">
      <Tabs
        :value="variant"
        :options="VARIANTS.map((v) => ({ value: v, label: variantLabel(v), count: draft[v].length }))"
        @change="selected = $event"
      />
    </div>
    <p class="text-muted fs-13">
      {{
        variant === 'ALL'
          ? experiment
            ? 'Secções mostradas aos grupos que não têm secções próprias.'
            : 'Secções mostradas a todos os clientes.'
          : `Secções da experiência A/B (${variantLabel(variant)}). Quando existem, substituem as de “Todas” para esse grupo.`
      }}
      A ordem define a posição na página inicial. Cada tipo só pode aparecer uma vez{{ experiment ? ' por grupo' : '' }}.
    </p>
    <div v-if="unusedGroups.length > 0" class="alert alert-info py-2 fs-13">
      <Icon name="bx-info-circle" class="me-1" />
      Há secções guardadas para {{ unusedGroups.map(variantLabel).join(' e ') }}, mas não são mostradas porque o teste A/B
      está desligado.{{ rows.length === 0 && draft.CONTROL.length > 0 ? ' Como “Todas” está vazia, os clientes vêem as secções do Controlo (A).' : '' }}
    </div>
    <div v-if="sameGroups" class="alert alert-warning py-2 fs-13">
      <Icon name="bx-error" class="me-1" />
      Os dois grupos vêem as mesmas secções. Altere as da Variante B para o teste comparar alguma coisa.
    </div>
    <div v-if="experiment && measuring && dirty" class="alert alert-warning py-2 fs-13">
      <Icon name="bx-error" class="me-1" />
      O teste está a decorrer: os resultados vão misturar as secções antigas com as novas.
    </div>
    <ErrorAlert v-if="error !== null && error !== undefined" :error="error" />
    <div v-if="rows.length === 0" class="text-muted text-center py-3 border rounded mb-3">
      <template v-if="variant !== 'ALL' && effectiveRows(draft, variant).length > 0">
        <div>Este grupo vê as secções de “Todas”.</div>
        <button v-if="editable" type="button" class="btn btn-sm btn-light mt-2" @click="copyFromAll">
          <Icon name="bx-copy" class="me-1" /> Copiar de “Todas” para alterar
        </button>
      </template>
      <template v-else>Sem secções. Adicione as que quer mostrar na página inicial.</template>
    </div>
    <div class="d-flex flex-column gap-2 mb-3">
      <div
        v-for="(r, i) in rows"
        :key="r.key"
        :class="`section-row d-flex align-items-center gap-2${dragIndex === i ? ' dragging' : ''}${overIndex === i && dragIndex !== i ? ' drag-over' : ''}`"
        :draggable="editable"
        @dragstart="onDragStart(i, $event)"
        @dragover="onDragOver(i, $event)"
        @dragleave="onDragLeave(i)"
        @drop.prevent="onDrop(i)"
        @dragend="onDragEnd"
      >
        <Icon v-if="editable" name="bx-grid-vertical" class="drag-handle text-muted fs-18" />
        <span class="badge bg-light text-dark">{{ i + 1 }}</span>
        <Icon :name="sectionIcon(r.sectionType)" class="fs-18 text-muted" />
        <div class="flex-grow-1 min-w-0 fw-medium">{{ sectionLabel(r.sectionType) }}</div>
        <input
          class="form-control form-control-sm"
          style="max-width: 220px"
          placeholder="Título (opcional)"
          maxlength="80"
          :value="r.title"
          :disabled="!editable"
          aria-label="Título da secção"
          @input="updateTitle(r.key, $event.target.value)"
        />
        <div v-if="editable" class="btn-group btn-group-sm">
          <button type="button" class="btn btn-light" :disabled="i === 0" aria-label="Subir" @click="move(i, i - 1)">
            <Icon name="bx-chevron-up" />
          </button>
          <button
            type="button"
            class="btn btn-light"
            :disabled="i === rows.length - 1"
            aria-label="Descer"
            @click="move(i, i + 1)"
          >
            <Icon name="bx-chevron-down" />
          </button>
          <button type="button" class="btn btn-soft-danger" aria-label="Remover" @click="removeRow(r.key)">
            <Icon name="bx-trash" />
          </button>
        </div>
      </div>
    </div>
    <button
      v-if="editable"
      type="button"
      class="btn btn-sm btn-soft-primary"
      :disabled="allUsed"
      @click="adding = true"
    >
      <Icon name="bx-plus" /> {{ allUsed ? 'Todas as secções adicionadas' : 'Adicionar secções' }}
    </button>
    <div v-if="editable && dirty" class="text-warning fs-12 mt-2">Alterações por guardar.</div>
    <SectionCatalogModal
      v-if="adding"
      :used="used"
      :variant-name="variantLabel(variant)"
      @close="adding = false"
      @add="addTypes"
    />
  </Card>
</template>
