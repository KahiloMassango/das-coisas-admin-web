<script setup>
import { computed, ref } from 'vue'
import { ApiError } from '../../api/client'
import { merchantsApi } from '../../api/endpoints'
import { ConflictBanner, ErrorAlert, Field, Modal } from '../../components/ui'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { formatIban, isValidAngolanIban, normalizeIban, toNumber } from '../../lib/format'

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const ANGOLAN_BANKS = [
  'BAI',
  'BFA',
  'BIC',
  'Banco Sol',
  'Banco Millennium Atlântico',
  'Standard Bank Angola',
  'BPC',
  'Banco Keve',
]

function initialForm(m) {
  const pct = (toNumber(m.commissionRate) ?? 0) * 100
  return {
    storeName: m.storeName ?? '',
    slug: m.slug ?? '',
    personType: m.personType === 'COMPANY' ? 'COMPANY' : 'INDIVIDUAL',
    nif: m.nif ?? '',
    description: m.description ?? '',
    logoUrl: m.logoUrl ?? '',
    coverUrl: m.coverUrl ?? '',
    phoneNumber: m.phoneNumber ?? '',
    whatsappNumber: m.whatsappNumber ?? '',
    email: m.email ?? '',
    isAcceptingOrders: m.isAcceptingOrders,
    commissionPercent: String(Number(pct.toFixed(2))),
    approvalNote: m.approvalNote ?? '',
    rejectionReason: m.rejectionReason ?? '',
    iban: m.iban ? normalizeIban(m.iban) : '',
    ibanHolderName: m.ibanHolderName ?? '',
    bankName: m.bankName ?? '',
    ownerFirstName: m.ownerFirstName ?? '',
    ownerLastName: m.ownerLastName ?? '',
    ownerPhoneNumber: m.ownerPhoneNumber ?? '',
    ownerEmail: m.ownerEmail ?? '',
  }
}

const props = defineProps({
  open: { type: Boolean, required: true },
  merchant: { type: Object, required: true },
})

const emit = defineEmits(['close', 'reload'])

const initial = initialForm(props.merchant)
const form = ref(initialForm(props.merchant))
const touched = ref(false)

const mutation = useApiMutation((body) => merchantsApi.update(props.merchant.id, body), {
  invalidate: [['merchants']],
  refreshOnConflict: false,
  success: 'Dados da loja actualizados.',
  onSuccess: () => emit('close'),
})

const normalizedIban = computed(() => normalizeIban(form.value.iban))
const commissionValue = computed(() => Number(form.value.commissionPercent.replace(',', '.')))

const local = computed(() => ({
  storeName: !form.value.storeName.trim() ? 'Obrigatório.' : undefined,
  slug:
    form.value.slug.trim() && !SLUG_RE.test(form.value.slug.trim())
      ? 'Apenas letras minúsculas, números e hífenes.'
      : undefined,
  commissionRate:
    form.value.commissionPercent.trim() === '' ||
    !Number.isFinite(commissionValue.value) ||
    commissionValue.value < 0 ||
    commissionValue.value > 50
      ? 'Entre 0 e 50 %.'
      : undefined,
  iban:
    normalizedIban.value && !isValidAngolanIban(normalizedIban.value)
      ? 'IBAN angolano inválido: AO06 seguido de 21 dígitos.'
      : undefined,
  ibanHolderName: form.value.ibanHolderName.trim().length > 150 ? 'Máximo 150 caracteres.' : undefined,
  bankName: form.value.bankName.trim().length > 100 ? 'Máximo 100 caracteres.' : undefined,
}))

const server = computed(() => (mutation.error.value instanceof ApiError ? mutation.error.value.fieldErrors : {}))
function err(field) {
  return server.value[field] ?? (touched.value ? local.value[field] : undefined)
}
const slugChanged = computed(() => form.value.slug.trim() !== initial.slug.trim())

