import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { campaignsApi } from '../../api/endpoints'

/** What the Store App home is using: the server keeps at most one published campaign plus one default layout. */
export function usePublishedCampaigns() {
  const query = useQuery({
    queryKey: ['campaigns', 'published'],
    queryFn: () => campaignsApi.list({ status: 'PUBLISHED', page: 0, size: 20 }),
  })
  return {
    ...query,
    active: computed(() => query.data.value?.items.find((c) => !c.isDefault) ?? null),
    defaultLayout: computed(() => query.data.value?.items.find((c) => c.isDefault) ?? null),
  }
}
