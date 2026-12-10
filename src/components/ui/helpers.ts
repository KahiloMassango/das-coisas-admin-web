import { ApiError } from '../../api/client'

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'FORBIDDEN') {
      return error.message || 'Sem permissão para realizar esta acção.'
    }
    if (error.code === 'INVALID_STATUS_TRANSITION') {
      const extras: string[] = []
      if (error.details.currentStatus) extras.push(`estado actual: ${String(error.details.currentStatus)}`)
      if (error.details.activeDeliveryCount !== undefined && error.details.activeDeliveryCount !== null) {
        extras.push(`entregas activas: ${String(error.details.activeDeliveryCount)}`)
      }
      return extras.length > 0 ? `${error.message} (${extras.join(', ')})` : error.message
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
