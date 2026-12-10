<script setup>
import { computed, ref } from 'vue'
import { Icon } from '../../components/ui'

function parseList(raw) {
  const trimmed = raw.trim()
  if (!trimmed) return []
  try {
    const parsed = JSON.parse(trimmed)
    if (Array.isArray(parsed)) return parsed.map((v) => String(v))
  } catch {
    // Fallback for comma-separated plain text
  }
  return trimmed
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

const props = defineProps({
  modelValue: { type: String, required: true },
  invalid: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue'])

const draftItem = ref('')
const items = computed(() => parseList(props.modelValue))

function commit(next) {
  emit('update:modelValue', JSON.stringify(next))
}

function addItem() {
  const clean = draftItem.value.trim()
  if (!clean) return
  commit([...items.value, clean])
  draftItem.value = ''
}

function removeAt(idx) {
  commit(items.value.filter((_, i) => i !== idx))
}

function moveAt(idx, delta) {
  const target = idx + delta
  if (target < 0 || target >= items.value.length) return
  const next = [...items.value]
  ;[next[idx], next[target]] = [next[target], next[idx]]
  commit(next)
}
</script>

<template>
  <div :class="`border rounded p-2 ${invalid ? 'border-danger' : ''}`">
    <div class="input-group input-group-sm mb-2">
      <input
        v-model="draftItem"
        class="form-control"
        placeholder="Adicionar item…"
        @keydown.enter.prevent="addItem"
      />
      <button type="button" class="btn btn-soft-primary" :disabled="!draftItem.trim()" @click="addItem">
        <Icon name="bx-plus" /> Adicionar
      </button>
    </div>
    <div v-if="items.length === 0" class="text-muted fs-12">Lista vazia (<code>[]</code>).</div>
    <div v-else class="d-flex flex-wrap gap-1">
      <span
        v-for="(item, idx) in items"
        :key="`${idx}:${item}`"
        class="badge badge-soft-secondary d-inline-flex align-items-center gap-1 py-1 px-2 fs-12"
      >
        <span>{{ item }}</span>
        <button
          v-if="idx > 0"
          type="button"
          class="btn btn-link p-0 text-muted fs-12"
          aria-label="Mover para trás"
          @click="moveAt(idx, -1)"
        >
          <Icon name="bx-chevron-left" />
        </button>
        <button
          v-if="idx < items.length - 1"
          type="button"
          class="btn btn-link p-0 text-muted fs-12"
          aria-label="Mover para a frente"
          @click="moveAt(idx, 1)"
        >
          <Icon name="bx-chevron-right" />
        </button>
        <button
          type="button"
          class="btn-close ms-1"
          style="font-size: 0.55rem"
          aria-label="Remover item"
          @click="removeAt(idx)"
        />
      </span>
    </div>
  </div>
</template>
