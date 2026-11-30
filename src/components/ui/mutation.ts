import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { ApiError } from '../../api/client'
import { errorMessage } from './helpers'
import { useToast } from './toast'

interface Options<TData, TVars> {
  /** Toast shown on success. */
  success?: string | ((data: TData, vars: TVars) => string)
  /** Query keys (prefixes) invalidated after success — and after a conflict, so the screen shows fresh data. */
  invalidate?: QueryKey[]
  onSuccess?: (data: TData, vars: TVars) => void
  onError?: (error: unknown, vars: TVars) => void
  /** Show a toast on error. Disable when the error is rendered inline (forms, modals). */
  toastErrors?: boolean
}

const REFRESH_ON = new Set(['CONCURRENT_MODIFICATION', 'INVALID_STATUS_TRANSITION'])

export function useApiMutation<TVars, TData = unknown>(fn: (vars: TVars) => Promise<TData>, opts: Options<TData, TVars> = {}) {
  const qc = useQueryClient()
  const toast = useToast()
  const invalidate = () => opts.invalidate?.forEach((key) => void qc.invalidateQueries({ queryKey: key }))

  return useMutation<TData, unknown, TVars>({
    mutationFn: fn,
    onSuccess: (data, vars) => {
      invalidate()
      if (opts.success) toast.push(typeof opts.success === 'function' ? opts.success(data, vars) : opts.success)
      opts.onSuccess?.(data, vars)
    },
    onError: (err, vars) => {
      const conflict = err instanceof ApiError && REFRESH_ON.has(err.code)
      if (conflict) invalidate()
      // Conflicts refetch the entity (keyed forms remount), so always surface them in a toast as well.
      if (opts.toastErrors || conflict) toast.push(errorMessage(err), 'danger')
      opts.onError?.(err, vars)
    },
  })
}
