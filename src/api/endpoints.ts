import { api, request } from './client'
import type {
  AdminChangeCourierPasswordRequest,
  AdminChangeCourierPasswordResponse,
  AdminNotificationCampaign,
  AdminNotificationCampaignStatus,
  AdminOverview,
  AdminPayoutSummary,
  AdminRefund,
  AdminReview,
  AdminUpdateCourierRequest,
  AdminUpdateMerchantRequest,
  AdminUserDetail,
  AdminUserSummary,
  AppNotification,
  AssignDeliveryResponse,
  Attribute,
  AttributeRequest,
  AttributeValue,
  AttributeValueRequest,
  AuthResponse,
  BulkUpdatePlatformSettingsRequest,
  Campaign,
  CampaignBanner,
  CampaignRequest,
  CampaignSection,
  CampaignStatus,
  CampaignSummary,
  CampaignValidation,
  CartSettings,
  Category,
  CategoryAttributeLink,
  CategoryAttributeLinkRequest,
  CategoryNode,
  CategoryRequest,
  ClientUser,
  Coupon,
  CouponRequest,
  CourierAvailability,
  CourierDetail,
  CourierStatus,
  CourierSummary,
  CreateAdminNotificationCampaignRequest,
  CreateCourierRequest,
  CreateCourierResponse,
  CreateInAppMessageRequest,
  CreatePayoutRequest,
  Cursor,
  DeliveryDetail,
  DeliveryListFilter,
  DeliveryQuote,
  DeliverySettings,
  DeliveryStatus,
  DeliverySummary,
  EstimateAudienceRequest,
  EstimateAudienceResponse,
  HomeBootstrap,
  InAppMessage,
  InAppMessageMetrics,
  InAppMessageStatus,
  InAppTargetApp,
  LayoutVariant,
  LedgerEntryStatus,
  MerchantDetail,
  MerchantOrderStatus,
  MerchantStatus,
  MerchantSummary,
  OrderDetail,
  OrderListFilter,
  OrderSummary,
  Paged,
  Payout,
  PayoutStatus,
  PlatformSetting,
  PlatformSettingDetail,
  PreviewResponse,
  QuoteRequest,
  RefundStatus,
  ResolveFailureRequest,
  ResolveParams,
  ReviewStatus,
  SearchAnalytics,
  SectionMetric,
  SettingCategory,
  SettlementsResponse,
  UpdateDeliverySettingsRequest,
  UpdateInAppMessageRequest,
  UpdatePayoutStatusRequest,
  UpdatePlatformSettingRequest,
  Uuid,
} from './types'

// ---------- auth ----------
export const authApi = {
  login: (phoneNumber: string, password: string) =>
    request<AuthResponse>('/auth/login', {
      method: 'POST',
      auth: false,
      body: { phoneNumber, password, app: 'ADMIN_WEB' },
    }),
  logout: (refreshToken: string) => api.post<void>('/auth/logout', { refreshToken }),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post<void>('/auth/change-password', { currentPassword, newPassword }),
}

// ---------- merchants ----------
export const merchantsApi = {
  list: (f: { status?: MerchantStatus; q?: string; page?: number; size?: number }) =>
    api.get<Paged<MerchantSummary>>('/admin/merchants', f),
  get: (id: Uuid) => api.get<MerchantDetail>(`/admin/merchants/${id}`),
  updateStatus: (id: Uuid, status: MerchantStatus, reason?: string) =>
    api.patch<MerchantDetail>(`/admin/merchants/${id}/status`, { status, reason: reason || null }),
  updateCommission: (id: Uuid, commissionRate: string) =>
    api.patch<MerchantDetail>(`/admin/merchants/${id}/commission`, { commissionRate }),
  update: (id: Uuid, body: AdminUpdateMerchantRequest) => api.patch<MerchantDetail>(`/admin/merchants/${id}`, body),
}

// ---------- couriers ----------
export const couriersApi = {
  list: (f: { status?: CourierStatus; availability?: CourierAvailability; q?: string; page?: number; size?: number }) =>
    api.get<Paged<CourierSummary>>('/admin/couriers', f),
  get: (id: Uuid) => api.get<CourierDetail>(`/admin/couriers/${id}`),
  create: (body: CreateCourierRequest) => api.post<CreateCourierResponse>('/admin/couriers', body),
  update: (id: Uuid, body: AdminUpdateCourierRequest) => api.patch<CourierDetail>(`/admin/couriers/${id}`, body),
  changePassword: (id: Uuid, body: AdminChangeCourierPasswordRequest) =>
    api.post<AdminChangeCourierPasswordResponse>(`/admin/couriers/${id}/password`, body),
  updateStatus: (id: Uuid, status: CourierStatus, force?: boolean) =>
    api.patch<CourierDetail>(`/admin/couriers/${id}/status`, { status, force: force ?? null }),
  deliveries: (id: Uuid, f: { status?: DeliveryStatus; cursor?: string; limit?: number }) =>
    api.get<Cursor<DeliverySummary>>(`/admin/couriers/${id}/deliveries`, f),
}

