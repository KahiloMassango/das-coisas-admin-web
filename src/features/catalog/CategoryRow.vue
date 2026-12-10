<script setup>
import { Badge, Icon } from '../../components/ui'

defineProps({
  node: { type: Object, required: true },
  depth: { type: Number, required: true },
  active: { type: Boolean, required: true },
})

defineEmits(['select'])
</script>

<template>
  <button
    type="button"
    :class="`list-group-item list-group-item-action d-flex align-items-center gap-2${active ? ' active' : ''}`"
    :style="{ paddingLeft: depth ? '40px' : undefined }"
    @click="$emit('select', node.id)"
  >
    <img v-if="node.iconUrl" :src="node.iconUrl" alt="" width="22" height="22" class="rounded object-fit-cover" />
    <Icon v-else :name="depth ? 'bx-subdirectory-right' : 'bx-folder'" class="fs-18 opacity-75" />
    <span class="flex-grow-1 text-start">
      <span :class="depth ? '' : 'fw-semibold'">{{ node.name }}</span>
      <span v-if="!depth && (node.children?.length ?? 0) > 0" class="fs-12 opacity-75 ms-1">
        ({{ node.children.length }})
      </span>
    </span>
    <Badge v-if="!node.isActive" tone="secondary">Inactiva</Badge>
  </button>
</template>
