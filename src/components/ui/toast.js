import { ref } from 'vue'

export const toasts = ref([])
let nextId = 1

export function dismissToast(id) {
  toasts.value = toasts.value.filter((t) => t.id !== id)
}

export function pushToast(message, tone = 'success') {
  const id = nextId++
  toasts.value = [...toasts.value.slice(-3), { id, message, tone }]
  setTimeout(() => dismissToast(id), tone === 'danger' ? 8000 : 4000)
}

export function useToast() {
  return { push: pushToast }
}
