<script setup>
import { computed, ref } from 'vue'
import { Card, ErrorAlert, Icon, Tabs } from '../../components/ui'
import { SECTION_TYPES, sectionLabel, variantLabel } from '../../lib/labels'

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
  pending: { type: Boolean, required: true },
  error: { type: null, default: null },
})

defineEmits(['save'])

const variant = ref('ALL')
const draft = ref(toDraft(props.sections))
const dragIndex = ref(null)
const overIndex = ref(null)
const adding = ref('')

const original = computed(() => JSON.stringify(fromDraft(toDraft(props.sections))))
const dirty = computed(() => JSON.stringify(fromDraft(draft.value)) !== original.value)

const rows = computed(() => draft.value[variant.value])
const used = computed(() => new Set(rows.value.map((r) => r.sectionType)))
const availableTypes = computed(() => SECTION_TYPES.filter((t) => !used.value.has(t)))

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

function addRow() {
  if (!adding.value) return
  setRows([...rows.value, { key: nextKey(), sectionType: adding.value, title: '' }])
  adding.value = ''
}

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

    <div class="mb-3">
      <Tabs
        :value="variant"
        :options="VARIANTS.map((v) => ({ value: v, label: variantLabel(v), count: draft[v].length }))"
        @change="variant = $event"
      />
    </div>
    <p class="text-muted fs-13">
      {{
        variant === 'ALL'
          ? 'Secções mostradas a todos os utilizadores.'
          : `Secções da experiência A/B (${variantLabel(variant)}). Quando existem, substituem as de “Todas” para esse grupo.`
      }}
      A ordem define a posição na página inicial. Cada tipo só pode aparecer uma vez por variante.
    </p>
    <ErrorAlert v-if="error !== null && error !== undefined" :error="error" />
    <div v-if="rows.length === 0" class="text-muted text-center py-3 border rounded mb-3">
      Sem secções nesta variante.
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
        <div class="flex-grow-1 min-w-0">
          <div class="fw-medium">{{ sectionLabel(r.sectionType) }}</div>
          <code class="fs-11 text-muted">{{ r.sectionType }}</code>
        </div>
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
    <div v-if="editable" class="d-flex gap-2">
      <select v-model="adding" class="form-select form-select-sm">
        <option value="">Adicionar secção…</option>
        <option v-for="t in availableTypes" :key="t" :value="t">{{ sectionLabel(t) }}</option>
      </select>
      <button type="button" class="btn btn-sm btn-soft-primary text-nowrap" :disabled="!adding" @click="addRow">
        <Icon name="bx-plus" /> Adicionar
      </button>
    </div>
    <div v-if="editable && dirty" class="text-warning fs-12 mt-2">Alterações por guardar.</div>
  </Card>
</template>
