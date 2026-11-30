// DTOs of the admin endpoints, mirrored from the backend records (das-coisas-backend, spec 16.11).
// Money fields annotated with @MoneyAmount arrive as strings ("12500.00"); other BigDecimal fields
// (rates, coordinates) arrive as JSON numbers.

export type Uuid = string
export type IsoInstant = string
export type IsoDate = string
export type Money = string
export type Decimal = number | string

// ---------- envelopes (spec 1.5) ----------

export interface ApiErrorBody {
  code: string
  message: string
  details?: Record<string, unknown> | null
}

export interface ApiEnvelope<T> {
  success: boolean
  data: T
  error: ApiErrorBody | null
  timestamp: IsoInstant
}

export interface Paged<T> {
  items: T[]
  page: number
  size: number
  totalItems: number
  totalPages: number
}

export interface Cursor<T> {
  items: T[]
  nextCursor: string | null
}

// ---------- auth (16.0) ----------

export interface AuthUser {
  id: Uuid
  roles: string[]
  firstName: string
  mustChangePassword: boolean
}

export interface AuthResponse {
  accessToken: string
  refreshToken: string
  expiresIn: number
  user: AuthUser
}

// ---------- merchants ----------

export type MerchantStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'
export type PersonType = 'SINGULAR' | 'COMPANY'

export interface MerchantSummary {
  id: Uuid
  storeName: string
  slug: string | null
  personType: PersonType | null
  nif: string | null
  phoneNumber: string | null
  email: string | null
  status: MerchantStatus
  isAcceptingOrders: boolean
  commissionRate: Decimal
  submittedAt: IsoInstant | null
  approvedAt: IsoInstant | null
  createdAt: IsoInstant
}

export interface PickupAddress {
  id: Uuid
  provinceId: Uuid | null
  municipalityId: Uuid | null
  province: string | null
  municipality: string | null
  neighborhood: string | null
  street: string | null
  building: string | null
  reference: string | null
  resumeLocation: string | null
  latitude: Decimal | null
  longitude: Decimal | null
  locationSource: string | null
}

export interface OpeningHour {
  id: Uuid
  dayOfWeek: number
  opensAt: string
  closesAt: string
}

export interface MerchantDetail {
  id: Uuid
  storeName: string
  slug: string | null
  personType: PersonType | null
  nif: string | null
  logoUrl: string | null
  coverUrl: string | null
  description: string | null
  phoneNumber: string | null
  whatsappNumber: string | null
  email: string | null
  status: MerchantStatus
  rejectionReason: string | null
  approvalNote: string | null
  isAcceptingOrders: boolean
  commissionRate: Decimal
  averageRating: Decimal
  reviewCount: number
  followerCount: number
  submittedAt: IsoInstant | null
  approvedAt: IsoInstant | null
  createdAt: IsoInstant
  updatedAt: IsoInstant
  version: number
  ownerFirstName: string | null
  ownerLastName: string | null
  ownerPhoneNumber: string | null
  ownerEmail: string | null
  pickupAddress: PickupAddress | null
  openingHours: OpeningHour[]
}

// ---------- couriers ----------

export type CourierStatus = 'ACTIVE' | 'SUSPENDED'
export type CourierAvailability = 'ON_DUTY' | 'OFF_DUTY'
export type VehicleType = 'MOTORCYCLE' | 'CAR' | 'BICYCLE'

export interface CourierSummary {
  id: Uuid
  firstName: string
  lastName: string
  phoneNumber: string
  vehicleType: VehicleType
  vehiclePlate: string | null
  status: CourierStatus
  availability: CourierAvailability
  mustChangePassword: boolean
  lastLocationAt: IsoInstant | null
  createdAt: IsoInstant
}

export interface CourierDetail extends CourierSummary {
  lastLatitude: Decimal | null
  lastLongitude: Decimal | null
  activeDeliveryCount: number
  maxActiveDeliveries: number
  deliveredToday: number
  createdById: Uuid | null
  updatedAt: IsoInstant
}

export interface CreateCourierRequest {
  firstName: string
  lastName: string
  phoneNumber: string
  vehicleType: VehicleType
  vehiclePlate?: string | null
}

export interface CreateCourierResponse {
  courier: CourierDetail
  temporaryPassword: string
}

// ---------- deliveries ----------

