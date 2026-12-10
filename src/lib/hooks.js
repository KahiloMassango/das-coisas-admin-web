import { computed, onUnmounted, ref, toValue, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

export function useDebounced(source, delayMs = 350) {
  const debounced = ref(toValue(source))
  let timer = null

  watch(
    () => toValue(source),
    (val) => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        debounced.value = val
        timer = null
      }, delayMs)
    },
  )

  onUnmounted(() => {
    if (timer) clearTimeout(timer)
  })

  return debounced
}

/**
 * List filters kept in the URL (?status=PENDING&q=…&page=2) so that lists survive reloads and can be linked
 * from the dashboard. Changing any filter other than `page` resets the page.
 */
export function useUrlFilters(keys) {
  const route = useRoute()
  const router = useRouter()

  const readParam = (k) => {
    const raw = route.query[k]
    if (Array.isArray(raw)) return raw[0] ?? ''
    return raw ?? ''
  }

  const values = computed(() => {
    const out = {}
    for (const k of keys) out[k] = readParam(k)
    out.page = readParam('page')
    return out
  })

  function set(patch) {
    const next = { ...route.query }
    let resetPage = false
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === undefined || v === '') delete next[k]
      else next[k] = String(v)
      if (k !== 'page') resetPage = true
    }
    if (resetPage && !('page' in patch)) delete next.page
    router.replace({ query: next })
  }

  const page = computed(() => Math.max(0, Number(values.value.page || 0) || 0))

  return { values, set, page }
}