// ---------- deliveries ----------
export const deliveriesApi = {
  list: (f: DeliveryListFilter) => api.get<Cursor<DeliverySummary>>('/admin/deliveries', { ...f }),
  get: (id: Uuid) => api.get<DeliveryDetail>(`/admin/deliveries/${id}`),
  assign: (id: Uuid, courierProfileId: Uuid) =>
    api.post<AssignDeliveryResponse>(`/admin/deliveries/${id}/assign`, { courierProfileId }),
  unassign: (id: Uuid, note?: string) => api.post<DeliveryDetail>(`/admin/deliveries/${id}/unassign`, { note: note || null }),
  resolveFailure: (id: Uuid, body: ResolveFailureRequest) =>
    api.post<DeliveryDetail>(`/admin/deliveries/${id}/resolve-failure`, body),
  unlockCode: (id: Uuid, note?: string) =>
    api.post<DeliveryDetail>(`/admin/deliveries/${id}/unlock-code`, { note: note || null }),
}

export const deliverySettingsApi = {
  get: () => api.get<DeliverySettings>('/admin/delivery-settings'),
  update: (body: UpdateDeliverySettingsRequest) => api.put<DeliverySettings>('/admin/delivery-settings', body),
  quote: (body: QuoteRequest) => api.post<DeliveryQuote>('/admin/delivery-settings/quote', body),
}

export const cartSettingsApi = {
  get: () => api.get<CartSettings>('/admin/cart-settings'),
  update: (maxItemsPerCart: number, version: number) =>
    api.put<CartSettings>('/admin/cart-settings', { maxItemsPerCart, version }),
}

// ---------- orders ----------
export const ordersApi = {
  list: (f: OrderListFilter) => api.get<Paged<OrderSummary>>('/admin/orders', { ...f }),
  get: (id: Uuid) => api.get<OrderDetail>(`/admin/orders/${id}`),
  cancelMerchantOrder: (merchantOrderId: Uuid, note: string) =>
    api.post<{ id: Uuid; status: MerchantOrderStatus }>(`/admin/merchant-orders/${merchantOrderId}/cancel`, { note }),
}

// ---------- refunds ----------
export const refundsApi = {
  list: (f: { status?: RefundStatus; page?: number; size?: number }) => api.get<Paged<AdminRefund>>('/admin/refunds', f),
  manualComplete: (id: Uuid, manualReference: string) =>
    api.post<AdminRefund>(`/admin/refunds/${id}/manual-complete`, { manualReference }),
  retry: (id: Uuid) => api.post<AdminRefund>(`/admin/refunds/${id}/retry`),
}

// ---------- settlements ----------
export const settlementsApi = {
  list: (f: { merchantId?: Uuid; status?: LedgerEntryStatus; from?: string; to?: string; page?: number; size?: number }) =>
    api.get<SettlementsResponse>('/admin/settlements', f),
  listPayouts: (f: { merchantId?: Uuid; status?: PayoutStatus; from?: string; to?: string; page?: number; size?: number }) =>
    api.get<Paged<AdminPayoutSummary>>('/admin/settlements/payouts', f),
  getPayout: (id: Uuid) => api.get<Payout>(`/admin/settlements/payouts/${id}`),
  createPayout: (body: CreatePayoutRequest) => api.post<Payout>('/admin/settlements/payouts', body),
  updatePayoutStatus: (id: Uuid, body: UpdatePayoutStatusRequest) =>
    api.patch<Payout>(`/admin/settlements/payouts/${id}/status`, body),
}

// ---------- catalog ----------
export const categoriesApi = {
  tree: () => api.get<CategoryNode[]>('/admin/categories'),
  get: (id: Uuid) => api.get<Category>(`/admin/categories/${id}`),
  create: (body: CategoryRequest) => api.post<Category>('/admin/categories', body),
  update: (id: Uuid, body: CategoryRequest) => api.put<Category>(`/admin/categories/${id}`, body),
  remove: (id: Uuid) => api.delete<void>(`/admin/categories/${id}`),
  replaceAttributes: (id: Uuid, links: CategoryAttributeLinkRequest[]) =>
    api.put<CategoryAttributeLink[]>(`/admin/categories/${id}/attributes`, links),
}

