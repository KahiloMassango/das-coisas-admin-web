import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'

export function useDebounced<T>(value: T, delayMs = 350): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(id)
  }, [value, delayMs])
  return debounced
}

/**
 * List filters kept in the URL (?status=PENDING&q=…&page=2) so that lists survive reloads and can be linked
 * from the dashboard. Changing any filter other than `page` resets the page.
 */
export function useUrlFilters<K extends string>(keys: readonly K[]) {
  const [params, setParams] = useSearchParams()

  const values = useMemo(() => {
    const out = {} as Record<K | 'page', string>
    for (const k of keys) out[k] = params.get(k) ?? ''
    out.page = params.get('page') ?? ''
    return out
  }, [params, keys])

  const set = useCallback(
    (patch: Partial<Record<K | 'page', string | null>>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          let resetPage = false
          for (const [k, v] of Object.entries(patch) as [string, string | null | undefined][]) {
            if (v === null || v === undefined || v === '') next.delete(k)
            else next.set(k, v)
            if (k !== 'page') resetPage = true
          }
          if (resetPage && !('page' in patch)) next.delete('page')
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  const page = Math.max(0, Number(values.page || 0) || 0)
  return { values, set, page }
}
