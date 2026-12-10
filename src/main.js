import './theme/css/app.min.css'
import './theme/css/icons.min.css'
import './theme/app.css'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createApp } from 'vue'
import App from './App.vue'
import { ApiError } from './api/client'
import { initAuth } from './auth/auth'
import { router } from './router'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
    },
  },
})

initAuth(queryClient)

createApp(App).use(VueQueryPlugin, { queryClient }).use(router).mount('#root')