export type DeliveryStatus = 'PENDING' | 'AVAILABLE' | 'ASSIGNED' | 'PICKED_UP' | 'DELIVERED' | 'FAILED' | 'CANCELLED'
export type DeliveryFailureReason = 'BUYER_UNREACHABLE' | 'WRONG_ADDRESS' | 'REFUSED' | 'OTHER'
export type AdminDeliveryAction = 'ASSIGN' | 'UNASSIGN' | 'RESOLVE_FAILURE' | 'UNLOCK_CODE'

export interface DeliveryCourier {
  id: Uuid
  firstName: string
  lastName: string
  phoneNumber: string
  vehicleType: string
  vehiclePlate: string | null
}

export interface DeliverySummary {
  id: Uuid
  merchantOrderId: Uuid
  orderId: Uuid
  orderNumber: string
  subOrderNumber: string
  status: DeliveryStatus
  merchantOrderStatus: string
  storeName: string
  pickupNeighborhood: string | null
  dropoffNeighborhood: string | null
  courier: DeliveryCourier | null
  distanceMeters: number
  fee: Money
  attemptNumber: number
  codeLocked: boolean
  codeFailedAttempts: number
  failureReason: DeliveryFailureReason | null
  availableAt: IsoInstant | null
  unclaimedMinutes: number | null
  assignedAt: IsoInstant | null
  pickedUpAt: IsoInstant | null
  deliveredAt: IsoInstant | null
  failedAt: IsoInstant | null
  createdAt: IsoInstant
  updatedAt: IsoInstant
  allowedActions: AdminDeliveryAction[]
}

export interface DeliveryHistoryEntry {
  fromStatus: string | null
  toStatus: string
  actorType: string
  actorUserId: Uuid | null
  reason: string | null
  note: string | null
  actorLatitude: Decimal | null
  actorLongitude: Decimal | null
  createdAt: IsoInstant
}

export interface DeliveryDetail {
  id: Uuid
  merchantOrderId: Uuid
  orderId: Uuid
  orderNumber: string
  subOrderNumber: string
  status: DeliveryStatus
  courier: DeliveryCourier | null
  distanceMeters: number
  fee: Money
  deliveryCode: string | null
  codeFailedAttempts: number
  codeLocked: boolean
  attemptNumber: number
  failureReason: DeliveryFailureReason | null
  failureNote: string | null
  availableAt: IsoInstant | null
  unclaimedMinutes: number | null
  assignedAt: IsoInstant | null
  pickedUpAt: IsoInstant | null
  deliveredAt: IsoInstant | null
  failedAt: IsoInstant | null
  unclaimedAlertedAt: IsoInstant | null
  createdAt: IsoInstant
  updatedAt: IsoInstant
  pickup: {
    storeName: string
    phoneNumber: string | null
    neighborhood: string | null
    street: string | null
    reference: string | null
    latitude: Decimal | null
    longitude: Decimal | null
  } | null
  dropoff: {
    recipientName: string | null
    recipientPhone: string | null
    neighborhood: string | null
    street: string | null
    building: string | null
    reference: string | null
    latitude: Decimal | null
    longitude: Decimal | null
  } | null
  items: { name: string; variantLabel: string | null; quantity: number }[]
  allowedActions: AdminDeliveryAction[]
  statusHistory: DeliveryHistoryEntry[]
}

export interface AssignDeliveryResponse {
  delivery: DeliveryDetail
  warnings: string[]
}

export interface ResolveFailureRequest {
  action: 'REATTEMPT' | 'CANCEL'
  refundDeliveryFee?: boolean
  restock?: boolean
  note?: string
}

export interface DeliveryListFilter {
  status?: DeliveryStatus
  unclaimedOnly?: boolean
  failedOnly?: boolean
  codeLocked?: boolean
  cursor?: string
  limit?: number
}

// ---------- delivery settings ----------

export interface DeliverySettings {
  baseFee: Money
  pricePerKm: Money
  minFee: Money
  maxFee: Money
  roundingStep: Money
  maxDeliveryRadiusKm: Decimal
  freeDeliveryThreshold: Money | null
  updatedById: Uuid | null
  version: number
  updatedAt: IsoInstant
}

export interface UpdateDeliverySettingsRequest {
  baseFee: string
  pricePerKm: string
  minFee: string
  maxFee: string
  roundingStep: string
  maxDeliveryRadiusKm: string
  freeDeliveryThreshold: string | null
  version: number
}

export interface QuoteRequest {
  storeLat: string
  storeLng: string
  dropoffLat: string
  dropoffLng: string
  subtotal: string
}

