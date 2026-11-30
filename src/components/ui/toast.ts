import { createContext, useContext } from 'react'

export type ToastTone = 'success' | 'danger' | 'warning' | 'info'
export interface ToastApi {
  push: (message: string, tone?: ToastTone) => void
}

export const ToastContext = createContext<ToastApi>({ push: () => {} })

export function useToast(): ToastApi {
  return useContext(ToastContext)
}
