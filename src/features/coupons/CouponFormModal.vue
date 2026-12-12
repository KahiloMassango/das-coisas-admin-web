<script setup>
import { computed, ref } from 'vue'
import { ApiError } from '../../api/client'
import { couponsApi } from '../../api/endpoints'
import { ErrorAlert, Field, Modal } from '../../components/ui'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { formatMoney, instantToLocalInput, localInputToInstant, toNumber } from '../../lib/format'

const props = defineProps({
  coupon: { type: Object, default: null },
})

const emit = defineEmits(['close'])

function moneyInputValue(value) {
  const amount = toNumber(value)
  return amount === null ? '' : formatMoney(amount).replace(/ Kz$/, '')
}

const form = ref({
  code: props.coupon?.code ?? '',
  type: props.coupon?.type ?? 'PERCENTAGE',
  value: props.coupon
    ? props.coupon.type === 'FIXED_AMOUNT'
      ? moneyInputValue(props.coupon.value)
      : String(toNumber(props.coupon.value) ?? '')
    : '',
  maxDiscount: moneyInputValue(props.coupon?.maxDiscount),
  minSubtotal: moneyInputValue(props.coupon?.minSubtotal),
  startsAt: instantToLocalInput(props.coupon?.startsAt ?? new Date().toISOString()),
  endsAt: instantToLocalInput(props.coupon?.endsAt ?? new Date(Date.now() + 7 * 86_400_000).toISOString()),
  usageLimitTotal: props.coupon?.usageLimitTotal ? String(props.coupon.usageLimitTotal) : '',
  usageLimitPerUser: String(props.coupon?.usageLimitPerUser ?? 1),
  isActive: props.coupon?.isActive ?? true,
})
const touched = ref(false)

const mutation = useApiMutation(
  (body) => (props.coupon ? couponsApi.update(props.coupon.id, body) : couponsApi.create(body)),
  {
    invalidate: [['coupons']],
    success: props.coupon ? 'Cupão actualizado.' : 'Cupão criado.',
    onSuccess: () => emit('close'),
  },
)

const server = computed(() => (mutation.error.value instanceof ApiError ? mutation.error.value.fieldErrors : {}))
const num = (value) => {
  if (value == null || String(value).trim() === '') return null
  return Number(String(value).replace(/\s/g, '').replace(',', '.'))
}

function caretAfterDigitCount(text, count) {
  if (count === 0) return 0
  let digits = 0
  for (let index = 0; index < text.length; index += 1) {
    if (/\d/.test(text[index])) digits += 1
    if (digits === count) return index + 1
  }
  return text.length
}

function onMoneyInput(field, event) {
  const input = event.target
  const raw = input.value
  const caret = input.selectionStart ?? raw.length
  const clean = raw.replace(/\s/g, '').replace(/[^\d,.]/g, '')
  const cleanCaret = raw
    .slice(0, caret)
    .replace(/\s/g, '')
    .replace(/[^\d,.]/g, '').length
  const separators = clean.match(/[,.]/g) ?? []
  const separatorIndex = clean.search(/[,.]/)
  const wholeDigits = (separatorIndex < 0 ? clean : clean.slice(0, separatorIndex)).replace(/\D/g, '')
  const formatWhole = (digits) => (digits ? moneyInputValue(Number(digits)).split(',')[0] : '')
  let display
  let nextCaret

  if (separators.length > 1 && /[,.]/.test(event.data ?? '')) {
    display = `${formatWhole(wholeDigits) || '0'},`
    nextCaret = display.length
  } else if (separatorIndex < 0 || cleanCaret <= separatorIndex) {
    display = wholeDigits ? moneyInputValue(Number(wholeDigits)) : ''
    const digitsBeforeCaret = clean.slice(0, cleanCaret).replace(/\D/g, '').length
    nextCaret = caretAfterDigitCount(display, digitsBeforeCaret)
  } else {
    const fraction = clean.slice(separatorIndex + 1).replace(/\D/g, '').slice(0, 2)
    display = `${formatWhole(wholeDigits) || '0'},${fraction}`
    const fractionBeforeCaret = clean.slice(separatorIndex + 1, cleanCaret).replace(/\D/g, '').length
    nextCaret = display.indexOf(',') + 1 + Math.min(fractionBeforeCaret, 2)
  }

  form.value[field] = display
  input.value = display
  input.setSelectionRange(nextCaret, nextCaret)
}

