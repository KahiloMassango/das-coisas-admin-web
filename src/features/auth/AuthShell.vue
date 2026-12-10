<script setup>
defineProps({
  title: { type: String, required: true },
  subtitle: { type: String, required: true },
})
</script>

<template>
  <div class="auth-page d-flex align-items-center justify-content-center min-vh-100 p-3">
    <div class="card shadow-sm auth-card w-100">
      <div class="card-body p-4 p-md-5">
        <div class="brand auth-brand mb-4">
          <span class="brand-mark">LdC</span>
          <span class="brand-name">Loja das Coisas</span>
        </div>
        <h2 class="fw-bold fs-24">{{ title }}</h2>
        <p class="text-muted mt-1 mb-4">{{ subtitle }}</p>
        <slot />
      </div>
    </div>
  </div>
</template>
