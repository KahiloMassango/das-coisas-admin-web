<script setup>
import { onUnmounted, ref, watch } from 'vue'
import { Icon } from '../../components/ui'
import { useDropdown } from '../../components/layout/useDropdown'

defineProps({
  name: { type: String, required: true },
  canRemove: { type: Boolean, required: true },
  duplicating: { type: Boolean, default: false },
})
const emit = defineEmits(['duplicate', 'remove'])

const { open, setOpen, elRef } = useDropdown()
const position = ref({})

// Fixed position: the table scrolls horizontally and would clip an absolutely positioned menu.
function toggle(e) {
  if (!open.value) {
    const r = e.currentTarget.getBoundingClientRect()
    const right = `${document.documentElement.clientWidth - r.right}px`
    position.value =
      window.innerHeight - r.bottom < 120
        ? { '--menu-bottom': `${window.innerHeight - r.top + 4}px`, right }
        : { '--menu-top': `${r.bottom + 4}px`, right }
  }
  setOpen(!open.value)
}

const close = () => setOpen(false)
function detach() {
  window.removeEventListener('scroll', close, true)
  window.removeEventListener('resize', close)
}
watch(open, (isOpen) => {
  if (!isOpen) return detach()
  window.addEventListener('scroll', close, true)
  window.addEventListener('resize', close)
})
onUnmounted(detach)

function choose(event) {
  close()
  emit(event)
}
</script>

<template>
  <div ref="elRef" class="d-inline-block" @click.stop>
    <button
      type="button"
      class="btn btn-sm btn-light"
      :aria-label="`Mais acções para ${name}`"
      :aria-expanded="open"
      @click="toggle"
    >
      <Icon name="bx-dots-vertical-rounded" />
    </button>
    <div v-if="open" class="dropdown-menu show campaign-row-menu" :style="position">
      <button type="button" class="dropdown-item" :disabled="duplicating" @click="choose('duplicate')">
        <Icon name="bx-duplicate" class="me-1" /> Duplicar
      </button>
      <button v-if="canRemove" type="button" class="dropdown-item text-danger" @click="choose('remove')">
        <Icon name="bx-trash" class="me-1" /> Eliminar
      </button>
      <span v-else class="dropdown-item-text text-muted fs-12">Só rascunhos e arquivadas podem ser eliminados</span>
    </div>
  </div>
</template>
