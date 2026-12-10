import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { ApiError } from '../../api/client'
import { errorMessage } from './helpers'
import { useToast } from './toast'

const REFRESH_ON = new Set(['CONCURRENT_MODIFICATION', 'INVALID_STATUS_TRANSITION'])

export function useApiMutation(fn, opts = {}) {
  const qc = useQueryClient()
  const toast = useToast()
  const invalidate = () => opts.invalidate?.forEach((key) => void qc.invalidateQueries({ queryKey: key }))

  return useMutation({
    mutationFn: fn,
    onSuccess: (data, vars) => {
      invalidate()
      if (opts.success) toast.push(typeof opts.success === 'function' ? opts.success(data, vars) : opts.success)
      opts.onSuccess?.(data, vars)
    },
    onError: (err, vars) => {
      const isConcurrentConflict = err instanceof ApiError && err.code === 'CONCURRENT_MODIFICATION'
      const suppressConflictAutoRefresh = isConcurrentConflict && opts.refreshOnConflict === false
      const conflict = !suppressConflictAutoRefresh && err instanceof ApiError && REFRESH_ON.has(err.code)
      if (conflict) invalidate()
      // Conflicts refetch the entity (keyed forms remount), so always surface them in a toast as well.
      if ((opts.toastErrors && !suppressConflictAutoRefresh) || conflict) toast.push(errorMessage(err), 'danger')
      opts.onError?.(err, vars)
    },
  })
}
