import { useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { deliveriesApi } from '../../api/endpoints'

/** Unclaimed alert threshold (spec 13, UnclaimedDeliveryJob: 15 min). */
export const UNCLAIMED_ALERT_MINUTES = 15

const COUNT_LIMIT = 50

/** Cursor lists have no total; count one page of up to 50 and show "50+" when there are more. */
function useCount(filter, refetchInterval) {
  const { data } = useQuery({
    queryKey: ['deliveries', 'count', filter],
    queryFn: () => deliveriesApi.list({ ...filter, limit: COUNT_LIMIT }),
    refetchInterval: () => toValue(refetchInterval),
  })
  return computed(() => {
    if (!data.value) return null
    return data.value.nextCursor ? `${COUNT_LIMIT}+` : String(data.value.items.length)
  })
}

export function useDeliveryCounters(refetchInterval = 30_000) {
  return {
    unclaimed: useCount({ unclaimedOnly: true }, refetchInterval),
    failed: useCount({ failedOnly: true }, refetchInterval),
    codeLocked: useCount({ codeLocked: true }, refetchInterval),
    available: useCount({ status: 'AVAILABLE' }, refetchInterval),
  }
}

export function isNonZero(count) {
  return count !== null && count !== '0'
}
