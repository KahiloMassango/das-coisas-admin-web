<script setup>
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { attributesApi } from '../../api/endpoints'
import { Card, Empty, ErrorAlert, Icon, Loading, StatusBadge } from '../../components/ui'
import ValueFormModal from './ValueFormModal.vue'

const HEX_RE = /^#[0-9a-fA-F]{6}$/

function hexOf(v) {
  const hex = v.metadata?.hex
  return typeof hex === 'string' && HEX_RE.test(hex) ? hex : null
}

const props = defineProps({
  attribute: { type: Object, required: true },
})

defineEmits(['edit'])

const { data: values, isLoading, error } = useQuery({
  queryKey: computed(() => ['attributes', props.attribute.id, 'values']),
  queryFn: () => attributesApi.values(props.attribute.id),
})

const editing = ref(null)
const sorted = computed(() =>
  [...(values.value ?? [])].sort((a, b) => a.sortOrder - b.sortOrder || a.value.localeCompare(b.value)),
)
</script>

<template>
  <Card no-body>
    <template #title>
      <span>
        {{ attribute.displayName }} <code class="fs-13">{{ attribute.code }}</code>
      </span>
    </template>
    <template #actions>
      <button type="button" class="btn btn-sm btn-soft-primary" @click="$emit('edit')">
        <Icon name="bx-edit" /> Editar atributo
      </button>
      <button type="button" class="btn btn-sm btn-primary" @click="editing = 'new'">
        <Icon name="bx-plus" /> Novo valor
      </button>
    </template>
    <div class="px-3 pt-2 text-muted fs-13">
      Valores em uso nunca são eliminados: desactive-os para os esconder de novas variantes (as existentes mantêm-nos).
    </div>
    <Loading v-if="isLoading" />
    <div v-else-if="error" class="p-3">
      <ErrorAlert :error="error" />
    </div>
    <Empty v-else-if="sorted.length === 0" icon="bx-list-ul" title="Sem valores" />
    <div v-else class="table-responsive">
      <table class="table align-middle mb-0 table-hover table-clickable">
        <thead class="bg-light-subtle">
          <tr>
            <th>Valor</th>
            <th v-if="attribute.isVisual">Cor</th>
            <th>Estado</th>
            <th class="text-end">Ordem</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="v in sorted"
            :key="v.id"
            :class="v.isActive ? undefined : 'opacity-50'"
            @click="editing = v"
          >
            <td class="fw-medium">{{ v.value }}</td>
            <td v-if="attribute.isVisual">
              <span v-if="hexOf(v)" class="d-inline-flex align-items-center gap-2">
                <span
                  class="rounded-circle border d-inline-block"
                  :style="{ width: '18px', height: '18px', background: hexOf(v) }"
                />
                <code class="fs-12">{{ hexOf(v) }}</code>
              </span>
              <span v-else class="text-muted">—</span>
            </td>
            <td>
              <StatusBadge kind="active" :value="v.isActive" />
            </td>
            <td class="text-end">{{ v.sortOrder }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </Card>
  <ValueFormModal
    v-if="editing"
    :attribute="attribute"
    :value="editing === 'new' ? null : editing"
    @close="editing = null"
  />
</template>
