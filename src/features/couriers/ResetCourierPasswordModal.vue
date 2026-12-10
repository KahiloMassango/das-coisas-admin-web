<script setup>
import { computed, ref } from 'vue'
import { ApiError } from '../../api/client'
import { couriersApi } from '../../api/endpoints'
import { CopyButton, ErrorAlert, Field, Icon, Modal } from '../../components/ui'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { fullName } from '../../lib/format'

const PASSWORD_HAS_LETTER = /[A-Za-z]/
const PASSWORD_HAS_DIGIT = /\d/

const props = defineProps({
  open: { type: Boolean, required: true },
  courier: { type: Object, required: true },
})

const emit = defineEmits(['close'])

const mode = ref('auto')
const newPassword = ref('')
const requirePasswordChange = ref(true)
const touched = ref(false)
const result = ref(null)

const mutation = useApiMutation((body) => couriersApi.changePassword(props.courier.id, body), {
  invalidate: [['couriers']],
  onSuccess: (res) => {
    if (res.temporaryPassword) {
      result.value = res
    } else {
      emit('close')
    }
  },
  success: (res) =>
    res.temporaryPassword ? 'Palavra-passe temporária gerada.' : 'Palavra-passe do estafeta redefinida.',
})

const customError = computed(() =>
  mode.value === 'custom' &&
  (newPassword.value.length < 8 ||
    newPassword.value.length > 72 ||
    !PASSWORD_HAS_LETTER.test(newPassword.value) ||
    !PASSWORD_HAS_DIGIT.test(newPassword.value))
    ? 'Entre 8 e 72 caracteres, com pelo menos uma letra e um dígito.'
    : undefined,
)

const server = computed(() => (mutation.error.value instanceof ApiError ? mutation.error.value.fieldErrors : {}))
const passwordErr = computed(() => server.value.newPassword ?? (touched.value ? customError.value : undefined))

function onSubmit() {
  touched.value = true
  if (customError.value) return
  mutation.mutate({
    newPassword: mode.value === 'custom' ? newPassword.value : undefined,
    requirePasswordChange: requirePasswordChange.value,
  })
}
</script>

<template>
  <Modal v-if="result?.temporaryPassword" :open="open" title="Palavra-passe temporária gerada" @close="$emit('close')">
    <p>
      Nova palavra-passe temporária para <strong>{{ fullName(courier.firstName, courier.lastName) }}</strong>
      ({{ courier.phoneNumber }}):
    </p>
    <div class="alert alert-warning">
      <Icon name="bx-error" class="me-1" />
      Esta palavra-passe é mostrada <strong>apenas uma vez</strong> e não fica guardada no navegador.
      {{ result.mustChangePassword ? ' O estafeta terá de a alterar no próximo início de sessão.' : '' }}
    </div>
    <div class="d-flex align-items-center justify-content-between gap-2 p-3 bg-light rounded border">
      <span class="temp-password">{{ result.temporaryPassword }}</span>
      <CopyButton :value="result.temporaryPassword" />
    </div>
    <template #footer>
      <button type="button" class="btn btn-primary" @click="$emit('close')">Concluir</button>
    </template>
  </Modal>

  <Modal v-else :open="open" title="Redefinir Senha do Estafeta" :on-submit="onSubmit" @close="$emit('close')">
    <ErrorAlert
      v-if="mutation.error.value !== null && mutation.error.value !== undefined && Object.keys(server).length === 0"
      :error="mutation.error.value"
    />

    <div class="mb-3">
      <label class="form-label">Modo</label>
      <div class="d-flex flex-column gap-2">
        <label class="form-check border rounded p-2 px-4 cursor-pointer">
          <input
            type="radio"
            name="pwd-mode"
            class="form-check-input"
            :checked="mode === 'auto'"
            @change="mode = 'auto'"
          />
          <span class="fw-medium">Gerar palavra-passe temporária automática</span>
          <span class="d-block text-muted fs-12">
            O servidor gera uma senha segura de 12 caracteres mostrada apenas uma vez.
          </span>
        </label>
        <label class="form-check border rounded p-2 px-4 cursor-pointer">
          <input
            type="radio"
            name="pwd-mode"
            class="form-check-input"
            :checked="mode === 'custom'"
            @change="mode = 'custom'"
          />
          <span class="fw-medium">Definir palavra-passe personalizada</span>
          <span class="d-block text-muted fs-12">8 a 72 caracteres, com pelo menos uma letra e um dígito.</span>
        </label>
      </div>
    </div>

    <Field v-if="mode === 'custom'" label="Nova palavra-passe" required :error="passwordErr">
      <input v-model="newPassword" type="password" :class="inputCls(passwordErr)" maxlength="72" autofocus />
    </Field>

    <div class="form-check form-switch">
      <input id="courier-require-pwd-change" v-model="requirePasswordChange" type="checkbox" class="form-check-input" />
      <label class="form-check-label" for="courier-require-pwd-change">
        Exigir alteração da palavra-passe no próximo início de sessão
      </label>
    </div>

    <template #footer>
      <button type="button" class="btn btn-light" :disabled="mutation.isPending.value" @click="$emit('close')">
        Cancelar
      </button>
      <button type="submit" class="btn btn-warning" :disabled="mutation.isPending.value">
        <span v-if="mutation.isPending.value" class="spinner-border spinner-border-sm me-1" />
        Redefinir senha
      </button>
    </template>
  </Modal>
</template>
