<script setup>
import { computed, ref } from 'vue'
import { Icon, Modal } from '../../components/ui'
import { sectionLabel } from '../../lib/labels'
import { SECTION_GROUPS } from './sectionCatalog'

const props = defineProps({
  /** Section types already in the variant being edited. */
  used: { type: Set, required: true },
  variantName: { type: String, required: true },
})

const emit = defineEmits(['close', 'add'])

const picked = ref([])
const submitLabel = computed(() => {
  const n = picked.value.length
  return n === 0 ? 'Adicionar' : `Adicionar ${n} ${n === 1 ? 'secção' : 'secções'}`
})

function onSubmit() {
  if (picked.value.length > 0) emit('add', picked.value)
}
</script>

<template>
  <Modal open size="lg" title="Adicionar secções" :on-submit="onSubmit" @close="$emit('close')">
    <p class="text-muted fs-13">
      Escolha uma ou mais secções para “{{ variantName }}”. São adicionadas no fim e pode reordená-las depois.
    </p>
    <div v-for="g in SECTION_GROUPS" :key="g.label" class="mb-3">
      <h6 class="text-muted fs-13">{{ g.label }}</h6>
      <div class="row g-2">
        <div v-for="s in g.items" :key="s.type" class="col-md-6">
          <label
            :class="[
              'section-option',
              { 'is-picked': picked.includes(s.type), 'is-used': props.used.has(s.type) },
            ]"
          >
            <Icon :name="s.icon" class="fs-22 flex-shrink-0" />
            <span class="flex-grow-1 min-w-0">
              <span class="d-block fw-medium">{{ sectionLabel(s.type) }}</span>
              <span class="d-block text-muted fs-12">{{ s.description }}</span>
            </span>
            <span v-if="props.used.has(s.type)" class="badge bg-light text-dark">Adicionada</span>
            <input v-else v-model="picked" type="checkbox" class="form-check-input flex-shrink-0" :value="s.type" />
          </label>
        </div>
      </div>
    </div>
    <template #footer>
      <button type="button" class="btn btn-light" @click="$emit('close')">Cancelar</button>
      <button type="submit" class="btn btn-primary" :disabled="picked.length === 0">{{ submitLabel }}</button>
    </template>
  </Modal>
</template>
