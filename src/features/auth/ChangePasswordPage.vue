<script setup>
import { useRouter } from 'vue-router'
import { useAuth } from '../../auth/auth'
import AuthShell from './AuthShell.vue'
import ChangePasswordForm from './ChangePasswordForm.vue'

const router = useRouter()
const { user, logout } = useAuth()
</script>

<template>
  <AuthShell
    title="Alterar palavra-passe"
    :subtitle="
      user?.mustChangePassword
        ? 'A sua conta usa uma palavra-passe temporária. Defina uma nova para continuar.'
        : 'Defina uma nova palavra-passe para a sua conta.'
    "
  >
    <ChangePasswordForm @done="router.replace('/')" />
    <div class="text-center mt-3">
      <button type="button" class="btn btn-link text-muted" @click="logout()">
        Terminar sessão
      </button>
    </div>
  </AuthShell>
</template>