export interface DeliveryQuote {
  distanceMeters: number
  fee: Money
  feeBeforeFreeDelivery: Money
  freeDelivery: boolean
  remainingForFreeDelivery: Money
  outOfRange: boolean
}

// ---------- cart settings ----------

export interface CartSettings {
  maxItemsPerCart: number
  updatedById: Uuid | null
  version: number
  updatedAt: IsoInstant
}

// ---------- orders ----------

export type PaymentMethod = 'MULTICAIXA_EXPRESS' | 'PAYMENT_REFERENCE'
export type OrderPaymentStatus = 'PENDING' | 'PAID' | 'EXPIRED' | 'PARTIALLY_REFUNDED' | 'REFUNDED'
export type OrderFulfillmentStatus = 'AWAITING_PAYMENT' | 'IN_PROGRESS' | 'PARTIALLY_DELIVERED' | 'COMPLETED' | 'CANCELLED'
export type MerchantOrderStatus =
  | 'PENDING_PAYMENT'
  | 'AWAITING_CONFIRMATION'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY_FOR_DELIVERY'
  | 'COURIER_ASSIGNED'
  | 'PICKED_UP'
  | 'DELIVERED'
  | 'DELIVERY_FAILED'
  | 'CANCELLED'
export type PaymentStatus = 'INITIATING' | 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'EXPIRED' | 'CANCELLED'
export type RefundStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'MANUAL_REQUIRED' | 'MANUAL_COMPLETED'
export type RefundReason =
  | 'BUYER_CANCELLED'
  | 'MERCHANT_REJECTED'
  | 'MERCHANT_TIMEOUT'
  | 'ADMIN_CANCELLED'
  | 'DELIVERY_FAILED'
  | 'LATE_PAYMENT'

export interface OrderSummary {
  id: Uuid
  orderNumber: string
  buyerUserId: Uuid
  buyerName: string | null
  buyerPhone: string | null
  recipientName: string | null
  recipientPhone: string | null
  paymentMethod: PaymentMethod
  paymentStatus: OrderPaymentStatus
  fulfillmentStatus: OrderFulfillmentStatus
  grandTotal: Money
  refundedTotal: Money
  merchantOrderCount: number
  itemCount: number
  storeNames: string[]
  expiresAt: IsoInstant | null
  paidAt: IsoInstant | null
  createdAt: IsoInstant
}

export interface OrderPayment {
  id: Uuid
  attemptNumber: number
  method: PaymentMethod
  provider: string | null
  providerPaymentId: string | null
  status: PaymentStatus
  amount: Money
  maskedPhoneNumber: string | null
  referenceEntity: string | null
  referenceNumber: string | null
  expiresAt: IsoInstant | null
  paidAt: IsoInstant | null
  failureCode: string | null
  failureMessage: string | null
  createdAt: IsoInstant
  updatedAt: IsoInstant
}

export interface OrderRefund {
  id: Uuid
  paymentId: Uuid
  merchantOrderId: Uuid | null
  subOrderNumber: string | null
  amount: Money
  reason: RefundReason
  status: RefundStatus
  providerRefundId: string | null
  manualReference: string | null
  processedById: Uuid | null
  failureMessage: string | null
  attempts: number
  nextAttemptAt: IsoInstant | null
  createdAt: IsoInstant
  updatedAt: IsoInstant
}

export interface OrderItem {
  id: Uuid
  productId: Uuid
  variantId: Uuid
  productName: string
  sku: string | null
  variantLabel: string | null
  imageUrl: string | null
  regularUnitPrice: Money
  unitPrice: Money
  quantity: number
  totalPrice: Money
}

export interface OrderDeliverySummary {
  id: Uuid
  status: DeliveryStatus
  courierProfileId: Uuid | null
  courierName: string | null
  courierPhone: string | null
  courierVehicleType: string | null
  distanceMeters: number
  fee: Money
  deliveryCode: string | null
  codeFailedAttempts: number
  codeLocked: boolean
  attemptNumber: number
  failureReason: DeliveryFailureReason | null
  failureNote: string | null
  availableAt: IsoInstant | null
  assignedAt: IsoInstant | null
  pickedUpAt: IsoInstant | null
  deliveredAt: IsoInstant | null
  failedAt: IsoInstant | null
  unclaimedAlertedAt: IsoInstant | null
}

