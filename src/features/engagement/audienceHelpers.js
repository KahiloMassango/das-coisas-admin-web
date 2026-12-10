export function cleanTargetFilter(audience, filter) {
  if (audience === 'SPECIFIC_USERS') {
    const userIds = (filter.userIds ?? []).filter(Boolean)
    return userIds.length > 0 ? { userIds } : undefined
  }
  if (audience === 'SEGMENT') {
    const cleaned = {}
    if (filter.role) cleaned.role = filter.role
    if (filter.app) cleaned.app = filter.app
    if (filter.inactiveDaysMin !== undefined && filter.inactiveDaysMin > 0) cleaned.inactiveDaysMin = filter.inactiveDaysMin
    if (filter.interestCategoryIds && filter.interestCategoryIds.length > 0) {
      cleaned.interestCategoryIds = filter.interestCategoryIds
    }
    if (filter.provinceIds && filter.provinceIds.length > 0) cleaned.provinceIds = filter.provinceIds
    return Object.keys(cleaned).length > 0 ? cleaned : undefined
  }
  return undefined
}
