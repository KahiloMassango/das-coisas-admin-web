<script setup>
import { useRouter } from 'vue-router'
import { Card, PageTitle } from '../../components/ui'
import ChangePasswordForm from './ChangePasswordForm.vue'

const router = useRouter()
</script>

<template>
  <PageTitle title="Alterar palavra-passe" :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Conta' }]" />
  <div class="row">
    <div class="col-lg-6 col-xl-5">
      <Card>
        <ChangePasswordForm @done="router.push('/')" />
      </Card>
    </div>
  </div>
</template>
