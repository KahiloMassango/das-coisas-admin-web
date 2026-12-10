<script setup>
import { watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from './auth/auth'
import { ToastContainer } from './components/ui'

const { session } = useAuth()
const route = useRoute()
const router = useRouter()

watch(session, (s) => {
  if (!s && route.matched.some((r) => r.meta.requiresAuth)) {
    router.replace({
      path: '/login',
      query: route.fullPath && route.fullPath !== '/' ? { from: route.fullPath } : undefined,
    })
  } else if (s?.user?.mustChangePassword && route.path !== '/change-password') {
    router.replace('/change-password')
  }
})
</script>

<template>
  <RouterView />
  <ToastContainer />
</template>
