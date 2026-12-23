import { api, request } from './client'

// ---------- auth ----------
export const authApi = {
  login: (phoneNumber, password) =>
    request('/auth/login', {
      method: 'POST',
      auth: false,
      body: { phoneNumber, password, app: 'ADMIN_WEB' },
    }),
  logout: (refreshToken) => api.post('/auth/logout', { refreshToken }),
  changePassword: (currentPassword, newPassword) =>
    api.post('/auth/change-password', { currentPassword, newPassword }),
}

// ---------- merchants ----------
export const merchantsApi = {
  list: (f) => api.get('/admin/merchants', f),
  get: (id) => api.get(`/admin/merchants/${id}`),
  updateStatus: (id, status, reason) =>
    api.patch(`/admin/merchants/${id}/status`, { status, reason: reason || null }),
  updateCommission: (id, commissionRate) =>
    api.patch(`/admin/merchants/${id}/commission`, { commissionRate }),
  update: (id, body) => api.patch(`/admin/merchants/${id}`, body),
}

// ---------- couriers ----------
export const couriersApi = {
  list: (f) => api.get('/admin/couriers', f),
  get: (id) => api.get(`/admin/couriers/${id}`),
  create: (body) => api.post('/admin/couriers', body),
  update: (id, body) => api.patch(`/admin/couriers/${id}`, body),
  changePassword: (id, body) => api.post(`/admin/couriers/${id}/password`, body),
  updateStatus: (id, status, force) =>
    api.patch(`/admin/couriers/${id}/status`, { status, force: force ?? null }),
  deliveries: (id, f) => api.get(`/admin/couriers/${id}/deliveries`, f),
}

// ---------- deliveries ----------
export const deliveriesApi = {
  list: (f) => api.get('/admin/deliveries', { ...f }),
  get: (id) => api.get(`/admin/deliveries/${id}`),
  assign: (id, courierProfileId) => api.post(`/admin/deliveries/${id}/assign`, { courierProfileId }),
  unassign: (id, note) => api.post(`/admin/deliveries/${id}/unassign`, { note: note || null }),
  resolveFailure: (id, body) => api.post(`/admin/deliveries/${id}/resolve-failure`, body),
  unlockCode: (id, note) => api.post(`/admin/deliveries/${id}/unlock-code`, { note: note || null }),
}

export const deliverySettingsApi = {
  get: () => api.get('/admin/delivery-settings'),
  update: (body) => api.put('/admin/delivery-settings', body),
  quote: (body) => api.post('/admin/delivery-settings/quote', body),
}

export const cartSettingsApi = {
  get: () => api.get('/admin/cart-settings'),
  update: (maxItemsPerCart, version) =>
    api.put('/admin/cart-settings', { maxItemsPerCart, version }),
}

// ---------- orders ----------
export const ordersApi = {
  list: (f) => api.get('/admin/orders', { ...f }),
  get: (id) => api.get(`/admin/orders/${id}`),
  cancelMerchantOrder: (merchantOrderId, note) =>
    api.post(`/admin/merchant-orders/${merchantOrderId}/cancel`, { note }),
}

// ---------- refunds ----------
export const refundsApi = {
  list: (f) => api.get('/admin/refunds', f),
  manualComplete: (id, manualReference) =>
    api.post(`/admin/refunds/${id}/manual-complete`, { manualReference }),
  retry: (id) => api.post(`/admin/refunds/${id}/retry`),
}

// ---------- settlements ----------
export const settlementsApi = {
  list: (f) => api.get('/admin/settlements', f),
  listPayouts: (f) => api.get('/admin/settlements/payouts', f),
  getPayout: (id) => api.get(`/admin/settlements/payouts/${id}`),
  createPayout: (body) => api.post('/admin/settlements/payouts', body),
  updatePayoutStatus: (id, body) => api.patch(`/admin/settlements/payouts/${id}/status`, body),
}

// ---------- catalog ----------
export const categoriesApi = {
  tree: () => api.get('/admin/categories'),
  get: (id) => api.get(`/admin/categories/${id}`),
  create: (body) => api.post('/admin/categories', body),
  update: (id, body) => api.put(`/admin/categories/${id}`, body),
  remove: (id) => api.delete(`/admin/categories/${id}`),
  replaceAttributes: (id, links) => api.put(`/admin/categories/${id}/attributes`, links),
}

export const attributesApi = {
  list: () => api.get('/admin/attributes'),
  create: (body) => api.post('/admin/attributes', body),
  update: (id, body) => api.put(`/admin/attributes/${id}`, body),
  values: (id) => api.get(`/admin/attributes/${id}/values`),
  createValue: (id, body) => api.post(`/admin/attributes/${id}/values`, body),
  updateValue: (id, valueId, body) => api.put(`/admin/attributes/${id}/values/${valueId}`, body),
}

// ---------- coupons ----------
export const couponsApi = {
  list: (f) => api.get('/admin/coupons', f),
  get: (id) => api.get(`/admin/coupons/${id}`),
  create: (body) => api.post('/admin/coupons', body),
  update: (id, body) => api.put(`/admin/coupons/${id}`, body),
}

