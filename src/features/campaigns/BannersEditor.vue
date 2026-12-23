<script setup>
import { computed, ref } from 'vue'
import DestinationPicker from '../../components/deeplink/DestinationPicker.vue'
import { Card, ErrorAlert, Icon } from '../../components/ui'
import { MAX_DEEP_LINK } from '../../lib/deepLinks'
import BannerImageField from './BannerImageField.vue'
import { DEEP_LINK_RE } from './campaignDetails'

const MAX_BANNERS = 10

let seq = 0
const toRows = (banners) =>
  [...banners]
    .sort((a, b) => a.position - b.position)
    .map((b) => ({
      key: `b${++seq}`,
      imageUrl: b.imageUrl,
      deepLink: b.deepLink,
      altText: b.altText,
      subtitle: b.subtitle ?? '',
      ctaLabel: b.ctaLabel ?? '',
    }))

const fromRows = (rows) =>
  rows.map((r, position) => ({
    imageUrl: r.imageUrl.trim(),
    deepLink: r.deepLink.trim(),
    altText: r.altText.trim(),
    subtitle: r.subtitle.trim() || null,
    ctaLabel: r.ctaLabel.trim() || null,
    position,
  }))

const props = defineProps({
  banners: { type: Array, required: true },
  editable: { type: Boolean, required: true },
  pending: { type: Boolean, required: true },
  error: { type: null, default: null },
  /** Whether the "Banners da campanha" section is in the sections editor. */
  hasSection: { type: Boolean, required: true },
})

const emit = defineEmits(['save', 'add-section'])

const rows = ref(toRows(props.banners))
const touched = ref(false)
const uploading = ref(new Set())
const original = computed(() => JSON.stringify(fromRows(toRows(props.banners))))
const dirty = computed(() => JSON.stringify(fromRows(rows.value)) !== original.value)

const problems = computed(() =>
  rows.value.map((r) => ({
    imageUrl: !r.imageUrl.trim() ? 'Escolha uma imagem.' : undefined,
    deepLink: !DEEP_LINK_RE.test(r.deepLink.trim())
      ? 'Escolha o que o banner abre.'
      : r.deepLink.trim().length > MAX_DEEP_LINK
        ? 'O texto é demasiado longo.'
        : undefined,
    altText: !r.altText.trim() ? 'Escreva o título do banner.' : undefined,
  })),
)
const invalid = computed(() => problems.value.some((p) => p.imageUrl || p.deepLink || p.altText))

function update(key, patch) {
  rows.value = rows.value.map((r) => (r.key === key ? { ...r, ...patch } : r))
}

function move(i, d) {
  const j = i + d
  if (j < 0 || j >= rows.value.length) return
  const next = [...rows.value]
  ;[next[i], next[j]] = [next[j], next[i]]
  rows.value = next
}

function removeRow(key) {
  rows.value = rows.value.filter((x) => x.key !== key)
  setUploading(key, false)
}

function addBanner() {
  rows.value = [...rows.value, { key: `b${++seq}`, imageUrl: '', deepLink: '', altText: '', subtitle: '', ctaLabel: '' }]
}

function setUploading(key, active) {
  const next = new Set(uploading.value)
  if (active) next.add(key)
  else next.delete(key)
  uploading.value = next
}

function reset() {
  rows.value = toRows(props.banners)
  uploading.value = new Set()
  touched.value = false
}

function save() {
  touched.value = true
  if (!invalid.value) emit('save', fromRows(rows.value))
}
</script>

