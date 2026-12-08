/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// The backend has no CORS configuration, so in development every /api call goes through this proxy.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.VITE_API_PROXY_TARGET || 'https://dascoisas.turango.app'
  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        '/api': { target, changeOrigin: true },
        // Legacy users endpoints live at the server root. The SPA page for them is /buyers, so no clash.
        '/clients': { target, changeOrigin: true },
      },
    },
    test: {
      environment: 'node',
    },
  }
})