export const attributesApi = {
  list: () => api.get<Attribute[]>('/admin/attributes'),
  create: (body: AttributeRequest) => api.post<Attribute>('/admin/attributes', body),
  update: (id: Uuid, body: AttributeRequest) => api.put<Attribute>(`/admin/attributes/${id}`, body),
  values: (id: Uuid) => api.get<AttributeValue[]>(`/admin/attributes/${id}/values`),
  createValue: (id: Uuid, body: AttributeValueRequest) => api.post<AttributeValue>(`/admin/attributes/${id}/values`, body),
  updateValue: (id: Uuid, valueId: Uuid, body: AttributeValueRequest) =>
    api.put<AttributeValue>(`/admin/attributes/${id}/values/${valueId}`, body),
}

// ---------- coupons ----------
export const couponsApi = {
  list: (f: { isActive?: boolean; q?: string; page?: number; size?: number }) => api.get<Paged<Coupon>>('/admin/coupons', f),
  get: (id: Uuid) => api.get<Coupon>(`/admin/coupons/${id}`),
  create: (body: CouponRequest) => api.post<Coupon>('/admin/coupons', body),
  update: (id: Uuid, body: CouponRequest) => api.put<Coupon>(`/admin/coupons/${id}`, body),
}

// ---------- campaigns ----------
export const campaignsApi = {
  list: (f: { status?: CampaignStatus; page?: number; size?: number }) =>
    api.get<Paged<CampaignSummary>>('/admin/campaigns', f),
  get: (id: Uuid) => api.get<Campaign>(`/admin/campaigns/${id}`),
  create: (body: CampaignRequest) => api.post<Campaign>('/admin/campaigns', body),
  update: (id: Uuid, body: CampaignRequest) => api.put<Campaign>(`/admin/campaigns/${id}`, body),
  duplicate: (id: Uuid) => api.post<Campaign>(`/admin/campaigns/${id}/duplicate`),
  replaceSections: (id: Uuid, sections: CampaignSection[], version?: number) =>
    api.put<Campaign>(`/admin/campaigns/${id}/sections`, sections, version !== undefined ? { version } : undefined),
  replaceBanners: (id: Uuid, banners: CampaignBanner[], version?: number) =>
    api.put<Campaign>(`/admin/campaigns/${id}/banners`, banners, version !== undefined ? { version } : undefined),
  validate: (id: Uuid) => api.post<CampaignValidation>(`/admin/campaigns/${id}/validate`),
  preview: (id: Uuid, simulateVariant: LayoutVariant | null, simulateAt: string | null) =>
    api.post<PreviewResponse>(`/admin/campaigns/${id}/preview`, { simulateVariant, simulateAt }),
  resolve: (id: Uuid, params: ResolveParams) => api.get<HomeBootstrap>(`/admin/campaigns/${id}/resolve`, { ...params }),
  publish: (id: Uuid) => api.post<Campaign>(`/admin/campaigns/${id}/publish`),
  archive: (id: Uuid) => api.post<Campaign>(`/admin/campaigns/${id}/archive`),
}

// ---------- reviews ----------
export const reviewsApi = {
  list: (f: { status?: ReviewStatus; merchantId?: Uuid; productId?: Uuid; rating?: number; page?: number; size?: number }) =>
    api.get<Paged<AdminReview>>('/admin/reviews', f),
  changeStatus: (id: Uuid, status: ReviewStatus, reason?: string) =>
    api.patch<AdminReview>(`/admin/reviews/${id}/status`, { status, reason: reason || null }),
}

// ---------- analytics ----------
export const analyticsApi = {
  overview: (from?: string, to?: string) => api.get<AdminOverview>('/admin/analytics/overview', { from, to }),
  sections: (from?: string, to?: string, variant?: string) =>
    api.get<SectionMetric[]>('/admin/analytics/sections', { from, to, variant }),
  searches: (from?: string, to?: string, limit?: number) =>
    api.get<SearchAnalytics>('/admin/analytics/searches', { from, to, limit }),
}

// ---------- notifications (ADMIN_ALERT inbox, decision #88) ----------
export const notificationsApi = {
  list: (cursor?: string, size = 30) => api.get<Cursor<AppNotification>>('/me/notifications', { cursor, size }),
  markRead: (id: Uuid) => api.patch<void>(`/me/notifications/${id}/read`),
  markAllRead: () => api.post<void>('/me/notifications/read-all'),
}