export interface OrderMerchantOrder {
  id: Uuid
  subOrderNumber: string
  merchantProfileId: Uuid
  storeName: string
  storePhone: string | null
  status: MerchantOrderStatus
  subtotal: Money
  discountAmount: Money
  discountFundedBy: 'PLATFORM' | 'MERCHANT' | null
  deliveryFee: Money
  total: Money
  commissionRate: Decimal
  commissionAmount: Money
  merchantPayout: Money
  cancelReason: string | null
  cancelNote: string | null
  canAdminCancel: boolean
  confirmedAt: IsoInstant | null
  readyAt: IsoInstant | null
  deliveredAt: IsoInstant | null
  cancelledAt: IsoInstant | null
  createdAt: IsoInstant
  delivery: OrderDeliverySummary | null
  items: OrderItem[]
  statusHistory: DeliveryHistoryEntry[]
}

export interface OrderDetail {
  id: Uuid
  orderNumber: string
  buyer: { id: Uuid; firstName: string | null; lastName: string | null; phoneNumber: string | null; email: string | null } | null
  paymentMethod: PaymentMethod
  paymentStatus: OrderPaymentStatus
  fulfillmentStatus: OrderFulfillmentStatus
  itemsSubtotal: Money
  discountTotal: Money
  deliveryFeeTotal: Money
  grandTotal: Money
  refundedTotal: Money
  couponId: Uuid | null
  couponCode: string | null
  deliveryAddress: {
    recipientName: string | null
    recipientPhone: string | null
    province: string | null
    municipality: string | null
    neighborhood: string | null
    street: string | null
    building: string | null
    reference: string | null
    latitude: Decimal | null
    longitude: Decimal | null
  } | null
  expiresAt: IsoInstant | null
  paidAt: IsoInstant | null
  expiredAt: IsoInstant | null
  createdAt: IsoInstant
  updatedAt: IsoInstant
  payments: OrderPayment[]
  refunds: OrderRefund[]
  merchantOrders: OrderMerchantOrder[]
}

export interface OrderListFilter {
  q?: string
  paymentStatus?: OrderPaymentStatus
  fulfillmentStatus?: OrderFulfillmentStatus
  page?: number
  size?: number
}

// ---------- refunds ----------

export interface AdminRefund extends OrderRefund {
  orderId: Uuid
  orderNumber: string
}

// ---------- settlements ----------

export type LedgerEntryStatus = 'PENDING' | 'PAID_OUT'

export interface MerchantSettlementTotals {
  merchantProfileId: Uuid
  storeName: string
  pending: Money
  pendingCount: number
  paidOut: Money
}

export interface LedgerEntry {
  id: Uuid
  merchantProfileId: Uuid
  storeName: string
  merchantOrderId: Uuid
  subOrderNumber: string
  grossAmount: Money
  commissionRate: Decimal
  commissionAmount: Money
  netAmount: Money
  status: LedgerEntryStatus
  payoutId: Uuid | null
  payoutReference: string | null
  paidAt: IsoInstant | null
  deliveredAt: IsoInstant | null
  createdAt: IsoInstant
}

export interface SettlementsResponse {
  merchants: MerchantSettlementTotals[]
  entries: Paged<LedgerEntry>
}

export interface CreatePayoutRequest {
  merchantProfileId: Uuid
  ledgerEntryIds: Uuid[]
  reference: string
  paidAt: IsoInstant
}

export interface Payout {
  id: Uuid
  merchantProfileId: Uuid
  amount: Money
  reference: string
  paidAt: IsoInstant
  createdById: Uuid
  createdAt: IsoInstant
  ledgerEntryIds: Uuid[]
}

// ---------- catalog ----------

export interface CategoryNode {
  id: Uuid
  parentId: Uuid | null
  name: string
  slug: string
  iconUrl: string | null
  isActive: boolean
  sortOrder: number
  children: CategoryNode[]
}

export interface Category {
  id: Uuid
  parentId: Uuid | null
  name: string
  slug: string
  iconUrl: string | null
  isActive: boolean
  sortOrder: number
  createdAt: IsoInstant
  updatedAt: IsoInstant
}

export interface CategoryRequest {
  parentId: Uuid | null
  name: string
  slug?: string | null
  iconUrl?: string | null
  isActive: boolean
  sortOrder: number
}

export interface CategoryAttributeLink {
  attributeId: Uuid
  code: string
  displayName: string
  isVisual: boolean
  isRequired: boolean
  sortOrder: number
}

