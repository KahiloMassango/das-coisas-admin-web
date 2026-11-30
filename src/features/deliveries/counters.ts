import { useQuery } from '@tanstack/react-query'
import { deliveriesApi } from '../../api/endpoints'
import type { DeliveryListFilter } from '../../api/types'

const COUNT_LIMIT = 50

/** Cursor lists have no total; count one page of up to 50 and show "50+" when there are more. */
function useCount(filter: DeliveryListFilter, refetchInterval: number | false) {
  const q = useQuery({
    queryKey: ['deliveries', 'count', filter],
    queryFn: () => deliveriesApi.list({ ...filter, limit: COUNT_LIMIT }),
    refetchInterval,
  })
  if (!q.data) return null
  return q.data.nextCursor ? `${COUNT_LIMIT}+` : String(q.data.items.length)
}

export function useDeliveryCounters(refetchInterval: number | false = 30_000) {
  return {
    unclaimed: useCount({ unclaimedOnly: true }, refetchInterval),
    failed: useCount({ failedOnly: true }, refetchInterval),
    codeLocked: useCount({ codeLocked: true }, refetchInterval),
    available: useCount({ status: 'AVAILABLE' }, refetchInterval),
  }
}

export function isNonZero(count: string | null): boolean {
  return count !== null && count !== '0'
}
