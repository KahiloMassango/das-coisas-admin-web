<script setup>
import { Badge, Icon } from '../../components/ui'
import { formatDateTime } from '../../lib/format'
import DynamicSettingControl from './DynamicSettingControl.vue'

defineProps({
  setting: { type: Object, required: true },
  value: { type: String, required: true },
  dirty: { type: Boolean, required: true },
  error: { type: String, default: undefined },
  saving: { type: Boolean, required: true },
})

defineEmits(['change', 'save', 'revert-local', 'reset-default', 'history'])
</script>

<template>
  <div :class="`border rounded p-3 ${dirty ? 'border-primary bg-primary bg-opacity-10' : ''}`">
    <div class="row g-3 align-items-start">
      <div class="col-lg-5">
        <div class="d-flex flex-wrap align-items-center gap-2 mb-1">
          <code class="fw-semibold text-dark">{{ setting.key }}</code>
          <Badge v-if="setting.isOverridden" tone="warning">Personalizado</Badge>
          <span class="text-muted fs-11">v{{ setting.version }}</span>
        </div>
        <p class="text-muted fs-13 mb-1">{{ setting.description }}</p>
        <div class="fs-12 text-muted">
          <span v-if="setting.constraints" class="me-2">Limites: {{ setting.constraints }}</span>
          <span v-if="setting.isOverridden">
            · Padrão: <code>{{ setting.defaultValue }}</code>
          </span>
        </div>
      </div>

      <div class="col-lg-4">
        <DynamicSettingControl
          :setting="setting"
          :model-value="value"
          :invalid="!!error"
          @update:model-value="$emit('change', $event)"
        />
        <div v-if="error" class="invalid-feedback d-block">{{ error }}</div>
        <div v-if="setting.updatedAt" class="text-muted fs-11 mt-1">
          Actualizado em {{ formatDateTime(setting.updatedAt) }}
        </div>
      </div>

      <div class="col-lg-3 d-flex flex-wrap justify-content-lg-end gap-1">
        <button type="button" class="btn btn-sm btn-primary" :disabled="!dirty || saving" @click="$emit('save')">
          <span v-if="saving" class="spinner-border spinner-border-sm me-1" />
          Guardar
        </button>
        <button
          v-if="dirty"
          type="button"
          class="btn btn-sm btn-light"
          :disabled="saving"
          title="Descartar alteração"
          @click="$emit('revert-local')"
        >
          Desfazer
        </button>
        <button
          v-if="setting.isOverridden"
          type="button"
          class="btn btn-sm btn-soft-warning"
          :disabled="saving"
          @click="$emit('reset-default')"
        >
          Repor padrão
        </button>
        <button
          type="button"
          class="btn btn-sm btn-light"
          title="Ver histórico de alterações"
          @click="$emit('history')"
        >
          <Icon name="bx-history" /> Histórico
        </button>
      </div>
    </div>
  </div>
</template>
