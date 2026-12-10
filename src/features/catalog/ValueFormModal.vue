<script setup>
import { computed, ref } from 'vue'
import { ApiError } from '../../api/client'
import { attributesApi } from '../../api/endpoints'
import { ErrorAlert, Field, Modal } from '../../components/ui'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'

const HEX_RE = /^#[0-9a-fA-F]{6}$/

function hexOf(v) {
  const hex = v.metadata?.hex
  return typeof hex === 'string' && HEX_RE.test(hex) ? hex : null
}

const props = defineProps({
  attribute: { type: Object, required: true },
  value: { type: Object, default: null },
})

const emit = defineEmits(['close'])

const text = ref(props.value?.value ?? '')
const hex = ref(props.value ? (hexOf(props.value) ?? '') : '')
const isActive = ref(props.value?.isActive ?? true)
const sortOrder = ref(String(props.value?.sortOrder ?? 0))
const touched = ref(false)

const mutation = useApiMutation(
  () => {
    const metadata = { ...props.value?.metadata }
    if (props.attribute.isVisual && hex.value) metadata.hex = hex.value.toUpperCase()
    else delete metadata.hex
    const body = {
      value: text.value.trim(),
      metadata,
      isActive: isActive.value,
      sortOrder: Number(sortOrder.value) || 0,
    }
    return props.value
      ? attributesApi.updateValue(props.attribute.id, props.value.id, body)
      : attributesApi.createValue(props.attribute.id, body)
  },
  {
    invalidate: [['attributes', props.attribute.id, 'values'], ['category-attributes']],
    success: props.value ? 'Valor actualizado.' : 'Valor criado.',
    onSuccess: () => emit('close'),
  },
)

const server = computed(() => (mutation.error.value instanceof ApiError ? mutation.error.value.fieldErrors : {}))
const valueErr = computed(() => server.value.value ?? (touched.value && !text.value.trim() ? 'Obrigatório.' : undefined))
const hexErr = computed(() =>
  touched.value && hex.value && !HEX_RE.test(hex.value) ? 'Formato #RRGGBB.' : server.value.metadata,
)

function onSubmit() {
  touched.value = true
  if (!text.value.trim() || (hex.value && !HEX_RE.test(hex.value))) return
  mutation.mutate(undefined)
}
</script>

<template>
  <Modal
    open
    :title="value ? `Editar valor “${value.value}”` : `Novo valor de ${attribute.displayName}`"
    :on-submit="onSubmit"
    @close="$emit('close')"
  >
    <ErrorAlert
      v-if="mutation.error.value !== null && mutation.error.value !== undefined && Object.keys(server).length === 0"
      :error="mutation.error.value"
    />
    <Field label="Valor" required :error="valueErr" hint='Ex.: "Preto", "M", "128 GB".'>
      <input v-model="text" :class="inputCls(valueErr)" maxlength="100" autofocus />
    </Field>
    <Field v-if="attribute.isVisual" label="Cor (hex)" :error="hexErr">
      <div class="input-group">
        <input
          type="color"
          class="form-control form-control-color"
          :value="HEX_RE.test(hex) ? hex : '#000000'"
          aria-label="Escolher cor"
          @input="hex = $event.target.value.toUpperCase()"
        />
        <input
          :class="inputCls(hexErr)"
          placeholder="#000000"
          :value="hex"
          @input="hex = $event.target.value.trim()"
        />
      </div>
    </Field>
    <Field label="Ordem" :error="server.sortOrder">
      <input v-model="sortOrder" type="number" :class="inputCls(server.sortOrder)" />
    </Field>
    <div class="form-check form-switch">
      <input id="val-active" v-model="isActive" type="checkbox" class="form-check-input" />
      <label class="form-check-label" for="val-active">Activo (disponível para novas variantes)</label>
    </div>
    <template #footer>
      <button type="button" class="btn btn-light" @click="$emit('close')">Cancelar</button>
      <button type="submit" class="btn btn-primary" :disabled="mutation.isPending.value">Guardar</button>
    </template>
  </Modal>
</template>