export interface CategoryAttributeLinkRequest {
  attributeId: Uuid
  isRequired: boolean
  sortOrder: number
}

export interface Attribute {
  id: Uuid
  code: string
  displayName: string
  isVisual: boolean
  sortOrder: number
  createdAt: IsoInstant
  updatedAt: IsoInstant
}

export interface AttributeRequest {
  code?: string
  displayName: string
  isVisual: boolean
  sortOrder: number
}

export interface AttributeValue {
  id: Uuid
  attributeId: Uuid
  value: string
  metadata: Record<string, unknown>
  isActive: boolean
  sortOrder: number
  createdAt: IsoInstant
  updatedAt: IsoInstant
}

export interface AttributeValueRequest {
  value: string
  metadata: Record<string, unknown>
  isActive: boolean
  sortOrder: number
}

// ---------- coupons ----------

export type CouponType = 'PERCENTAGE' | 'FIXED_AMOUNT'

export interface Coupon {
  id: Uuid
  code: string
  scope: 'PLATFORM' | 'MERCHANT'
  merchantProfileId: Uuid | null
  type: CouponType
  value: Money
  maxDiscount: Money | null
  minSubtotal: Money | null
  startsAt: IsoInstant
  endsAt: IsoInstant
  usageLimitTotal: number | null
  usageLimitPerUser: number
  usedCount: number
  isActive: boolean
  createdById: Uuid | null
  version: number
  createdAt: IsoInstant
  updatedAt: IsoInstant
}

export interface CouponRequest {
  code?: string
  type: CouponType
  value: string
  maxDiscount: string | null
  minSubtotal: string | null
  startsAt: IsoInstant
  endsAt: IsoInstant
  usageLimitTotal: number | null
  usageLimitPerUser: number | null
  isActive: boolean
  version?: number
}

// ---------- campaigns (9, 16.11) ----------

export type CampaignStatus = 'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | 'ARCHIVED'
export type CampaignTheme = 'DEFAULT' | 'FLASH_EVENT' | 'SEASONAL' | 'BLACK_FRIDAY' | 'CHRISTMAS'
export type LayoutVariant = 'ALL' | 'CONTROL' | 'VARIANT_B'
export type HomeSectionType =
  | 'ONBOARDING_INTERESTS'
  | 'CAMPAIGN_BANNER'
  | 'CATEGORIES'
  | 'FLASH_DEALS'
  | 'ABANDONED_CART_NUDGE'
  | 'WISHLIST_PRICE_DROP'
  | 'CONTINUE_BROWSING'
  | 'RECOMMENDED_FOR_YOU'
  | 'NEARBY_MERCHANTS'
  | 'BUY_AGAIN'
  | 'FOLLOWED_MERCHANTS_NEW'
  | 'TRENDING'
  | 'DISCOVERY_FEED'

export interface CampaignSummary {
  id: Uuid
  name: string
  theme: CampaignTheme
  status: CampaignStatus
  isDefault: boolean
  priority: number
  startsAt: IsoInstant | null
  endsAt: IsoInstant | null
  layoutVersion: number
  publishedAt: IsoInstant | null
  version: number
  createdAt: IsoInstant
  updatedAt: IsoInstant
}

export interface CampaignSection {
  variant: LayoutVariant
  sectionType: string
  position: number
  title: string | null
}

export interface CampaignBanner {
  imageUrl: string
  deepLink: string
  altText: string
  position: number
}

export interface Campaign extends CampaignSummary {
  createdById: Uuid
  publishedById: Uuid | null
  sections: CampaignSection[]
  banners: CampaignBanner[]
}

export interface CampaignRequest {
  name: string
  theme: CampaignTheme
  isDefault: boolean
  priority: number
  startsAt: IsoInstant | null
  endsAt: IsoInstant | null
  version?: number
}

export interface ValidationIssue {
  code: string
  message: string
  variant: LayoutVariant | null
  sectionType: string | null
  bannerPosition: number | null
}

export interface CampaignValidation {
  errors: ValidationIssue[]
  warnings: ValidationIssue[]
}

export interface PreviewResponse {
  token: string
  deepLink: string
  qrCodePngBase64: string
  expiresAt: IsoInstant
}

export interface ProductCard {
  id: Uuid
  name: string
  imageUrl: string | null
  price: Money
  compareAtPrice: Money | null
  discountPercent: number | null
  dealEndsAt: IsoInstant | null
  isFlashDeal: boolean
  averageRating: number
  reviewCount: number
  inStock: boolean
  merchant: { id: Uuid; storeName: string } | null
  hasVariants: boolean
  defaultVariantId: Uuid | null
}

