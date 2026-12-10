<script setup>
import { computed, ref } from 'vue'
import { ApiError } from '../../api/client'
import { couriersApi } from '../../api/endpoints'
import { CopyButton, ErrorAlert, Field, Icon, Modal } from '../../components/ui'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { fullName } from '../../lib/format'

const PHONE_RE = /^(\+244)?9\d{8}$/

const emit = defineEmits(['close', 'open'])

const form = ref({
  firstName: '',
  lastName: '',
  phoneNumber: '',
  vehicleType: 'MOTORCYCLE',
  vehiclePlate: '',
})
const touched = ref(false)
const created = ref(null)

const mutation = useApiMutation(couriersApi.create, {
  invalidate: [['couriers']],
  onSuccess: (res) => {
    created.value = res
  },
})

const phone = computed(() => form.value.phoneNumber.replace(/\s+/g, ''))
const local = computed(() => ({
  firstName: !form.value.firstName.trim() ? 'Obrigatório.' : undefined,
  lastName: !form.value.lastName.trim() ? 'Obrigatório.' : undefined,
  phoneNumber: !PHONE_RE.test(phone.value) ? 'Telemóvel angolano: 9XXXXXXXX ou +2449XXXXXXXX.' : undefined,
}))
const server = computed(() => (mutation.error.value instanceof ApiError ? mutation.error.value.fieldErrors : {}))
function err(k) {
  return server.value[k] ?? (touched.value ? local.value[k] : undefined)
}

function onSubmit() {
  touched.value = true
  if (Object.values(local.value).some(Boolean)) return
  mutation.mutate({
    firstName: form.value.firstName.trim(),
    lastName: form.value.lastName.trim(),
    phoneNumber: phone.value,
    vehicleType: form.value.vehicleType,
    vehiclePlate: form.value.vehiclePlate.trim() || null,
  })
}
</script>

<template>
  <Modal v-if="created" open title="Estafeta criado" @close="$emit('close')">
    <p>
      A conta de <strong>{{ fullName(created.courier.firstName, created.courier.lastName) }}</strong>
      ({{ created.courier.phoneNumber }}) foi criada.
    </p>
    <div class="alert alert-warning">
      <Icon name="bx-error" class="me-1" />
      Esta palavra-passe temporária é mostrada <strong>apenas uma vez</strong>. Entregue-a ao estafeta; no primeiro acesso
      será obrigado a alterá-la.
    </div>
    <div class="d-flex align-items-center justify-content-between gap-2 p-3 bg-light rounded">
      <span class="temp-password">{{ created.temporaryPassword }}</span>
      <CopyButton :value="created.temporaryPassword" />
    </div>
    <template #footer>
      <button type="button" class="btn btn-light" @click="$emit('close')">Fechar</button>
      <button type="button" class="btn btn-primary" @click="$emit('open', created.courier.id)">Abrir ficha</button>
    </template>
  </Modal>

  <Modal v-else open title="Novo estafeta" :on-submit="onSubmit" @close="$emit('close')">
    <ErrorAlert
      v-if="mutation.error.value !== null && mutation.error.value !== undefined && Object.keys(server).length === 0"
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
    </div>
    <Field label="Telemóvel" required :error="err('phoneNumber')" hint="Usado como nome de utilizador no Delivery App.">
      <input v-model="form.phoneNumber" type="tel" :class="inputCls(err('phoneNumber'))" placeholder="9XX XXX XXX" />
    </Field>
    <div class="row">
      <div class="col-sm-6">
        <Field label="Veículo" required :error="err('vehicleType')">
          <select v-model="form.vehicleType" :class="inputCls(err('vehicleType'), 'form-select')">
            <option value="MOTORCYCLE">Mota</option>
            <option value="CAR">Carro</option>
            <option value="BICYCLE">Bicicleta</option>
            <option value="VAN">Carrinha</option>
          </select>
        </Field>
      </div>
      <div class="col-sm-6">
        <Field label="Matrícula" :error="err('vehiclePlate')">
          <input v-model="form.vehiclePlate" :class="inputCls(err('vehiclePlate'))" maxlength="20" />
        </Field>
      </div>
    </div>
    <template #footer>
      <button type="button" class="btn btn-light" @click="$emit('close')">Cancelar</button>
      <button type="submit" class="btn btn-primary" :disabled="mutation.isPending.value">
        <span v-if="mutation.isPending.value" class="spinner-border spinner-border-sm me-1" />
        Criar conta
      </button>
    </template>
  </Modal>
</template>
