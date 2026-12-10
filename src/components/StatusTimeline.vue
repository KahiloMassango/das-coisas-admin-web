<script setup>
import { computed } from 'vue'
import { formatDateTime } from '../lib/format'
import { actorLabel, statusLabel } from '../lib/labels'

const props = defineProps({
  entries: { type: Array, required: true },
  kind: { type: String, default: 'delivery' },
})

const sorted = computed(() => [...props.entries].sort((a, b) => a.createdAt.localeCompare(b.createdAt)))
</script>

<template>
  <p v-if="entries.length === 0" class="text-muted mb-0">Sem histórico.</p>
  <ul v-else class="timeline-list">
    <li v-for="(h, i) in sorted" :key="i">
      <div class="d-flex flex-wrap justify-content-between gap-2">
        <span class="fw-medium text-dark">
          {{ h.fromStatus ? `${statusLabel(kind, h.fromStatus)[0]} → ` : '' }}{{ statusLabel(kind, h.toStatus)[0] }}
        </span>
        <span class="text-muted fs-12">{{ formatDateTime(h.createdAt) }}</span>
      </div>
      <div class="text-muted fs-13">
        {{ actorLabel(h.actorType) }}{{ h.reason ? ` · ${h.reason}` : '' }}
      </div>
      <div v-if="h.note" class="fs-13">“{{ h.note }}”</div>
    </li>
  </ul>
</template>
