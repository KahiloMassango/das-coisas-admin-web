<script setup>
import { useQueryClient } from '@tanstack/vue-query'
import { onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from './auth/auth'
import { ToastContainer } from './components/ui'
import { initPushListeners, syncPushRegistration } from './lib/firebaseNotifications'

const { session } = useAuth()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()

onMounted(() => {
  initPushListeners({ queryClient, router })
})

watch(
  session,
  (s) => {
    if (!s && route.matched.some((r) => r.meta.requiresAuth)) {
      router.replace({
        path: '/login',
        query: route.fullPath && route.fullPath !== '/' ? { from: route.fullPath } : undefined,
      })
    } else if (s?.user?.mustChangePassword && route.path !== '/change-password') {
      router.replace('/change-password')
    } else if (s && !s.user?.mustChangePassword) {
      void syncPushRegistration()
    }
  },
  { immediate: true },
)
</script>

<template>
  <RouterView />
  <ToastContainer />
</template>