// ---------- campaigns ----------
export const campaignsApi = {
  list: (f) => api.get('/admin/campaigns', f),
  get: (id) => api.get(`/admin/campaigns/${id}`),
  create: (body) => api.post('/admin/campaigns', body),
  update: (id, body) => api.put(`/admin/campaigns/${id}`, body),
  duplicate: (id) => api.post(`/admin/campaigns/${id}/duplicate`),
  replaceSections: (id, sections, version) =>
    api.put(`/admin/campaigns/${id}/sections`, sections, version !== undefined ? { version } : undefined),
  replaceBanners: (id, banners, version) =>
    api.put(`/admin/campaigns/${id}/banners`, banners, version !== undefined ? { version } : undefined),
  /** `variantBPercent: null` turns the A/B test off. */
  updateExperiment: (id, variantBPercent, version) =>
    api.put(`/admin/campaigns/${id}/experiment`, { variantBPercent, version }),
  experimentResults: (id) => api.get(`/admin/campaigns/${id}/experiment-results`),
  validate: (id) => api.post(`/admin/campaigns/${id}/validate`),
  preview: (id, simulateVariant, simulateAt) =>
    api.post(`/admin/campaigns/${id}/preview`, { simulateVariant, simulateAt }),
  publish: (id) => api.post(`/admin/campaigns/${id}/publish`),
  archive: (id) => api.post(`/admin/campaigns/${id}/archive`),
  reopen: (id) => api.post(`/admin/campaigns/${id}/reopen`),
  remove: (id) => api.delete(`/admin/campaigns/${id}`),
}

// ---------- uploads (pre-signed, campaign banner images) ----------
export const uploadsApi = {
  create: (body) => api.post('/admin/uploads', body),
}

// ---------- storefront lookups (public endpoints) ----------
export const storefrontApi = {
  searchProducts: (q, size = 8) => api.get('/search', { q, size }),
  product: (id) => api.get(`/products/${encodeURIComponent(id)}`),
}

// ---------- reviews ----------
export const reviewsApi = {
  list: (f) => api.get('/admin/reviews', f),
  changeStatus: (id, status, reason) =>
    api.patch(`/admin/reviews/${id}/status`, { status, reason: reason || null }),
}

// ---------- analytics ----------
export const analyticsApi = {
  overview: (from, to) => api.get('/admin/analytics/overview', { from, to }),
  sections: (from, to, variant) => api.get('/admin/analytics/sections', { from, to, variant }),
  // Not "/searches": ad blockers (EasyPrivacy) block "/analytics/searches?".
  searches: (from, to, limit) => api.get('/admin/analytics/search-terms', { from, to, limit }),
}

// ---------- notifications (ADMIN_ALERT inbox, decision #88) ----------
export const notificationsApi = {
  list: (cursor, size = 30) => api.get('/me/notifications', { cursor, size }),
  markRead: (id) => api.patch(`/me/notifications/${id}/read`),
  markAllRead: () => api.post('/me/notifications/read-all'),
}

// ---------- buyers (legacy users module mapped at the server root: /clients, not /api/v1) ----------
export const clientsApi = {
  list: (page, size) => request('/clients', { root: true, query: { page, size, sort: 'createdAt,desc' } }),
  deactivate: (id) => request(`/clients/${id}/deactivate`, { root: true, method: 'PATCH' }),
}

// ---------- users directory & detail ----------
export const usersApi = {
  list: (f) => api.get('/admin/users', f),
  get: (id) => api.get(`/admin/users/${id}`),
  orders: (id, f) => api.get(`/admin/users/${id}/orders`, f),
  reviews: (id, f) => api.get(`/admin/users/${id}/reviews`, f),
  updateStatus: (id, isActive) => api.patch(`/admin/users/${id}/status`, { isActive }),
}

// ---------- geography (public) ----------
export const geoApi = {
  provinces: () => api.get('/geo/provinces'),
}

// ---------- engagement (FCM push campaigns & in-app messages) ----------
export const pushCampaignsApi = {
  list: (f) => api.get('/admin/notifications/campaigns', f),
  get: (id) => api.get(`/admin/notifications/campaigns/${id}`),
  create: (body) => api.post('/admin/notifications/campaigns', body),
  createAndSend: async (body) => {
    const created = await pushCampaignsApi.create({ ...body, sendImmediately: false, scheduledAt: undefined })
    return pushCampaignsApi.send(created.id)
  },
  estimateAudience: (body) => api.post('/admin/notifications/campaigns/estimate-audience', body),
  send: (id) => api.post(`/admin/notifications/campaigns/${id}/send`),
  cancel: (id) => api.post(`/admin/notifications/campaigns/${id}/cancel`),
}

export const inAppMessagesApi = {
  list: (f) => api.get('/admin/in-app-messages', f),
  get: (id) => api.get(`/admin/in-app-messages/${id}`),
  create: (body) => api.post('/admin/in-app-messages', body),
  update: (id, body) => api.put(`/admin/in-app-messages/${id}`, body),
  activate: (id) => api.post(`/admin/in-app-messages/${id}/activate`),
  pause: (id) => api.post(`/admin/in-app-messages/${id}/pause`),
  archive: (id) => api.post(`/admin/in-app-messages/${id}/archive`),
  metrics: (id) => api.get(`/admin/in-app-messages/${id}/metrics`),
}

// ---------- remote platform settings (ldc.*) ----------
export const platformSettingsApi = {
  list: (category) => api.get('/admin/settings', category ? { category } : undefined),
  get: (key) => api.get(`/admin/settings/${encodeURIComponent(key)}`),
  update: (key, body) => api.put(`/admin/settings/${encodeURIComponent(key)}`, body),
  bulkUpdate: (body) => api.patch('/admin/settings', body),
  reset: (key, reason) =>
    api.delete(`/admin/settings/${encodeURIComponent(key)}`, reason ? { reason } : undefined),
}

// ---------- push devices (FCM web token registration) ----------
export const devicesApi = {
  register: (body) => api.post('/me/devices', body),
  unregister: (fcmToken) => api.delete(`/me/devices/${encodeURIComponent(fcmToken)}`),
}