function buildPayload() {
  const body = { version: props.merchant.version }
  const strFields = [
    'storeName',
    'slug',
    'nif',
    'description',
    'logoUrl',
    'coverUrl',
    'phoneNumber',
    'whatsappNumber',
    'email',
    'approvalNote',
    'rejectionReason',
    'ibanHolderName',
    'bankName',
    'ownerFirstName',
    'ownerLastName',
    'ownerPhoneNumber',
    'ownerEmail',
  ]
  for (const key of strFields) {
    const nextVal = String(form.value[key]).trim()
    if (nextVal !== String(initial[key]).trim()) {
      body[key] = nextVal
    }
  }
  if (form.value.personType !== initial.personType) body.personType = form.value.personType
  if (form.value.isAcceptingOrders !== initial.isAcceptingOrders) body.isAcceptingOrders = form.value.isAcceptingOrders
  if (normalizedIban.value !== normalizeIban(initial.iban)) body.iban = normalizedIban.value
  if (form.value.commissionPercent !== initial.commissionPercent) {
    body.commissionRate = (commissionValue.value / 100).toFixed(4)
  }
  return body
}

const hasLocalErrors = computed(() => Object.values(local.value).some(Boolean))

function onSubmit() {
  touched.value = true
  if (!hasLocalErrors.value) mutation.mutate(buildPayload())
}

function onReload() {
  mutation.reset()
  emit('reload')
}
</script>

