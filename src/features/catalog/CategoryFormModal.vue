<script setup>
import { computed, ref } from 'vue'
import { ApiError } from '../../api/client'
import { categoriesApi } from '../../api/endpoints'
import { ErrorAlert, Field, Modal } from '../../components/ui'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'

const props = defineProps({
  category: { type: Object, default: null },
  parentId: { type: String, default: null },
  roots: { type: Array, required: true },
})

const emit = defineEmits(['close', 'saved'])

const hasChildren = computed(() => (props.category?.children?.length ?? 0) > 0)
const form = ref({
  parentId: props.parentId ?? '',
  name: props.category?.name ?? '',
  slug: props.category?.slug ?? '',
  iconUrl: props.category?.iconUrl ?? '',
  isActive: props.category?.isActive ?? true,
  sortOrder: String(props.category?.sortOrder ?? 0),
})
const touched = ref(false)

const mutation = useApiMutation(
  (body) => (props.category ? categoriesApi.update(props.category.id, body) : categoriesApi.create(body)),
  {
    invalidate: [['categories'], ['category-attributes']],
    success: props.category ? 'Categoria actualizada.' : 'Categoria criada.',
    onSuccess: (c) => emit('saved', c.id),
  },
)

const server = computed(() => (mutation.error.value instanceof ApiError ? mutation.error.value.fieldErrors : {}))
const nameErr = computed(() => server.value.name ?? (touched.value && !form.value.name.trim() ? 'Obrigatório.' : undefined))

function onSubmit() {
  touched.value = true
  if (!form.value.name.trim()) return
  mutation.mutate({
    parentId: form.value.parentId || null,
    name: form.value.name.trim(),
    slug: form.value.slug.trim() || null,
    iconUrl: form.value.iconUrl.trim() || null,
    isActive: form.value.isActive,
    sortOrder: Number(form.value.sortOrder) || 0,
  })
}
</script>

<template>
  <Modal
    open
    :title="category ? `Editar ${category.name}` : parentId ? 'Nova sub-categoria' : 'Nova categoria'"
    :on-submit="onSubmit"
    @close="$emit('close')"
  >
    <ErrorAlert
      v-if="mutation.error.value !== null && mutation.error.value !== undefined && Object.keys(server).length === 0"
      :error="mutation.error.value"
    />
    <Field label="Nome" required :error="nameErr">
      <input v-model="form.name" :class="inputCls(nameErr)" maxlength="100" autofocus />
    </Field>
    <Field
      label="Categoria pai"
      :error="server.parentId"
      :hint="hasChildren ? 'Tem sub-categorias: não pode passar a sub-categoria (máximo 2 níveis).' : 'Vazio = categoria principal.'"
    >
      <select
        v-model="form.parentId"
        :class="inputCls(server.parentId, 'form-select')"
        :disabled="hasChildren"
      >
        <option value="">— Categoria principal —</option>
        <option v-for="r in roots" :key="r.id" :value="r.id">{{ r.name }}</option>
      </select>
    </Field>
    <div class="row">
      <div class="col-sm-8">
        <Field label="Slug" :error="server.slug" hint="Opcional; gerado a partir do nome quando vazio.">
          <input v-model="form.slug" :class="inputCls(server.slug)" maxlength="120" />
        </Field>
      </div>
      <div class="col-sm-4">
        <Field label="Ordem" :error="server.sortOrder">
          <input v-model="form.sortOrder" type="number" :class="inputCls(server.sortOrder)" />
        </Field>
      </div>
    </div>
    <Field label="URL do ícone" :error="server.iconUrl">
      <input v-model="form.iconUrl" :class="inputCls(server.iconUrl)" maxlength="500" placeholder="https://…" />
    </Field>
    <div class="form-check form-switch">
      <input id="cat-active" v-model="form.isActive" type="checkbox" class="form-check-input" />
      <label class="form-check-label" for="cat-active">Activa (visível na loja)</label>
    </div>
    <template #footer>
      <button type="button" class="btn btn-light" @click="$emit('close')">Cancelar</button>
      <button type="submit" class="btn btn-primary" :disabled="mutation.isPending.value">Guardar</button>
    </template>
  </Modal>
</template>