function onMoneyBlur(field) {
  const value = num(form.value[field])
  if (Number.isFinite(value)) form.value[field] = moneyInputValue(value)
}

function onValueInput(event) {
  if (form.value.type === 'FIXED_AMOUNT') {
    onMoneyInput('value', event)
  } else {
    form.value.value = event.target.value
  }
}

function onTypeChange(event) {
  const value = num(form.value.value)
  form.value.type = event.target.value
  form.value.value =
    value === null ? '' : form.value.type === 'FIXED_AMOUNT' ? moneyInputValue(value) : String(value)
}

const startsAt = computed(() => localInputToInstant(form.value.startsAt))
const endsAt = computed(() => localInputToInstant(form.value.endsAt))
const v = computed(() => num(form.value.value))

function localErrors() {
  const maxD = num(form.value.maxDiscount)
  const minS = num(form.value.minSubtotal)
  return {
    code:
      !props.coupon && !/^[A-Z0-9_-]{3,30}$/.test(form.value.code)
        ? '3 a 30 caracteres: letras maiúsculas, dígitos, - ou _.'
        : undefined,
    value:
      v.value === null || !(v.value > 0)
        ? 'Deve ser maior que zero.'
        : form.value.type === 'PERCENTAGE' && v.value > 100
          ? 'A percentagem não pode exceder 100.'
          : undefined,
    maxDiscount:
      form.value.type === 'PERCENTAGE' && maxD !== null && !(maxD > 0) ? 'Deve ser maior que zero.' : undefined,
    minSubtotal: minS !== null && minS < 0 ? 'Não pode ser negativo.' : undefined,
    startsAt: !startsAt.value ? 'Obrigatória.' : undefined,
    endsAt: !endsAt.value
      ? 'Obrigatória.'
      : startsAt.value && endsAt.value <= startsAt.value
        ? 'Deve ser posterior ao início.'
        : undefined,
    usageLimitPerUser: !(Number(form.value.usageLimitPerUser) >= 1) ? 'Pelo menos 1.' : undefined,
  }
}

function err(k) {
  return server.value[k] ?? (touched.value ? localErrors()[k] : undefined)
}

function onSubmit() {
  touched.value = true
  if (Object.values(localErrors()).some(Boolean)) return
  const money = (s) => (num(s) === null ? null : num(s).toFixed(2))
  mutation.mutate({
    ...(props.coupon ? { version: props.coupon.version } : { code: form.value.code }),
    type: form.value.type,
    value: v.value.toFixed(2),
    maxDiscount: form.value.type === 'PERCENTAGE' ? money(form.value.maxDiscount) : null,
    minSubtotal: money(form.value.minSubtotal),
    startsAt: startsAt.value,
    endsAt: endsAt.value,
    usageLimitTotal: form.value.usageLimitTotal ? Number(form.value.usageLimitTotal) : null,
    usageLimitPerUser: Number(form.value.usageLimitPerUser),
    isActive: form.value.isActive,
  })
}
</script>

