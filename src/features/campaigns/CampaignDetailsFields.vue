<script setup>
import { computed } from 'vue'
import { ApiError } from '../../api/client'
import { ErrorAlert, Field } from '../../components/ui'
import { inputCls } from '../../components/ui/helpers'
import { themeLabel } from '../../lib/labels'
import { THEMES, detailsProblems } from './campaignDetails'

const props = defineProps({
  modelValue: { type: Object, required: true },
  touched: { type: Boolean, required: true },
  error: { type: null, default: null },
  disabled: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue'])

const server = computed(() => (props.error instanceof ApiError ? props.error.fieldErrors : {}))
const local = computed(() => (props.touched ? detailsProblems(props.modelValue) : {}))
function err(k) {
  return server.value[k] ?? local.value[k]
}
function set(k, v) {
  emit('update:modelValue', { ...props.modelValue, [k]: v })
}
</script>

<template>
  <fieldset :disabled="disabled">
    <ErrorAlert
      v-if="error !== null && error !== undefined && Object.keys(server).length === 0"
      :error="error"
    />
    <div class="row">
      <div class="col-md-8">
        <Field label="Nome" required :error="err('name')">
          <input
            :class="inputCls(err('name'))"
            maxlength="120"
            :value="modelValue.name"
            @input="set('name', $event.target.value)"
          />
        </Field>
      </div>
      <div class="col-md-4">
        <Field label="Tema" required :error="err('theme')">
          <select
            :class="inputCls(err('theme'), 'form-select')"
            :value="modelValue.theme"
            @change="set('theme', $event.target.value)"
          >
            <option v-for="t in THEMES" :key="t" :value="t">{{ themeLabel(t) }}</option>
          </select>
        </Field>
      </div>
      <div class="col-md-4">
        <Field label="Prioridade" :error="err('priority')" hint="Maior ganha quando há sobreposição.">
          <input
            type="number"
            :class="inputCls(err('priority'))"
            :value="modelValue.priority"
            @input="set('priority', $event.target.value)"
          />
        </Field>
      </div>
      <div class="col-md-4">
        <Field label="Início (Luanda)" :required="!modelValue.isDefault" :error="err('startsAt')">
          <input
            type="datetime-local"
            :class="inputCls(err('startsAt'))"
            :value="modelValue.startsAt"
            @input="set('startsAt', $event.target.value)"
          />
        </Field>
      </div>
      <div class="col-md-4">
        <Field label="Fim (Luanda)" :required="!modelValue.isDefault" :error="err('endsAt')">
          <input
            type="datetime-local"
            :class="inputCls(err('endsAt'))"
            :value="modelValue.endsAt"
            @input="set('endsAt', $event.target.value)"
          />
        </Field>
      </div>
    </div>
    <div class="form-check form-switch">
      <input
        id="camp-default"
        type="checkbox"
        class="form-check-input"
        :checked="modelValue.isDefault"
        @change="set('isDefault', $event.target.checked)"
      />
      <label class="form-check-label" for="camp-default">
        Layout padrão (sem datas; usado quando nenhuma campanha está activa — publicar substitui o padrão actual)
      </label>
    </div>
  </fieldset>
</template>
