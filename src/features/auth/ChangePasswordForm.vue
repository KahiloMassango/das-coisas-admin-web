<script setup>
import { computed, ref } from 'vue'
import { ApiError } from '../../api/client'
import { authApi } from '../../api/endpoints'
import { useAuth } from '../../auth/auth'
import { ErrorAlert } from '../../components/ui'
import { inputCls } from '../../components/ui/helpers'
import { useToast } from '../../components/ui/toast'

const emit = defineEmits(['done'])

/** Password rules (spec 16.0): 8–72 characters, at least one letter and one digit. */
function passwordProblem(pw) {
  if (pw.length < 8 || pw.length > 72) return 'Entre 8 e 72 caracteres.'
  if (!/[A-Za-zÀ-ÿ]/.test(pw) || !/\d/.test(pw)) return 'Deve conter pelo menos uma letra e um dígito.'
  return null
}

const { passwordChanged } = useAuth()
const toast = useToast()

const current = ref('')
const next = ref('')
const confirm = ref('')
const touched = ref(false)
const error = ref(null)
const pending = ref(false)

const nextProblem = computed(() => passwordProblem(next.value))
const mismatch = computed(() => confirm.value !== next.value)
const fields = computed(() => (error.value instanceof ApiError ? error.value.fieldErrors : {}))

async function onSubmit() {
  touched.value = true
  if (nextProblem.value || mismatch.value || !current.value) return
  pending.value = true
  error.value = null
  try {
    await authApi.changePassword(current.value, next.value)
    passwordChanged()
    toast.push('Palavra-passe alterada. As outras sessões foram terminadas.')
    emit('done')
  } catch (err) {
    error.value = err
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <form novalidate @submit.prevent="onSubmit">
    <ErrorAlert v-if="error !== null && Object.keys(fields).length === 0" :error="error" />
    <div class="mb-3">
      <label class="form-label">Palavra-passe actual</label>
      <input
        v-model="current"
        type="password"
        autocomplete="current-password"
        :class="inputCls(fields.currentPassword ?? (touched && !current ? 'Obrigatória.' : undefined))"
      />
      <div class="invalid-feedback">{{ fields.currentPassword ?? 'Obrigatória.' }}</div>
    </div>
    <div class="mb-3">
      <label class="form-label">Nova palavra-passe</label>
      <input
        v-model="next"
        type="password"
        autocomplete="new-password"
        :class="inputCls(fields.newPassword ?? (touched && nextProblem ? nextProblem : undefined))"
      />
      <div class="invalid-feedback">{{ fields.newPassword ?? nextProblem }}</div>
      <div class="form-text">8 a 72 caracteres, com pelo menos uma letra e um dígito.</div>
    </div>
    <div class="mb-4">
      <label class="form-label">Confirmar nova palavra-passe</label>
      <input
        v-model="confirm"
        type="password"
        autocomplete="new-password"
        :class="inputCls(touched && mismatch ? 'x' : undefined)"
      />
      <div class="invalid-feedback">As palavras-passe não coincidem.</div>
    </div>
    <div class="d-grid">
      <button type="submit" class="btn btn-primary" :disabled="pending">
        <span v-if="pending" class="spinner-border spinner-border-sm me-1" />
        Alterar palavra-passe
      </button>
    </div>
  </form>
</template>
