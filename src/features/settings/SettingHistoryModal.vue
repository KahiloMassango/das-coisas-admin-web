<script setup>
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { platformSettingsApi } from '../../api/endpoints'
import { Badge, Empty, ErrorAlert, KeyValue, KeyValueRow, Loading, Modal } from '../../components/ui'
import { formatDateTime, shortId } from '../../lib/format'

const props = defineProps({
  settingKey: { type: String, required: true },
})

defineEmits(['close'])

const { data, isLoading, error, refetch } = useQuery({
  queryKey: computed(() => ['platform-settings', 'detail', props.settingKey]),
  queryFn: () => platformSettingsApi.get(props.settingKey),
})
</script>

<template>
  <Modal open size="lg" @close="$emit('close')">
    <template #title>
      <span>
        Histórico — <code>{{ settingKey }}</code>
      </span>
    </template>
    <Loading v-if="isLoading" />
    <ErrorAlert v-else-if="error || !data" :error="error" :on-retry="() => refetch()" />
    <template v-else>
      <div class="p-3 bg-light-subtle rounded border mb-3">
        <p class="fs-13 mb-2">{{ data.setting.description }}</p>
        <KeyValue>
          <KeyValueRow label="Valor actual">
            <code>{{ data.setting.currentValue }}</code>
          </KeyValueRow>
          <KeyValueRow label="Valor padrão">
            <code>{{ data.setting.defaultValue }}</code>
          </KeyValueRow>
          <KeyValueRow label="Restrições" :value="data.setting.constraints || '—'" />
          <KeyValueRow label="Estado">
            <Badge v-if="data.setting.isOverridden" tone="warning">Personalizado</Badge>
            <Badge v-else tone="secondary">Padrão</Badge>
          </KeyValueRow>
          <KeyValueRow label="Versão" :value="`v${data.setting.version}`" />
        </KeyValue>
      </div>

      <h6 class="fw-semibold mb-2">Alterações recentes</h6>
      <Empty v-if="data.recentAudit.length === 0" icon="bx-history" title="Sem alterações registadas" />
      <div v-else class="table-responsive border rounded">
        <table class="table table-sm align-middle mb-0">
          <thead class="bg-light-subtle">
            <tr>
              <th>Data</th>
              <th>Alteração</th>
              <th>Autor</th>
              <th>Motivo</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="a in data.recentAudit" :key="a.id">
              <td class="text-nowrap fs-12">{{ formatDateTime(a.changedAt) }}</td>
              <td class="fs-12">
                <code class="text-muted">{{ a.oldValue ?? '—' }}</code> → <code>{{ a.newValue }}</code>
              </td>
              <td class="fs-12">
                <code>{{ shortId(a.changedById) }}</code>
              </td>
              <td class="fs-12">{{ a.reason || '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
    <template #footer>
      <button type="button" class="btn btn-light" @click="$emit('close')">Fechar</button>
    </template>
  </Modal>
</template>
