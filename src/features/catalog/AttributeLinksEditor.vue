<script setup>
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { request } from '../../api/client'
import { attributesApi, categoriesApi } from '../../api/endpoints'
import { Badge, Card, ErrorAlert, Icon, Loading } from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'

const props = defineProps({
  category: { type: Object, required: true },
  parent: { type: Object, default: null },
})

const effectiveAttributes = (categoryId) => request(`/categories/${categoryId}/attributes`)

const qc = useQueryClient()
const { data: attributes, isLoading: attrsLoading } = useQuery({
  queryKey: ['attributes'],
  queryFn: attributesApi.list,
})
const { data: own, isLoading: ownLoading, error: ownError } = useQuery({
  queryKey: computed(() => ['category-attributes', props.category.id]),
  queryFn: () => effectiveAttributes(props.category.id),
})
const { data: inherited, isLoading: inheritedLoading } = useQuery({
  queryKey: computed(() => ['category-attributes', props.parent?.id]),
  queryFn: () => effectiveAttributes(props.parent.id),
  enabled: computed(() => !!props.parent),
})

const inheritedIds = computed(() => new Set((inherited.value ?? []).map((a) => a.id)))
const rows = ref(null)
const adding = ref('')
const lastSeed = ref(null)

const initialRows = computed(() =>
  own.value && (!props.parent || inherited.value)
    ? own.value.filter((a) => !inheritedIds.value.has(a.id)).map((a) => ({ attributeId: a.id, isRequired: a.isRequired }))
    : null,
)
const seedKey = computed(() => (initialRows.value ? JSON.stringify(initialRows.value) : null))

watch(
  seedKey,
  (k) => {
    if (k !== null && k !== lastSeed.value) {
      lastSeed.value = k
      rows.value = JSON.parse(k)
    }
  },
  { immediate: true },
)

const save = useApiMutation(
  (links) => categoriesApi.replaceAttributes(props.category.id, links.map((l, i) => ({ ...l, sortOrder: i }))),
  {
    success: 'Atributos da categoria guardados.',
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['category-attributes'] }),
  },
)

const byId = computed(() => new Map((attributes.value ?? []).map((a) => [a.id, a])))
const available = computed(() =>
  (attributes.value ?? []).filter(
    (a) => !rows.value?.some((r) => r.attributeId === a.id) && !inheritedIds.value.has(a.id),
  ),
)
const visualCount = computed(
  () =>
    (rows.value ?? []).filter((r) => byId.value.get(r.attributeId)?.isVisual).length +
    (inherited.value ?? []).filter((a) => a.isVisual).length,
)

function move(i, delta) {
  if (!rows.value) return
  const next = [...rows.value]
  const j = i + delta
  if (j < 0 || j >= next.length) return
  ;[next[i], next[j]] = [next[j], next[i]]
  rows.value = next
}

function toggleRequired(attributeId, checked) {
  if (!rows.value) return
  rows.value = rows.value.map((x) => (x.attributeId === attributeId ? { ...x, isRequired: checked } : x))
}

function removeRow(attributeId) {
  if (!rows.value) return
  rows.value = rows.value.filter((x) => x.attributeId !== attributeId)
}

function addRow() {
  if (!adding.value || !rows.value) return
  rows.value = [...rows.value, { attributeId: adding.value, isRequired: true }]
  adding.value = ''
}

const loading = computed(() => ownLoading.value || attrsLoading.value || (!!props.parent && inheritedLoading.value))
</script>

<template>
  <Card title="Atributos de variantes">
    <template #actions>
      <button
        type="button"
        class="btn btn-sm btn-primary"
        :disabled="!rows || save.isPending.value"
        @click="rows && save.mutate(rows)"
      >
        <span v-if="save.isPending.value" class="spinner-border spinner-border-sm me-1" />
        Guardar atributos
      </button>
    </template>
    <p class="text-muted fs-13">
      Atributos permitidos = os desta categoria ∪ os da categoria pai. As variantes têm de indicar um valor para cada atributo
      obrigatório. A alteração é rejeitada se tornar inválidas variantes activas existentes.
    </p>
    <ErrorAlert v-if="ownError" :error="ownError" />
    <ErrorAlert v-if="save.error.value !== null && save.error.value !== undefined" :error="save.error.value" />
    <div v-if="visualCount > 1" class="alert alert-warning fs-13">
      No máximo um atributo visual (ex.: Cor) por categoria — usado para agrupar imagens.
    </div>
    <Loading v-if="loading || !rows" />
    <template v-else>
      <div v-if="(inherited ?? []).length > 0" class="mb-3">
        <div class="text-muted fs-12 text-uppercase mb-1">Herdados de {{ parent?.name }}</div>
        <div v-for="a in inherited ?? []" :key="a.id" class="d-flex align-items-center gap-2 py-1 opacity-75">
          <Icon name="bx-lock" class="text-muted" />
          <span class="fw-medium">{{ a.displayName }}</span>
          <code class="fs-12">{{ a.code }}</code>
          <Badge v-if="a.isVisual" tone="info">visual</Badge>
          <span class="ms-auto fs-13">{{ a.isRequired ? 'Obrigatório' : 'Opcional' }}</span>
        </div>
      </div>
      <p v-if="rows.length === 0" class="text-muted mb-3">
        Sem atributos próprios. Produtos sem opções têm uma variante única (“Padrão”).
      </p>
      <div v-else class="d-flex flex-column gap-2 mb-3">
        <div v-for="(r, i) in rows" :key="r.attributeId" class="section-row d-flex align-items-center gap-2">
          <div class="btn-group-vertical btn-group-sm">
            <button type="button" class="btn btn-light py-0" :disabled="i === 0" aria-label="Subir" @click="move(i, -1)">
              <Icon name="bx-chevron-up" />
            </button>
            <button
              type="button"
              class="btn btn-light py-0"
              :disabled="i === rows.length - 1"
              aria-label="Descer"
              @click="move(i, 1)"
            >
              <Icon name="bx-chevron-down" />
            </button>
          </div>
          <div class="flex-grow-1">
            <span class="fw-medium">{{ byId.get(r.attributeId)?.displayName ?? r.attributeId }}</span>
            {{ ' ' }}
            <code class="fs-12">{{ byId.get(r.attributeId)?.code }}</code>
            <Badge v-if="byId.get(r.attributeId)?.isVisual" tone="info" class-name="ms-1">visual</Badge>
          </div>
          <div class="form-check form-switch mb-0">
            <input
              :id="`req-${r.attributeId}`"
              type="checkbox"
              class="form-check-input"
              :checked="r.isRequired"
              @change="toggleRequired(r.attributeId, $event.target.checked)"
            />
            <label class="form-check-label fs-13" :for="`req-${r.attributeId}`">Obrigatório</label>
          </div>
          <button
            type="button"
            class="btn btn-sm btn-soft-danger"
            aria-label="Remover"
            @click="removeRow(r.attributeId)"
          >
            <Icon name="bx-x" />
          </button>
        </div>
      </div>
      <div class="d-flex gap-2">
        <select v-model="adding" class="form-select form-select-sm">
          <option value="">Adicionar atributo…</option>
          <option v-for="a in available" :key="a.id" :value="a.id">
            {{ a.displayName }} ({{ a.code }}){{ a.isVisual ? ' · visual' : '' }}
          </option>
        </select>
        <button
          type="button"
          class="btn btn-sm btn-soft-primary text-nowrap"
          :disabled="!adding"
          @click="addRow"
        >
          <Icon name="bx-plus" /> Adicionar
        </button>
      </div>
    </template>
  </Card>
</template>
