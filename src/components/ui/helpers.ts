import { ApiError } from '../../api/client'

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'INVALID_STATUS_TRANSITION' && error.details.currentStatus) {
      return `${error.message} (estado actual: ${String(error.details.currentStatus)})`
    }
    if (error.code === 'CONCURRENT_MODIFICATION') {
      return `${error.message} Os dados foram recarregados — reveja e tente novamente.`
    }
    return error.message
  }
  if (error instanceof Error) return error.message
  return 'Ocorreu um erro inesperado.'
}

/** `form-control` + `is-invalid` when there is an error. */
export function inputCls(error?: string, base = 'form-control'): string {
  return error ? `${base} is-invalid` : base
}
