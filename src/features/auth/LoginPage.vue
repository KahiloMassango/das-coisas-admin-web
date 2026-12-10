<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '../../api/client'
import { useAuth } from '../../auth/auth'
import { ErrorAlert, Icon } from '../../components/ui'
import AuthShell from './AuthShell.vue'

const { login } = useAuth()
const router = useRouter()
const route = useRoute()

const phone = ref('')
const password = ref('')
const showPassword = ref(false)
const error = ref(null)
const pending = ref(false)

const from = computed(() => {
  const raw = route.query.from
  const val = Array.isArray(raw) ? raw[0] : raw
  return typeof val === 'string' && val.startsWith('/') && !val.startsWith('//') ? val : '/'
})

const fieldErrors = computed(() => (error.value instanceof ApiError ? error.value.fieldErrors : {}))

async function onSubmit() {
  error.value = null
  pending.value = true
  try {
    const u = await login(phone.value.replace(/\s+/g, ''), password.value)
    await router.replace(u.mustChangePassword ? '/change-password' : from.value)
  } catch (err) {
    error.value = err
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <AuthShell
    title="Iniciar sessão"
    subtitle="Backoffice da plataforma Loja das Coisas. Acesso reservado a administradores."
  >
    <form novalidate @submit.prevent="onSubmit">
      <ErrorAlert v-if="error !== null && Object.keys(fieldErrors).length === 0" :error="error" />
      <div class="mb-3">
        <label class="form-label" for="login-phone">Número de telefone</label>
        <input
          id="login-phone"
          v-model="phone"
          type="tel"
          autocomplete="username"
          :class="`form-control${fieldErrors.phoneNumber ? ' is-invalid' : ''}`"
          placeholder="+244 9XX XXX XXX"
          required
          autofocus
        />
        <div class="invalid-feedback">{{ fieldErrors.phoneNumber }}</div>
      </div>
      <div class="mb-4">
        <label class="form-label" for="login-password">Palavra-passe</label>
        <div class="input-group">
          <input
            id="login-password"
            v-model="password"
            :type="showPassword ? 'text' : 'password'"
            autocomplete="current-password"
            :class="`form-control${fieldErrors.password ? ' is-invalid' : ''}`"
            required
          />
          <button
            type="button"
            class="btn btn-light"
            :aria-label="showPassword ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'"
            @click="showPassword = !showPassword"
          >
            <Icon :name="showPassword ? 'bx-hide' : 'bx-show'" />
          </button>
          <div class="invalid-feedback">{{ fieldErrors.password }}</div>
        </div>
      </div>
      <div class="d-grid">
        <button class="btn btn-primary" type="submit" :disabled="pending || !phone || !password">
          <span v-if="pending" class="spinner-border spinner-border-sm me-1" />
          Entrar
        </button>
      </div>
    </form>
  </AuthShell>
</template>