<template>
  <Card title="Banners">
    <template v-if="editable" #actions>
      <button
        type="button"
        class="btn btn-sm btn-light"
        :disabled="!dirty || pending"
        @click="reset"
      >
        Repor
      </button>
      <button type="button" class="btn btn-sm btn-primary" :disabled="!dirty || pending || uploading.size > 0" @click="save">
        <span v-if="pending" class="spinner-border spinner-border-sm me-1" />
        Guardar banners
      </button>
    </template>

    <p class="text-muted fs-13">Mostrados em carrossel na secção “Banners da campanha”, pela ordem abaixo.</p>
    <div
      v-if="editable && rows.length > 0 && !hasSection"
      class="alert alert-warning py-2 fs-13 d-flex flex-wrap align-items-center gap-2"
    >
      <span class="flex-grow-1">
        Os banners não vão aparecer: falta a secção “Banners da campanha”.
      </span>
      <button type="button" class="btn btn-sm btn-warning" @click="$emit('add-section')">Adicionar secção</button>
    </div>
    <div v-if="editable && rows.length === 0 && hasSection" class="alert alert-warning py-2 fs-13">
      A secção “Banners da campanha” está na página, mas ainda não tem banners. Sem eles não é possível publicar.
    </div>
    <ErrorAlert v-if="error !== null && error !== undefined" :error="error" />
    <div v-if="rows.length === 0" class="text-muted text-center py-3 border rounded mb-3">Sem banners.</div>
    <div class="d-flex flex-column gap-3 mb-3">
      <div v-for="(r, i) in rows" :key="r.key" class="section-row">
        <div class="d-flex flex-wrap flex-sm-nowrap gap-3">
          <div class="flex-shrink-0 banner-image-col">
            <BannerImageField
              :model-value="r.imageUrl"
              :error="touched ? problems[i]?.imageUrl : undefined"
              :disabled="!editable"
              @update:model-value="update(r.key, { imageUrl: $event })"
              @uploading="setUploading(r.key, $event)"
            />
            <div class="fs-12 text-muted mt-1">Banner {{ i + 1 }}</div>
          </div>
          <div class="flex-grow-1 min-w-0">
            <div class="form-label fs-13 mb-1">Ao tocar, abrir</div>
            <DestinationPicker
              class="mb-3"
              :model-value="r.deepLink"
              :error="touched ? problems[i]?.deepLink : undefined"
              :disabled="!editable"
              @update:model-value="update(r.key, { deepLink: $event })"
            />
            <label class="form-label fs-13 mb-1" :for="`alt-${r.key}`">Título</label>
            <input
              :id="`alt-${r.key}`"
              :class="`form-control form-control-sm${touched && problems[i]?.altText ? ' is-invalid' : ''}`"
              placeholder="Ex.: Descontos de Natal até 50%"
              maxlength="120"
              :value="r.altText"
              :disabled="!editable"
              @input="update(r.key, { altText: $event.target.value })"
            />
            <div v-if="touched && problems[i]?.altText" class="invalid-feedback">{{ problems[i].altText }}</div>
            <label class="form-label fs-13 mb-1 mt-3" :for="`subtitle-${r.key}`">Descrição (opcional)</label>
            <input
              :id="`subtitle-${r.key}`"
              class="form-control form-control-sm"
              placeholder="Ex.: Tecidos leves para os dias quentes"
              maxlength="120"
              :value="r.subtitle"
              :disabled="!editable"
              @input="update(r.key, { subtitle: $event.target.value })"
            />
            <div class="form-text fs-12">Se ficar vazia, o banner não mostra descrição.</div>
            <label class="form-label fs-13 mb-1 mt-3" :for="`cta-${r.key}`">Texto do botão (opcional)</label>
            <input
              :id="`cta-${r.key}`"
              class="form-control form-control-sm"
              placeholder="Ex.: Ver colecção"
              maxlength="30"
              :value="r.ctaLabel"
              :disabled="!editable"
              @input="update(r.key, { ctaLabel: $event.target.value })"
            />
            <div class="form-text fs-12">Se ficar vazio, é usado o texto do tema, quando o tema tem botão.</div>
          </div>
          <div v-if="editable" class="btn-group-vertical btn-group-sm align-self-start">
            <button type="button" class="btn btn-light" :disabled="i === 0" aria-label="Subir" @click="move(i, -1)">
              <Icon name="bx-chevron-up" />
            </button>
            <button
              type="button"
              class="btn btn-light"
              :disabled="i === rows.length - 1"
              aria-label="Descer"
              @click="move(i, 1)"
            >
              <Icon name="bx-chevron-down" />
            </button>
            <button type="button" class="btn btn-soft-danger" aria-label="Remover" @click="removeRow(r.key)">
              <Icon name="bx-trash" />
            </button>
          </div>
        </div>
      </div>
    </div>
    <button
      v-if="editable"
      type="button"
      class="btn btn-sm btn-soft-primary"
      :disabled="rows.length >= MAX_BANNERS"
      @click="addBanner"
    >
      <Icon name="bx-plus" /> Adicionar banner
    </button>
    <div v-if="editable && dirty" class="text-warning fs-12 mt-2">Alterações por guardar.</div>
  </Card>
</template>