export interface BootstrapSection {
  id: string
  type: string
  load: 'INLINE' | 'LAZY'
  title: string | null
  endpoint?: string
}

export interface HomeBootstrap {
  layoutVersion: number
  minSupportedAppVersion: number
  latestAppVersion: number
  flags: { campaignTheme: CampaignTheme; homeLayoutVariant: LayoutVariant | null; isPreview: boolean }
  sections: BootstrapSection[]
  context: {
    deliveryCity: string | null
    deliveryAddressId: Uuid | null
    freeDeliveryThreshold: Money | null
    searchPlaceholders: string[]
  } | null
  summary: { cartItemCount: number; unreadNotificationsCount: number; activeOrdersCount: number } | null
  inline: {
    campaignBanner?: { items: { imageUrl: string; deepLink: string; altText: string }[] }
    categories?: { id: Uuid; name: string; iconUrl: string | null }[]
    flashDeals?: { endsAt: IsoInstant | null; items: ProductCard[] }
    [key: string]: unknown
  } | null
}

export interface ResolveParams {
  variant?: LayoutVariant
  at?: IsoInstant
  appVersion?: number
  userId?: Uuid
}

// ---------- reviews ----------

export type ReviewStatus = 'PUBLISHED' | 'HIDDEN'

export interface AdminReview {
  id: Uuid
  productId: Uuid
  productName: string
  merchantProfileId: Uuid
  storeName: string
  orderItemId: Uuid
  userId: Uuid
  authorName: string | null
  variantLabel: string | null
  rating: number
  status: ReviewStatus
  hiddenReason: string | null
  createdAt: IsoInstant
}

// ---------- analytics (11.7) ----------

export interface SectionMetric {
  sourceSection: string
  variant: string | null
  impressions: number
  clicks: number
  ctr: Decimal | null
  addToCarts: number
  addToCartRate: Decimal | null
  orderedItems: number
  revenue: Money
}

export interface ZeroResultQuery {
  query: string
  zeroResultCount: number
  searchCount: number
}

export interface AdminOverview {
  from: IsoDate
  to: IsoDate
  sales: {
    gmv: Money
    refunds: Money
    orders: number
    aov: Money
    netRevenue: Money
    commission: Money
    deliveryFees: Money
  }
  funnel: {
    productViewSessions: number
    addToCartSessions: number
    checkoutStartedSessions: number
    paidOrders: number
    addToCartRate: Decimal | null
    checkoutStartedRate: Decimal | null
    paidOrderRate: Decimal | null
  }
  activeUsers: { daily: { day: IsoDate; dau: number }[]; averageDau: Decimal | null; wau: number }
  repeatPurchase: { buyers: number; repeatBuyers: number; rate: Decimal | null }
  sections: SectionMetric[]
  zeroResultSearches: ZeroResultQuery[]
  paymentExpiry: { paymentMethod: string; createdOrders: number; expiredOrders: number; rate: Decimal | null }[]
  delivery: {
    medianAssignSeconds: number | null
    medianPickupSeconds: number | null
    medianDeliverySeconds: number | null
    pickups: number
    failures: { reason: string; count: number; rate: Decimal | null }[]
    unclaimedCount: number
  }
  merchants: {
    medianConfirmationSeconds: number | null
    awaitingConfirmation: number
    rejected: number
    rejectionRate: Decimal | null
    timedOut: number
    timeoutRate: Decimal | null
  }
}

export interface SearchAnalytics {
  top: { query: string; searchCount: number; zeroResultCount: number; clickCount: number; ctr: Decimal | null }[]
  zeroResult: ZeroResultQuery[]
}

// ---------- notifications (ADMIN_ALERT inbox) ----------

export interface AppNotification {
  id: Uuid
  type: string
  title: string
  body: string
  deepLink: string | null
  data: Record<string, unknown> | null
  readAt: IsoInstant | null
  createdAt: IsoInstant
}

// ---------- buyers (/clients, legacy users module) ----------

export interface ClientUser {
  id: Uuid
  name: string | null
  phoneNumber: string | null
  email: string | null
  imageUrl: string | null
  roles: ({ name?: string } | string)[]
  active: boolean
  verifiedEmail: boolean
  verifiedPhoneNumber: boolean
}