// ---------- buyers (legacy users module mapped at the server root: /clients, not /api/v1) ----------
export const clientsApi = {
  list: (page: number, size: number) =>
    request<Paged<ClientUser>>('/clients', { root: true, query: { page, size, sort: 'createdAt,desc' } }),
  deactivate: (id: Uuid) => request<void>(`/clients/${id}/deactivate`, { root: true, method: 'PATCH' }),
}

// ---------- users directory & detail ----------
export const usersApi = {
  list: (f: {
    role?: string
    isActive?: boolean
    q?: string
    createdFrom?: string
    createdTo?: string
    page?: number
    size?: number
  }) => api.get<Paged<AdminUserSummary>>('/admin/users', f),
  get: (id: Uuid) => api.get<AdminUserDetail>(`/admin/users/${id}`),
  orders: (id: Uuid, f?: { page?: number; size?: number }) => api.get<Paged<OrderSummary>>(`/admin/users/${id}/orders`, f),
  reviews: (id: Uuid, f?: { page?: number; size?: number }) => api.get<Paged<AdminReview>>(`/admin/users/${id}/reviews`, f),
  updateStatus: (id: Uuid, isActive: boolean) => api.patch<AdminUserDetail>(`/admin/users/${id}/status`, { isActive }),
}

// ---------- engagement (FCM push campaigns & in-app messages) ----------
export const pushCampaignsApi = {
  list: (f: { status?: AdminNotificationCampaignStatus; page?: number; size?: number }) =>
    api.get<Paged<AdminNotificationCampaign>>('/admin/notifications/campaigns', f),
  get: (id: Uuid) => api.get<AdminNotificationCampaign>(`/admin/notifications/campaigns/${id}`),
  create: (body: CreateAdminNotificationCampaignRequest) =>
    api.post<AdminNotificationCampaign>('/admin/notifications/campaigns', body),
  createAndSend: async (body: CreateAdminNotificationCampaignRequest) => {
    const created = await pushCampaignsApi.create({ ...body, sendImmediately: false, scheduledAt: undefined })
    return pushCampaignsApi.send(created.id)
  },
  estimateAudience: (body: EstimateAudienceRequest) =>
    api.post<EstimateAudienceResponse>('/admin/notifications/campaigns/estimate-audience', body),
  send: (id: Uuid) => api.post<AdminNotificationCampaign>(`/admin/notifications/campaigns/${id}/send`),
  cancel: (id: Uuid) => api.post<AdminNotificationCampaign>(`/admin/notifications/campaigns/${id}/cancel`),
}

export const inAppMessagesApi = {
  list: (f: { status?: InAppMessageStatus; targetApp?: InAppTargetApp; page?: number; size?: number }) =>
    api.get<Paged<InAppMessage>>('/admin/in-app-messages', f),
  get: (id: Uuid) => api.get<InAppMessage>(`/admin/in-app-messages/${id}`),
  create: (body: CreateInAppMessageRequest) => api.post<InAppMessage>('/admin/in-app-messages', body),
  update: (id: Uuid, body: UpdateInAppMessageRequest) => api.put<InAppMessage>(`/admin/in-app-messages/${id}`, body),
  activate: (id: Uuid) => api.post<InAppMessage>(`/admin/in-app-messages/${id}/activate`),
  pause: (id: Uuid) => api.post<InAppMessage>(`/admin/in-app-messages/${id}/pause`),
  archive: (id: Uuid) => api.post<InAppMessage>(`/admin/in-app-messages/${id}/archive`),
  metrics: (id: Uuid) => api.get<InAppMessageMetrics>(`/admin/in-app-messages/${id}/metrics`),
}

// ---------- remote platform settings (ldc.*) ----------
export const platformSettingsApi = {
  list: (category?: SettingCategory) => api.get<PlatformSetting[]>('/admin/settings', category ? { category } : undefined),
  get: (key: string) => api.get<PlatformSettingDetail>(`/admin/settings/${encodeURIComponent(key)}`),
  update: (key: string, body: UpdatePlatformSettingRequest) =>
    api.put<PlatformSetting>(`/admin/settings/${encodeURIComponent(key)}`, body),
  bulkUpdate: (body: BulkUpdatePlatformSettingsRequest) => api.patch<PlatformSetting[]>('/admin/settings', body),
  reset: (key: string, reason?: string) =>
    api.delete<PlatformSetting>(`/admin/settings/${encodeURIComponent(key)}`, reason ? { reason } : undefined),
}