<template>
  <Modal
    open
    size="lg"
    :title="coupon ? `Cupão ${coupon.code}` : 'Novo cupão da plataforma'"
    :on-submit="onSubmit"
    @close="$emit('close')"
  >
    <ErrorAlert
      v-if="mutation.error.value !== null && mutation.error.value !== undefined && Object.keys(server).length === 0"
      :error="mutation.error.value"
    />
    <p v-if="coupon" class="text-muted fs-13">
      Utilizado {{ coupon.usedCount }} vez(es). O código não pode ser alterado; para desactivar, desligue “Activo”.
    </p>
    <div class="row">
      <div class="col-md-6">
        <Field label="Código" :required="!coupon" :error="err('code')">
          <input
            :class="inputCls(err('code'))"
            :value="form.code"
            :disabled="!!coupon"
            maxlength="30"
            :autofocus="!coupon"
            @input="form.code = $event.target.value.toUpperCase().replace(/\s+/g, '')"
          />
        </Field>
      </div>
      <div class="col-md-6">
        <Field label="Tipo" required>
          <select :value="form.type" class="form-select" @change="onTypeChange">
            <option value="PERCENTAGE">Percentagem</option>
            <option value="FIXED_AMOUNT">Valor fixo (Kz)</option>
          </select>
        </Field>
      </div>
      <div class="col-md-4">
        <Field :label="form.type === 'PERCENTAGE' ? 'Percentagem' : 'Valor (Kz)'" required :error="err('value')">
          <input
            :value="form.value"
            :type="form.type === 'PERCENTAGE' ? 'number' : 'text'"
            inputmode="decimal"
            :class="inputCls(err('value'))"
            @input="onValueInput"
            @blur="form.type === 'FIXED_AMOUNT' && onMoneyBlur('value')"
          />
        </Field>
      </div>
      <div class="col-md-4">
        <Field
          label="Desconto máximo (Kz)"
          :error="err('maxDiscount')"
          :hint="form.type === 'FIXED_AMOUNT' ? 'Só para percentagem.' : 'Opcional.'"
        >
          <input
            type="text"
            inputmode="decimal"
            :class="inputCls(err('maxDiscount'))"
            :value="form.type === 'PERCENTAGE' ? form.maxDiscount : ''"
            :disabled="form.type !== 'PERCENTAGE'"
            @input="onMoneyInput('maxDiscount', $event)"
            @blur="onMoneyBlur('maxDiscount')"
          />
        </Field>
      </div>
      <div class="col-md-4">
        <Field label="Subtotal mínimo (Kz)" :error="err('minSubtotal')" hint="Opcional.">
          <input
            :value="form.minSubtotal"
            type="text"
            inputmode="decimal"
            :class="inputCls(err('minSubtotal'))"
            @input="onMoneyInput('minSubtotal', $event)"
            @blur="onMoneyBlur('minSubtotal')"
          />
        </Field>
      </div>
      <div class="col-md-6">
        <Field label="Início (hora de Luanda)" required :error="err('startsAt')">
          <input v-model="form.startsAt" type="datetime-local" :class="inputCls(err('startsAt'))" />
        </Field>
      </div>
      <div class="col-md-6">
        <Field label="Fim (exclusivo)" required :error="err('endsAt')">
          <input v-model="form.endsAt" type="datetime-local" :class="inputCls(err('endsAt'))" />
        </Field>
      </div>
      <div class="col-md-6">
        <Field label="Limite total de utilizações" :error="err('usageLimitTotal')" hint="Vazio = ilimitado.">
          <input v-model="form.usageLimitTotal" type="number" min="1" :class="inputCls(err('usageLimitTotal'))" />
        </Field>
      </div>
      <div class="col-md-6">
        <Field label="Limite por cliente" required :error="err('usageLimitPerUser')">
          <input v-model="form.usageLimitPerUser" type="number" min="1" :class="inputCls(err('usageLimitPerUser'))" />
        </Field>
      </div>
    </div>
    <div class="form-check form-switch">
      <input id="coupon-active" v-model="form.isActive" type="checkbox" class="form-check-input" />
      <label class="form-check-label" for="coupon-active">Activo</label>
    </div>
    <template #footer>
      <button type="button" class="btn btn-light" @click="$emit('close')">Cancelar</button>
      <button type="submit" class="btn btn-primary" :disabled="mutation.isPending.value">Guardar</button>
    </template>
  </Modal>
</template>
