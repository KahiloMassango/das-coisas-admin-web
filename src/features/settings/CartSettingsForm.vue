<script setup>
import { computed, ref } from 'vue'
import { ApiError } from '../../api/client'
import { cartSettingsApi } from '../../api/endpoints'
import { ErrorAlert, Field } from '../../components/ui'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime } from '../../lib/format'

const props = defineProps({
  settings: { type: Object, required: true },
})

const max = ref(String(props.settings.maxItemsPerCart))

const save = useApiMutation((value) => cartSettingsApi.update(value, props.settings.version), {
  invalidate: [['cart-settings']],
  success: 'Definições do carrinho guardadas.',
})

const n = computed(() => Number(max.value))
const localErr = computed(() =>
  !Number.isInteger(n.value) || n.value < 1 || n.value > 500 ? 'Inteiro entre 1 e 500.' : undefined,
)
const serverErr = computed(() =>
  save.error.value instanceof ApiError ? save.error.value.fieldErrors.maxItemsPerCart : undefined,
)
const err = computed(() => serverErr.value ?? localErr.value)

function onSubmit() {
  if (!localErr.value) save.mutate(n.value)
}
</script>

<template>
  <form novalidate @submit.prevent="onSubmit">
    <ErrorAlert v-if="save.error.value !== null && save.error.value !== undefined && !serverErr" :error="save.error.value" />
    <Field
      label="Máximo de artigos por carrinho"
      :error="err"
      hint="Soma das quantidades de todas as linhas do carrinho."
    >
      <input v-model="max" type="number" min="1" max="500" :class="inputCls(err)" />
    </Field>
    <div class="d-flex align-items-center gap-2">
      <button
        type="submit"
        class="btn btn-primary"
        :disabled="save.isPending.value || !!localErr || n === settings.maxItemsPerCart"
      >
        Guardar
      </button>
      <span class="text-muted fs-12 ms-auto">
        Versão {{ settings.version }} · {{ formatDateTime(settings.updatedAt) }}
      </span>
    </div>
  </form>
</template>