<template>
  <Modal
    :open="open"
    size="xl"
    :title="`Editar loja — ${merchant.storeName}`"
    :on-submit="onSubmit"
    @close="$emit('close')"
  >
    <ConflictBanner :error="mutation.error.value" :on-reload="onReload" />
    <ErrorAlert
      v-if="
        mutation.error.value !== null &&
        mutation.error.value !== undefined &&
        !(mutation.error.value instanceof ApiError && mutation.error.value.code === 'CONCURRENT_MODIFICATION') &&
        Object.keys(server).length === 0
      "
      :error="mutation.error.value"
    />

    <h6 class="text-uppercase text-muted fs-12 mb-2">Identidade e perfil</h6>
    <div class="row">
      <div class="col-md-6">
        <Field label="Nome da loja" required :error="err('storeName')">
          <input v-model="form.storeName" :class="inputCls(err('storeName'))" maxlength="150" autofocus />
        </Field>
      </div>
      <div class="col-md-6">
        <Field label="Slug (URL público)" :error="err('slug')">
          <input
            :class="inputCls(err('slug'))"
            maxlength="120"
            :value="form.slug"
            @input="form.slug = $event.target.value.toLowerCase()"
          />
          <template #hint>
            <span v-if="slugChanged" class="text-warning">
              Alterar o slug modifica o URL público da loja e pode quebrar ligações partilhadas.
            </span>
            <template v-else>Apenas minúsculas, números e hífenes (ex.: minha-loja).</template>
          </template>
        </Field>
      </div>
      <div class="col-md-4">
        <Field label="Tipo de entidade" :error="err('personType')">
          <select v-model="form.personType" :class="inputCls(err('personType'), 'form-select')">
            <option value="INDIVIDUAL">Pessoa singular</option>
            <option value="COMPANY">Empresa</option>
          </select>
        </Field>
      </div>
      <div class="col-md-4">
        <Field label="NIF" :error="err('nif')">
          <input v-model="form.nif" :class="inputCls(err('nif'))" maxlength="40" />
        </Field>
      </div>
      <div class="col-md-4 d-flex align-items-center">
        <div class="form-check form-switch mt-2">
          <input id="merchant-accepting-orders" v-model="form.isAcceptingOrders" type="checkbox" class="form-check-input" />
          <label class="form-check-label" for="merchant-accepting-orders">A aceitar encomendas</label>
        </div>
      </div>
      <div class="col-12">
        <Field label="Descrição" :error="err('description')">
          <textarea v-model="form.description" :class="inputCls(err('description'))" rows="2" maxlength="1000" />
        </Field>
      </div>
      <div class="col-md-6">
        <Field label="URL do logótipo" :error="err('logoUrl')">
          <input v-model="form.logoUrl" :class="inputCls(err('logoUrl'))" maxlength="500" />
        </Field>
      </div>
      <div class="col-md-6">
        <Field label="URL da capa" :error="err('coverUrl')">
          <input v-model="form.coverUrl" :class="inputCls(err('coverUrl'))" maxlength="500" />
        </Field>
      </div>
    </div>

    <hr class="my-2" />
    <h6 class="text-uppercase text-muted fs-12 mb-2 mt-3">Contacto da loja</h6>
    <div class="row">
      <div class="col-md-4">
        <Field label="Telefone" :error="err('phoneNumber')">
          <input v-model="form.phoneNumber" :class="inputCls(err('phoneNumber'))" maxlength="30" />
        </Field>
      </div>
      <div class="col-md-4">
        <Field label="WhatsApp" :error="err('whatsappNumber')">
          <input v-model="form.whatsappNumber" :class="inputCls(err('whatsappNumber'))" maxlength="30" />
        </Field>
      </div>
      <div class="col-md-4">
        <Field label="Email" :error="err('email')">
          <input v-model="form.email" type="email" :class="inputCls(err('email'))" maxlength="150" />
        </Field>
      </div>
    </div>

    <hr class="my-2" />
    <h6 class="text-uppercase text-muted fs-12 mb-2 mt-3">Dados Bancários (IBAN)</h6>
    <div class="row">
      <div class="col-md-5">
        <Field
          label="IBAN"
          :error="err('iban')"
          :hint="normalizedIban ? `Pré-visualização: ${formatIban(normalizedIban)}` : 'Formato: AO06 + 21 dígitos.'"
        >
          <input
            :class="inputCls(err('iban'), 'form-control font-monospace')"
            placeholder="AO06000600000000000000000"
            maxlength="35"
            :value="form.iban"
            @input="form.iban = $event.target.value.toUpperCase()"
          />
        </Field>
      </div>
      <div class="col-md-4">
        <Field label="Titular da conta" :error="err('ibanHolderName')">
          <input v-model="form.ibanHolderName" :class="inputCls(err('ibanHolderName'))" maxlength="150" />
        </Field>
      </div>
      <div class="col-md-3">
        <Field label="Banco" :error="err('bankName')">
          <input
            v-model="form.bankName"
            list="angolan-banks-list"
            :class="inputCls(err('bankName'))"
            maxlength="100"
            placeholder="BAI, BFA, BIC…"
          />
          <datalist id="angolan-banks-list">
            <option v-for="b in ANGOLAN_BANKS" :key="b" :value="b" />
          </datalist>
        </Field>
      </div>
    </div>

    <hr class="my-2" />
    <h6 class="text-uppercase text-muted fs-12 mb-2 mt-3">Comissão e moderação</h6>
    <div class="row">
      <div class="col-md-4">
        <Field label="Taxa de comissão (%)" :error="err('commissionRate')" hint="Entre 0% e 50%.">
          <div class="input-group">
            <input
              v-model="form.commissionPercent"
              type="number"
              step="0.01"
              min="0"
              max="50"
              :class="inputCls(err('commissionRate'))"
            />
            <span class="input-group-text">%</span>
          </div>
        </Field>
      </div>
      <div class="col-md-4">
        <Field label="Nota de aprovação" :error="err('approvalNote')">
          <input v-model="form.approvalNote" :class="inputCls(err('approvalNote'))" maxlength="500" />
        </Field>
      </div>
      <div class="col-md-4">
        <Field label="Motivo de rejeição / suspensão" :error="err('rejectionReason')">
          <input v-model="form.rejectionReason" :class="inputCls(err('rejectionReason'))" maxlength="500" />
        </Field>
      </div>
    </div>

    <hr class="my-2" />
    <h6 class="text-uppercase text-muted fs-12 mb-2 mt-3">Responsável</h6>
    <div class="row">
      <div class="col-md-3">
        <Field label="Nome" :error="err('ownerFirstName')">
          <input v-model="form.ownerFirstName" :class="inputCls(err('ownerFirstName'))" maxlength="100" />
        </Field>
      </div>
      <div class="col-md-3">
        <Field label="Apelido" :error="err('ownerLastName')">
          <input v-model="form.ownerLastName" :class="inputCls(err('ownerLastName'))" maxlength="100" />
        </Field>
      </div>
      <div class="col-md-3">
        <Field label="Telefone" :error="err('ownerPhoneNumber')">
          <input v-model="form.ownerPhoneNumber" :class="inputCls(err('ownerPhoneNumber'))" maxlength="30" />
        </Field>
      </div>
      <div class="col-md-3">
        <Field label="Email" :error="err('ownerEmail')">
          <input v-model="form.ownerEmail" type="email" :class="inputCls(err('ownerEmail'))" maxlength="150" />
        </Field>
      </div>
    </div>

    <template #footer>
      <button type="button" class="btn btn-light" :disabled="mutation.isPending.value" @click="$emit('close')">
        Cancelar
      </button>
      <button type="submit" class="btn btn-primary" :disabled="mutation.isPending.value">
        <span v-if="mutation.isPending.value" class="spinner-border spinner-border-sm me-1" />
        Guardar alterações
      </button>
    </template>
  </Modal>
</template>
