<script setup>
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { categoriesApi } from '../../api/endpoints'
import { Card, ConfirmModal, Empty, ErrorAlert, Icon, Loading, PageTitle, StatusBadge } from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import AttributeLinksEditor from './AttributeLinksEditor.vue'
import CategoryFormModal from './CategoryFormModal.vue'
import CategoryRow from './CategoryRow.vue'

function flatten(nodes) {
  return nodes.flatMap((n) => [n, ...flatten(n.children ?? [])])
}

function sortNodes(nodes) {
  return [...nodes].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
}

const { data: tree, isLoading, error, refetch } = useQuery({
  queryKey: ['categories', 'tree'],
  queryFn: categoriesApi.tree,
})

const selectedId = ref(null)
const editing = ref(null)
const deleting = ref(null)

const all = computed(() => flatten(tree.value ?? []))
const selected = computed(() => all.value.find((c) => c.id === selectedId.value) ?? null)
const sortedRoots = computed(() => sortNodes(tree.value ?? []))

const remove = useApiMutation((id) => categoriesApi.remove(id), {
  invalidate: [['categories']],
  success: 'Categoria eliminada.',
  onSuccess: () => {
    deleting.value = null
    selectedId.value = null
  },
})
</script>

<template>
  <PageTitle
    title="Categorias"
    subtitle="Taxonomia global: categorias principais e sub-categorias (profundidade máxima 2) e atributos de variantes."
    :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Catálogo' }, { label: 'Categorias' }]"
  >
    <template #actions>
      <button type="button" class="btn btn-primary" @click="editing = { category: null, parentId: null }">
        <Icon name="bx-plus" class="me-1" /> Nova categoria
      </button>
    </template>
  </PageTitle>

  <div class="row">
    <div class="col-lg-5">
      <Card title="Árvore" no-body>
        <Loading v-if="isLoading" />
        <div v-else-if="error" class="p-3">
          <ErrorAlert :error="error" :on-retry="() => refetch()" />
        </div>
        <Empty v-else-if="(tree ?? []).length === 0" icon="bx-category" title="Ainda não há categorias" />
        <div v-else class="list-group list-group-flush">
          <div v-for="root in sortedRoots" :key="root.id">
            <CategoryRow :node="root" :depth="0" :active="root.id === selectedId" @select="selectedId = $event" />
            <CategoryRow
              v-for="child in sortNodes(root.children ?? [])"
              :key="child.id"
              :node="child"
              :depth="1"
              :active="child.id === selectedId"
              @select="selectedId = $event"
            />
          </div>
        </div>
      </Card>
    </div>

    <div class="col-lg-7">
      <template v-if="selected">
        <Card>
          <template #title>
            <span class="d-inline-flex align-items-center gap-2">
              {{ selected.name }} <StatusBadge kind="active" :value="selected.isActive" />
            </span>
          </template>
          <template #actions>
            <button
              v-if="!selected.parentId"
              type="button"
              class="btn btn-sm btn-soft-primary"
              @click="editing = { category: null, parentId: selected.id }"
            >
              <Icon name="bx-plus" /> Sub-categoria
            </button>
            <button
              type="button"
              class="btn btn-sm btn-soft-primary"
              @click="editing = { category: selected, parentId: selected.parentId }"
            >
              <Icon name="bx-edit" /> Editar
            </button>
            <button
              type="button"
              class="btn btn-sm btn-soft-danger"
              @click="
                () => {
                  remove.reset()
                  deleting = selected
                }
              "
            >
              <Icon name="bx-trash" /> Eliminar
            </button>
          </template>
          <div class="row fs-13">
            <div class="col-sm-6">
              <span class="text-muted">Slug:</span> <code>{{ selected.slug }}</code>
            </div>
            <div class="col-sm-6">
              <span class="text-muted">Ordem:</span> {{ selected.sortOrder }}
            </div>
            <div class="col-12 mt-1">
              <span class="text-muted">Pai:</span>
              {{ all.find((c) => c.id === selected.parentId)?.name ?? '— (categoria principal)' }}
            </div>
          </div>
        </Card>
        <AttributeLinksEditor
          :key="selected.id"
          :category="selected"
          :parent="all.find((c) => c.id === selected.parentId) ?? null"
        />
      </template>
      <div v-else class="card">
        <Empty icon="bx-pointer" title="Seleccione uma categoria">
          Veja os detalhes e configure os atributos (Cor, Tamanho…) usados pelas variantes dos produtos.
        </Empty>
      </div>
    </div>
  </div>

  <CategoryFormModal
    v-if="editing"
    :category="editing.category"
    :parent-id="editing.parentId"
    :roots="(tree ?? []).filter((r) => r.id !== editing.category?.id)"
    @close="editing = null"
    @saved="
      (id) => {
        editing = null
        selectedId = id
      }
    "
  />
  <ConfirmModal
    :open="!!deleting"
    title="Eliminar categoria"
    tone="danger"
    confirm-label="Eliminar"
    :pending="remove.isPending.value"
    :error="remove.error.value"
    @close="deleting = null"
    @confirm="() => deleting && remove.mutate(deleting.id)"
  >
    <template #message>
      Eliminar <strong>{{ deleting?.name }}</strong>? Só é possível quando a categoria não tem produtos. Em alternativa, desactive-a.
    </template>
  </ConfirmModal>
</template>
