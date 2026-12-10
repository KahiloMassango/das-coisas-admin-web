<script setup>
import { computed, ref } from 'vue'
import { ApiError } from '../../api/client'
import { attributesApi } from '../../api/endpoints'
import { ErrorAlert, Field, Modal } from '../../components/ui'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'

const CODE_RE = /^[A-Z][A-Z0-9_]*$/

const props = defineProps({
  attribute: { type: Object, default: null },
})

const emit = defineEmits(['close', 'saved'])

const code = ref(props.attribute?.code ?? '')
const displayName = ref(props.attribute?.displayName ?? '')
const isVisual = ref(props.attribute?.isVisual ?? false)
const sortOrder = ref(String(props.attribute?.sortOrder ?? 0))
const touched = ref(false)

const mutation = useApiMutation(
  () => {
    const body = { displayName: displayName.value.trim(), isVisual: isVisual.value, sortOrder: Number(sortOrder.value) || 0 }
    // `code` is immutable after creation (spec 16.11): only sent on create.
    return props.attribute
      ? attributesApi.update(props.attribute.id, body)
      : attributesApi.create({ ...body, code: code.value.trim() })
  },
  {
    invalidate: [['attributes'], ['category-attributes']],
    success: props.attribute ? 'Atributo actualizado.' : 'Atributo criado.',
    onSuccess: (a) => emit('saved', a),
  },
)

const server = computed(() => (mutation.error.value instanceof ApiError ? mutation.error.value.fieldErrors : {}))
const codeErr = computed(
  () =>
    server.value.code ??
    (touched.value && !props.attribute && !CODE_RE.test(code.value.trim())
      ? 'Maiúsculas, dígitos e _ (ex.: COLOR, SHOE_SIZE).'
      : undefined),
)
const nameErr = computed(
  () => server.value.displayName ?? (touched.value && !displayName.value.trim() ? 'Obrigatório.' : undefined),
)

function onSubmit() {
  touched.value = true
  if ((!props.attribute && !CODE_RE.test(code.value.trim())) || !displayName.value.trim()) return
  mutation.mutate(undefined)
}
</script>

<template>
  <Modal
    open
    :title="attribute ? `Editar ${attribute.displayName}` : 'Novo atributo'"
    :on-submit="onSubmit"
    @close="$emit('close')"
  >
    <ErrorAlert
      v-if="mutation.error.value !== null && mutation.error.value !== undefined && Object.keys(server).length === 0"
      :error="mutation.error.value"
    />
    <Field
      label="Código"
      :required="!attribute"
      :error="codeErr"
      :hint="attribute ? 'O código não pode ser alterado depois de criado (usado pelas apps).' : 'Estável; usado pelas apps.'"
    >
      <input
        :class="inputCls(codeErr)"
        maxlength="50"
        :value="code"
        :disabled="!!attribute"
        :autofocus="!attribute"
        @input="code = $event.target.value.toUpperCase().replace(/\s+/g, '_')"
      />
    </Field>
    <Field label="Nome apresentado" required :error="nameErr" hint='Ex.: "Cor", "Tamanho".'>
      <input v-model="displayName" :class="inputCls(nameErr)" maxlength="50" :autofocus="!!attribute" />
    </Field>
    <Field label="Ordem" :error="server.sortOrder">
      <input v-model="sortOrder" type="number" :class="inputCls(server.sortOrder)" />
    </Field>
    <div class="form-check form-switch">
      <input id="attr-visual" v-model="isVisual" type="checkbox" class="form-check-input" />
      <label class="form-check-label" for="attr-visual">
        Visual — mostrado como amostras e usado para agrupar imagens (ex.: Cor)
      </label>
    </div>
    <template #footer>
      <button type="button" class="btn btn-light" @click="$emit('close')">Cancelar</button>
      <button type="submit" class="btn btn-primary" :disabled="mutation.isPending.value">Guardar</button>
    </template>
  </Modal>
</template>
