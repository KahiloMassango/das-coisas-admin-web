<script setup>
import { computed, ref } from 'vue'
import { Card, ErrorAlert, Icon } from '../../components/ui'
import { DEEP_LINK_RE } from './campaignDetails'

let seq = 0
const toRows = (banners) =>
  [...banners]
    .sort((a, b) => a.position - b.position)
    .map((b) => ({ key: `b${++seq}`, imageUrl: b.imageUrl, deepLink: b.deepLink, altText: b.altText }))

const fromRows = (rows) =>
  rows.map((r, position) => ({
    imageUrl: r.imageUrl.trim(),
    deepLink: r.deepLink.trim(),
    altText: r.altText.trim(),
    position,
  }))

const props = defineProps({
  banners: { type: Array, required: true },
  editable: { type: Boolean, required: true },
  pending: { type: Boolean, required: true },
  error: { type: null, default: null },
})

const emit = defineEmits(['save'])

const rows = ref(toRows(props.banners))
const touched = ref(false)
const original = computed(() => JSON.stringify(fromRows(toRows(props.banners))))
const dirty = computed(() => JSON.stringify(fromRows(rows.value)) !== original.value)

const problems = computed(() =>
  rows.value.map((r) => ({
    imageUrl: !r.imageUrl.trim() ? 'Obrigatório.' : undefined,
    deepLink: !DEEP_LINK_RE.test(r.deepLink.trim())
      ? 'ldc://product|category|merchant|campaign|search/…'
      : undefined,
    altText: !r.altText.trim() ? 'Obrigatório.' : undefined,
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
}

function addBanner() {
  rows.value = [...rows.value, { key: `b${++seq}`, imageUrl: '', deepLink: 'ldc://campaign/', altText: '' }]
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
        @click="rows = toRows(banners)"
      >
        Repor
      </button>
      <button type="button" class="btn btn-sm btn-primary" :disabled="!dirty || pending" @click="save">
        <span v-if="pending" class="spinner-border spinner-border-sm me-1" />
        Guardar banners
      </button>
    </template>

    <p class="text-muted fs-13">
      Mostrados pela secção “Banners da campanha”. Imagem 16:7 com pelo menos 1080 px de largura. Deep link no formato
      <code>ldc://product/…</code>, <code>ldc://category/…</code>, <code>ldc://merchant/…</code>,
      <code>ldc://campaign/…</code> ou <code>ldc://search/…</code>.
    </p>
    <ErrorAlert v-if="error !== null && error !== undefined" :error="error" />
    <div v-if="rows.length === 0" class="text-muted text-center py-3 border rounded mb-3">Sem banners.</div>
    <div class="d-flex flex-column gap-3 mb-3">
      <div v-for="(r, i) in rows" :key="r.key" class="section-row">
        <div class="d-flex gap-3">
          <div class="flex-shrink-0" style="width: 128px">
            <div class="ratio rounded overflow-hidden bg-light" :style="{ '--bs-aspect-ratio': `${(7 / 16) * 100}%` }">
              <img v-if="r.imageUrl" :src="r.imageUrl" :alt="r.altText" class="object-fit-cover" />
              <div v-else class="d-flex align-items-center justify-content-center text-muted">
                <Icon name="bx-image" class="fs-24" />
              </div>
            </div>
            <div class="text-center fs-12 text-muted mt-1">#{{ i + 1 }}</div>
          </div>
          <div class="flex-grow-1 min-w-0">
            <input
              :class="`form-control form-control-sm mb-2${touched && problems[i]?.imageUrl ? ' is-invalid' : ''}`"
              placeholder="URL da imagem (https://…)"
              maxlength="500"
              :value="r.imageUrl"
              :disabled="!editable"
              @input="update(r.key, { imageUrl: $event.target.value })"
            />
            <input
              :class="`form-control form-control-sm mb-2${touched && problems[i]?.deepLink ? ' is-invalid' : ''}`"
              placeholder="ldc://campaign/black-friday"
              maxlength="300"
              :value="r.deepLink"
              :disabled="!editable"
              @input="update(r.key, { deepLink: $event.target.value })"
            />
            <div v-if="touched && problems[i]?.deepLink" class="invalid-feedback d-block mt-n1 mb-2">
              {{ problems[i].deepLink }}
            </div>
            <input
              :class="`form-control form-control-sm${touched && problems[i]?.altText ? ' is-invalid' : ''}`"
              placeholder="Texto alternativo (acessibilidade)"
              maxlength="120"
              :value="r.altText"
              :disabled="!editable"
              @input="update(r.key, { altText: $event.target.value })"
            />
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
    <button v-if="editable" type="button" class="btn btn-sm btn-soft-primary" @click="addBanner">
      <Icon name="bx-plus" /> Adicionar banner
    </button>
    <div v-if="editable && dirty" class="text-warning fs-12 mt-2">Alterações por guardar.</div>
  </Card>
</template>
