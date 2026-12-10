<script setup>
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { attributesApi } from '../../api/endpoints'
import { Badge, Card, Empty, ErrorAlert, Icon, Loading, PageTitle } from '../../components/ui'
import AttributeFormModal from './AttributeFormModal.vue'
import ValuesCard from './ValuesCard.vue'

const { data: list, isLoading, error, refetch } = useQuery({
  queryKey: ['attributes'],
  queryFn: attributesApi.list,
})

const selectedId = ref(null)
const editing = ref(null)

const attrs = computed(() =>
  [...(list.value ?? [])].sort((a, b) => a.sortOrder - b.sortOrder || a.displayName.localeCompare(b.displayName)),
)
const selected = computed(() => attrs.value.find((a) => a.id === selectedId.value) ?? null)
</script>

<template>
  <PageTitle
    title="Atributos"
    subtitle="Atributos de variantes (Cor, Tamanho, Armazenamento…) e os seus valores. Ligue-os às categorias em Categorias."
    :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Catálogo' }, { label: 'Atributos' }]"
  >
    <template #actions>
      <button type="button" class="btn btn-primary" @click="editing = 'new'">
        <Icon name="bx-plus" class="me-1" /> Novo atributo
      </button>
    </template>
  </PageTitle>

  <div class="row">
    <div class="col-lg-5">
      <Card title="Atributos" no-body>
        <Loading v-if="isLoading" />
        <div v-else-if="error" class="p-3">
          <ErrorAlert :error="error" :on-retry="() => refetch()" />
        </div>
        <Empty v-else-if="attrs.length === 0" icon="bx-palette" title="Ainda não há atributos" />
        <div v-else class="list-group list-group-flush">
          <button
            v-for="a in attrs"
            :key="a.id"
            type="button"
            :class="`list-group-item list-group-item-action d-flex align-items-center gap-2${a.id === selectedId ? ' active' : ''}`"
            @click="selectedId = a.id"
          >
            <span class="flex-grow-1 text-start">
              <span class="fw-semibold">{{ a.displayName }}</span>
              {{ ' ' }}
              <code class="fs-12 opacity-75">{{ a.code }}</code>
            </span>
            <Badge v-if="a.isVisual" tone="info">visual</Badge>
            <span class="fs-12 opacity-75">#{{ a.sortOrder }}</span>
          </button>
        </div>
      </Card>
    </div>
    <div class="col-lg-7">
      <ValuesCard v-if="selected" :attribute="selected" @edit="editing = selected" />
      <div v-else class="card">
        <Empty icon="bx-pointer" title="Seleccione um atributo para gerir os valores" />
      </div>
    </div>
  </div>

  <AttributeFormModal
    v-if="editing"
    :attribute="editing === 'new' ? null : editing"
    @close="editing = null"
    @saved="
      (a) => {
        editing = null
        selectedId = a.id
      }
    "
  />
</template>
