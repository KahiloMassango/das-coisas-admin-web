<script setup>
import { computed, ref } from 'vue'
import { ApiError } from '../../api/client'
import { couriersApi } from '../../api/endpoints'
import { ConflictBanner, ErrorAlert, Field, Modal } from '../../components/ui'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { fullName } from '../../lib/format'

const PHONE_RE = /^(\+244)?9\d{8}$/

function initialCourierForm(c) {
  return {
    firstName: c.firstName ?? '',
    lastName: c.lastName ?? '',
    phoneNumber: c.phoneNumber ?? '',
    email: c.email ?? '',
    whatsappNumber: c.whatsappNumber ?? '',
    imageUrl: c.imageUrl ?? '',
    vehicleType: c.vehicleType,
    vehiclePlate: c.vehiclePlate ?? '',
    availability: c.availability,
  }
}

const props = defineProps({
  open: { type: Boolean, required: true },
  courier: { type: Object, required: true },
})

const emit = defineEmits(['close', 'reload'])

const initial = initialCourierForm(props.courier)
const form = ref(initialCourierForm(props.courier))
const touched = ref(false)

const mutation = useApiMutation((body) => couriersApi.update(props.courier.id, body), {
  invalidate: [['couriers'], ['deliveries']],
  refreshOnConflict: false,
  success: 'Dados do estafeta actualizados.',
  onSuccess: () => emit('close'),
})

const normalizedPhone = computed(() => form.value.phoneNumber.replace(/\s+/g, ''))
const local = computed(() => ({
  firstName: !form.value.firstName.trim() ? 'Obrigatório.' : undefined,
  lastName: !form.value.lastName.trim() ? 'Obrigatório.' : undefined,
  phoneNumber: !PHONE_RE.test(normalizedPhone.value) ? 'Telemóvel angolano: 9XXXXXXXX ou +2449XXXXXXXX.' : undefined,
}))

const server = computed(() => (mutation.error.value instanceof ApiError ? mutation.error.value.fieldErrors : {}))
function err(k) {
  return server.value[k] ?? (touched.value ? local.value[k] : undefined)
}

function buildPayload() {
  const body = { version: props.courier.version }
  if (form.value.firstName.trim() !== initial.firstName.trim()) body.firstName = form.value.firstName.trim()
  if (form.value.lastName.trim() !== initial.lastName.trim()) body.lastName = form.value.lastName.trim()
  if (normalizedPhone.value !== initial.phoneNumber.replace(/\s+/g, '')) body.phoneNumber = normalizedPhone.value
  if (form.value.email.trim() !== initial.email.trim()) body.email = form.value.email.trim()
  if (form.value.whatsappNumber.trim() !== initial.whatsappNumber.trim()) body.whatsappNumber = form.value.whatsappNumber.trim()
  if (form.value.imageUrl.trim() !== initial.imageUrl.trim()) body.imageUrl = form.value.imageUrl.trim()
  if (form.value.vehicleType !== initial.vehicleType) body.vehicleType = form.value.vehicleType
  if (form.value.vehiclePlate.trim().toUpperCase() !== initial.vehiclePlate.trim().toUpperCase()) {
    body.vehiclePlate = form.value.vehiclePlate.trim().toUpperCase()
  }
  if (form.value.availability !== initial.availability) body.availability = form.value.availability
  return body
}

function onSubmit() {
  touched.value = true
  if (!Object.values(local.value).some(Boolean)) mutation.mutate(buildPayload())
}

function onReload() {
  mutation.reset()
  emit('reload')
}
</script>

<template>
  <Modal
    :open="open"
    size="lg"
    :title="`Editar Estafeta — ${fullName(courier.firstName, courier.lastName)}`"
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

    <div class="row">
      <div class="col-sm-6">
        <Field label="Nome" required :error="err('firstName')">
          <input v-model="form.firstName" :class="inputCls(err('firstName'))" maxlength="100" autofocus />
        </Field>
      </div>
      <div class="col-sm-6">
        <Field label="Apelido" required :error="err('lastName')">
          <input v-model="form.lastName" :class="inputCls(err('lastName'))" maxlength="100" />
        </Field>
      </div>
      <div class="col-sm-6">
        <Field label="Telemóvel" required :error="err('phoneNumber')">
          <input v-model="form.phoneNumber" type="tel" :class="inputCls(err('phoneNumber'))" />
        </Field>
      </div>
      <div class="col-sm-6">
        <Field label="Email" :error="err('email')">
          <input v-model="form.email" type="email" :class="inputCls(err('email'))" maxlength="150" />
        </Field>
      </div>
      <div class="col-sm-6">
        <Field label="WhatsApp" :error="err('whatsappNumber')">
          <input v-model="form.whatsappNumber" :class="inputCls(err('whatsappNumber'))" maxlength="30" />
        </Field>
      </div>
      <div class="col-sm-6">
        <Field label="URL da fotografia" :error="err('imageUrl')">
          <input v-model="form.imageUrl" :class="inputCls(err('imageUrl'))" maxlength="500" />
        </Field>
      </div>
      <div class="col-sm-4">
        <Field label="Veículo" required :error="err('vehicleType')">
          <select v-model="form.vehicleType" :class="inputCls(err('vehicleType'), 'form-select')">
            <option value="BICYCLE">Bicicleta</option>
            <option value="MOTORCYCLE">Mota</option>
            <option value="CAR">Carro</option>
            <option value="VAN">Carrinha</option>
          </select>
        </Field>
      </div>
      <div class="col-sm-4">
        <Field label="Matrícula" :error="err('vehiclePlate')">
          <input
            :class="inputCls(err('vehiclePlate'), 'form-control text-uppercase')"
            maxlength="20"
            :value="form.vehiclePlate"
            @input="form.vehiclePlate = $event.target.value.toUpperCase()"
          />
        </Field>
      </div>
      <div class="col-sm-4">
        <Field
          label="Disponibilidade"
          :error="err('availability')"
          :hint="
            courier.status === 'SUSPENDED'
              ? 'Estafeta suspenso não pode ficar em serviço.'
              : courier.activeDeliveryCount > 0
                ? `${courier.activeDeliveryCount} entrega(s) activa(s).`
                : undefined
          "
        >
          <select v-model="form.availability" :class="inputCls(err('availability'), 'form-select')">
            <option value="ON_DUTY">Em serviço</option>
            <option value="OFF_DUTY">Fora de serviço</option>
          </select>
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
