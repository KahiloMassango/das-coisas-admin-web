<script setup>
import { computed, ref, watch } from 'vue'
import {
  BANNER_DESTINATIONS,
  DESTINATIONS,
  MAX_DEEP_LINK,
  buildDeepLink,
  isUnreadableByApp,
  parseDeepLink,
} from '../../lib/deepLinks'
import { Icon } from '../ui'
import { inputCls } from '../ui/helpers'
import TargetSearch from './TargetSearch.vue'
import TargetSummary from './TargetSummary.vue'

const props = defineProps({
  modelValue: { type: String, required: true },
  /** Destination types offered; a stored link of another known type is still shown. */
  types: { type: Array, default: () => BANNER_DESTINATIONS },
  error: { type: String, default: undefined },
  disabled: { type: Boolean, default: false },
  /** Offers "Nenhum" to clear the link. */
  optional: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue', 'incomplete'])

const parsed = computed(() => parseDeepLink(props.modelValue))
const type = ref(parsed.value?.type ?? null)
const advanced = ref(!!props.modelValue && !parsed.value)
let lastEmitted = props.modelValue

// Only follow changes made outside (form reset, another record): our own '' means "target not chosen yet".
watch(
  () => props.modelValue,
  (link) => {
    if (link === lastEmitted) return
    lastEmitted = link
    type.value = parsed.value?.type ?? null
    advanced.value = !!link && !parsed.value
  },
)

const options = computed(() =>
  DESTINATIONS.filter((d) => props.types.includes(d.type) || d.type === parsed.value?.type),
)
const current = computed(() => DESTINATIONS.find((d) => d.type === type.value))
const value = computed(() => (parsed.value?.type === type.value ? parsed.value.value : ''))
const unreadable = computed(() => !!parsed.value && isUnreadableByApp(props.modelValue))
const uselessHome = computed(() => type.value === 'campaign' && !props.types.includes('campaign'))

// A type without a target yields an empty link; optional fields need to tell it apart from "Nenhum".
watch(
  () => type.value !== null && !props.modelValue,
  (v) => emit('incomplete', v),
  { immediate: true },
)

function setLink(link) {
  lastEmitted = link
  emit('update:modelValue', link)
}

function choose(next) {
  if (next === type.value) return
  type.value = next
  setLink(next ? buildDeepLink(next, '') : '')
}

function editRaw(raw) {
  setLink(raw)
  type.value = parseDeepLink(raw)?.type ?? null
}
</script>

<template>
  <div>
    <div class="d-flex flex-wrap gap-1 mb-2" role="group" aria-label="Tipo de destino">
      <button
        v-if="optional"
        type="button"
        :class="`btn btn-sm ${!type && !modelValue ? 'btn-primary' : 'btn-light'}`"
        :aria-pressed="!type && !modelValue"
        :disabled="disabled"
        @click="choose(null), setLink('')"
      >
        Nenhum
      </button>
      <button
        v-for="o in options"
        :key="o.type"
        type="button"
        :class="`btn btn-sm ${o.type === type ? 'btn-primary' : 'btn-light'}`"
        :aria-pressed="o.type === type"
        :disabled="disabled"
        @click="choose(o.type)"
      >
        <Icon :name="o.icon" class="me-1" />{{ o.label }}
      </button>
    </div>

    <template v-if="current">
      <template v-if="type === 'search'">
        <input
          :class="inputCls(error, 'form-control form-control-sm')"
          maxlength="100"
          placeholder="O que a app deve pesquisar, ex.: ténis nike"
          aria-label="Texto a pesquisar"
          :value="value"
          :disabled="disabled"
          @input="setLink(buildDeepLink('search', $event.target.value))"
          @keydown.enter.prevent
        />
        <div class="form-text">Abre a pesquisa da app com este texto.</div>
      </template>
      <div v-else-if="type === 'campaign'" :class="uselessHome ? 'text-warning fs-12' : 'form-text'">
        {{
          uselessHome
            ? 'Este link só abre a página inicial, onde o banner já está. Escolha outro destino.'
            : 'Abre a página inicial da app, com a campanha activa.'
        }}
      </div>
      <TargetSummary
        v-else-if="value"
        :type="type"
        :id="value"
        :icon="current.icon"
        :disabled="disabled"
        @change="setLink('')"
      />
      <TargetSearch
        v-else-if="!disabled"
        :key="type"
        :type="type"
        :icon="current.icon"
        @select="setLink(buildDeepLink(type, $event))"
      />
    </template>

    <div v-if="unreadable" class="text-warning fs-12 mt-1">
      <Icon name="bx-error" /> Este link tem caracteres que a app não consegue ler e abriria a página inicial.
      <button
        v-if="!disabled"
        type="button"
        class="btn btn-link btn-sm p-0 fs-12 align-baseline"
        @click="setLink(buildDeepLink(parsed.type, parsed.value))"
      >
        Corrigir
      </button>
    </div>
    <div v-if="error" class="invalid-feedback d-block">{{ error }}</div>

    <button
      type="button"
      class="btn btn-link btn-sm text-muted p-0 mt-1 fs-12"
      :aria-expanded="advanced"
      @click="advanced = !advanced"
    >
      <Icon :name="advanced ? 'bx-chevron-up' : 'bx-chevron-down'" /> Avançado: ver o link
    </button>
    <input
      v-if="advanced"
      class="form-control form-control-sm font-monospace mt-1"
      placeholder="ldc://…"
      aria-label="Link"
      :maxlength="MAX_DEEP_LINK"
      :value="modelValue"
      :disabled="disabled"
      @input="editRaw($event.target.value)"
      @keydown.enter.prevent
    />
  </div>
</template>
