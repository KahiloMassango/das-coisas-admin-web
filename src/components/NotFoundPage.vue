<script setup>
import { Empty } from './ui'
</script>

<template>
  <div class="card">
    <Empty icon="bx-error" title="Página não encontrada">
      <RouterLink to="/">Voltar ao painel</RouterLink>
    </Empty>
  </div>
</template>
