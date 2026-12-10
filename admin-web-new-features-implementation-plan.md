# Loja das Coisas — Admin Web Implementation Plan (New Backoffice Features)

> **Scope:** Frontend implementation plan for the **Admin Web** (platform backoffice for `ADMIN` / `SUPER_USER`) covering **only** the 7 newly added/extended backend capabilities.
>
> **Backend Source of Truth:** All endpoints, query parameters, TypeScript contracts, enums, validation rules, and error codes below match the implemented Spring Boot backend (`src/main/java/ao/aka/loja_das_coisas/`).
>
> **Base URL:** `/api/v1` · **Auth:** Bearer RSA JWT (`roles` includes `ADMIN` or `SUPER_USER`) · **UI Copy:** Portuguese (`pt-AO`) · **Money:** strings `"12500.00"` (`AOA`) · **Timestamps:** ISO-8601 UTC from API, formatted in `Africa/Luanda`.

---

## Table of Contents

1. [Navigation, Routes & Shared Conventions](#1-navigation-routes--shared-conventions)
2. [Verified Backend Contracts & TypeScript Types](#2-verified-backend-contracts--typescript-types)
   - [2.1 Store Full Edit & IBAN](#21-store-full-edit--iban)
   - [2.2 Store Payout Status Lifecycle & IBAN View](#22-store-payout-status-lifecycle--iban-view)
   - [2.3 Courier Full Edit & Password Reset](#23-courier-full-edit--password-reset)
   - [2.4 Rich User Directory & Detail](#24-rich-user-directory--detail)
   - [2.5 Engagement Notifications (FCM Push & In-App Messages + FIAM)](#25-engagement-notifications-fcm-push--in-app-messages--fiam)
   - [2.6 Active Home Layout Editing](#26-active-home-layout-editing)
   - [2.7 Remote Platform Settings (`ldc.*`)](#27-remote-platform-settings-ldc)
3. [Phased Admin Web Implementation Plan](#3-phased-admin-web-implementation-plan)
   - [Phase 1 — Store Full Edit & Bank/IBAN Details](#phase-1--store-full-edit--bankiban-details)
   - [Phase 2 — Store Payout Status Management & IBAN View](#phase-2--store-payout-status-management--iban-view)
   - [Phase 3 — Courier Full Edit & Password Reset](#phase-3--courier-full-edit--password-reset)
   - [Phase 4 — Rich User Directory & Detail Page](#phase-4--rich-user-directory--detail-page)
   - [Phase 5 — Engagement Notifications (FCM Push & In-App Messages)](#phase-5--engagement-notifications-fcm-push--in-app-messages)
   - [Phase 6 — Live Home Layout Editing (Published & Scheduled)](#phase-6--live-home-layout-editing-published--scheduled)
   - [Phase 7 — Remote Platform Settings (`ldc.*`)](#phase-7--remote-platform-settings-ldc)
4. [Error Handling Matrix & QA Checklist](#4-error-handling-matrix--qa-checklist)

---

## 1. Navigation, Routes & Shared Conventions

### 1.1 Extended & New Admin Web Routes

| Area | Route | Action | Feature |
| :--- | :--- | :--- | :- |
| **Merchants** | `/merchants/:id` | **Extend** edit form (`slug`, `rejectionReason`, `commissionRate`, `iban`, `ibanHolderName`, `bankName`, `version`) | #1 |
| **Settlements** | `/settlements` | **Extend** merchant totals table with IBAN + `inPayout`; add **Payouts** tab & payout detail/status modal | #2 |
| **Couriers** | `/couriers/:id` | **Extend** detail view with full edit form + reset password modal | #3 |
| **Users** *(new)* | `/users`, `/users/:id` | **Add** sidebar item `Utilizadores` (`ADMIN` / `SUPER_USER`) | #4 |
| **Engagement** *(new)* | `/engagement/push`, `/engagement/in-app` | **Add** sidebar group `Comunicação` / `Engajamento` (Push FCM + Mensagens In-App) | #5 |
| **Campaigns** | `/campaigns/:id` | **Unlock** editor for `PUBLISHED` & `SCHEDULED` campaigns (keep `ARCHIVED` read-only) | #6 |
| **Settings** *(new)* | `/settings` | **Add** sidebar item `Configurações` (`ldc.*` grouped by category) | #7 |

### 1.2 Shared API Envelope & Formatting Helpers

All JSON responses follow `ApiResponse<T>`:

```ts
export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown> | null;
  } | null;
  timestamp: string; // ISO-8601 UTC
}

export interface PagedResponse<T> {
  items: T[];
  page: number;       // 0-based
  size: number;
  totalItems: number;
  totalPages: number;
}
```

- **Money formatting:** Parse `"12500.00"` with a decimal/string helper (never `Number` arithmetic for totals submitted back to API); display as `12 500,00 Kz` (`pt-AO`).
- **Date formatting:** Format ISO-8601 UTC timestamps in `Africa/Luanda` (`dd/MM/yyyy HH:mm`); convert local `datetime-local` inputs back to UTC `.toISOString()` before sending.
- **Optimistic locking:** Preserve `version` from `GET` responses and send it on `PATCH`/`PUT`. On `409 CONCURRENT_MODIFICATION`, show a non-destructive reload prompt (`"Este registo foi alterado por outro utilizador. Recarregar?"`).

---

## 2. Verified Backend Contracts & TypeScript Types

### 2.1 Store Full Edit & IBAN

- **Get detail:** `GET /api/v1/admin/merchants/{id}`
- **Edit store (partial update):** `PATCH /api/v1/admin/merchants/{id}`

```ts
export interface AdminMerchantDetailResponse {
  id: string;
  storeName: string;
  slug: string | null;
  personType: 'INDIVIDUAL' | 'COMPANY';
  nif: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  description: string | null;
  phoneNumber: string | null;
  whatsappNumber: string | null;
  email: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  rejectionReason: string | null;
  approvalNote: string | null;
  isAcceptingOrders: boolean;
  commissionRate: number; // e.g. 0.1000 (0..0.5000)
  averageRating: number;
  reviewCount: number;
  followerCount: number;
  submittedAt: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  ownerFirstName: string | null;
  ownerLastName: string | null;
  ownerPhoneNumber: string | null;
  ownerEmail: string | null;
  pickupAddress: PickupAddressDto | null;
  openingHours: OpeningHourDto[];
  // New fields:
  iban: string | null;
  ibanHolderName: string | null;
  bankName: string | null;
}

export interface AdminUpdateMerchantRequest {
  version?: number;
  storeName?: string;
  slug?: string;             // lowercase letters, numbers, hyphens: ^[a-z0-9]+(?:-[a-z0-9]+)*$
  personType?: 'INDIVIDUAL' | 'COMPANY';
  nif?: string;
  logoUrl?: string;
  coverUrl?: string;
  description?: string;
  phoneNumber?: string;
  whatsappNumber?: string;
  email?: string;
  isAcceptingOrders?: boolean;
  commissionRate?: string | number; // 0.0000 .. 0.5000 (max 4 decimals)
  approvalNote?: string;
  rejectionReason?: string;
  iban?: string;             // Angolan IBAN: AO06 + 21 digits (spaces stripped & uppercased server-side)
  ibanHolderName?: string;   // max 150
  bankName?: string;         // max 100
  ownerFirstName?: string;
  ownerLastName?: string;
  ownerPhoneNumber?: string;
  ownerEmail?: string;
  pickupAddress?: PickupAddressRequest;
  openingHours?: OpeningHourItemRequest[];
}
```

### 2.2 Store Payout Status Lifecycle & IBAN View

- **Settlements summary & ledger:** `GET /api/v1/admin/settlements?merchantId=&status=&from=&to=&page=&size=`
  - `status` filter on ledger entries now supports `'PENDING' | 'IN_PAYOUT' | 'PAID_OUT'`.
  - `merchants[]` (`MerchantSettlementTotalsDto`) includes `iban`, `ibanHolderName`, `bankName`, `pending`, `pendingCount`, `inPayout`, `paidOut`.
- **List payouts:** `GET /api/v1/admin/settlements/payouts?merchantId=&status=&from=&to=&page=&size=`
- **Get payout detail:** `GET /api/v1/admin/settlements/payouts/{id}`
- **Create payout:** `POST /api/v1/admin/settlements/payouts`
  - If `initialStatus` is `'PENDING'` (recommended default in Admin Web), `reference` and `paidAt` are optional and selected ledger entries move to `IN_PAYOUT`.
  - If `initialStatus` is `'COMPLETED'`, `reference` and `paidAt` are required and entries move directly to `PAID_OUT`.
- **Update payout status:** `PATCH /api/v1/admin/settlements/payouts/{id}/status`

```ts
export type PayoutStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
export type LedgerEntryStatus = 'PENDING' | 'IN_PAYOUT' | 'PAID_OUT';

export interface MerchantSettlementTotalsDto {
  merchantProfileId: string;
  storeName: string;
  iban: string | null;
  ibanHolderName: string | null;
  bankName: string | null;
  pending: string;
  pendingCount: number;
  inPayout: string;
  paidOut: string;
}

export interface CreatePayoutRequest {
  merchantProfileId: string;
  ledgerEntryIds: string[];  // 1..500 unique UUIDs
  reference?: string;        // max 100 (required only if initialStatus === 'COMPLETED')
  paidAt?: string;           // ISO-8601 <= now (required only if initialStatus === 'COMPLETED')
  initialStatus?: 'PENDING' | 'COMPLETED';
  notes?: string;            // max 500
  proofUrl?: string;         // max 500
}

export interface AdminPayoutSummaryDto {
  id: string;
  merchantProfileId: string;
  storeName: string;
  iban: string | null;
  ibanHolderName: string | null;
  bankName: string | null;
  amount: string;
  status: PayoutStatus;
  reference: string | null;
  transferReference: string | null;
  paidAt: string | null;
  createdById: string;
  processedById: string | null;
  processedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface PayoutDto {
  id: string;
  merchantProfileId: string;
  storeName: string;
  amount: string;
  status: PayoutStatus;
  reference: string | null;
  transferReference: string | null;
  ibanSnapshot: string | null;
  ibanHolderNameSnapshot: string | null;
  bankNameSnapshot: string | null;
  currentIban: string | null;
  currentIbanHolderName: string | null;
  currentBankName: string | null;
  proofUrl: string | null;
  failureReason: string | null;
  notes: string | null;
  paidAt: string | null;
  createdById: string;
  processedById: string | null;
  processedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  ledgerEntryIds: string[];
}

export interface UpdatePayoutStatusRequest {
  status: 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  transferReference?: string; // required when status === 'COMPLETED' (if payout has no reference yet)
  paidAt?: string;            // ISO-8601 <= now; defaults to now() on server if omitted for COMPLETED
  proofUrl?: string;
  failureReason?: string;     // required when status === 'FAILED'
  notes?: string;
  version?: number;
}
```

**Allowed State Transitions:**
- `PENDING` → `PROCESSING` | `COMPLETED` | `CANCELLED` (`CANCELLED` releases `IN_PAYOUT` entries back to `PENDING`)
- `PROCESSING` → `COMPLETED` | `FAILED` | `CANCELLED` (`FAILED` / `CANCELLED` release `IN_PAYOUT` entries back to `PENDING`)
- `COMPLETED`, `FAILED`, `CANCELLED` → terminal (disable transition actions in UI)

---

### 2.3 Courier Full Edit & Password Reset

- **Get detail:** `GET /api/v1/admin/couriers/{id}`
- **Edit courier:** `PATCH /api/v1/admin/couriers/{id}`
- **Reset password:** `POST /api/v1/admin/couriers/{id}/password`

```ts
export interface AdminCourierDetailResponse {
  id: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  email: string | null;
  whatsappNumber: string | null;
  imageUrl: string | null;
  isActive: boolean;
  vehicleType: 'BICYCLE' | 'MOTORCYCLE' | 'CAR' | 'VAN';
  vehiclePlate: string | null;
  status: 'ACTIVE' | 'SUSPENDED';
  availability: 'ON_DUTY' | 'OFF_DUTY';
  mustChangePassword: boolean;
  lastLatitude: number | null;
  lastLongitude: number | null;
  lastLocationAt: string | null;
  activeDeliveryCount: number;
  maxActiveDeliveries: number;
  deliveredToday: number;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface AdminUpdateCourierRequest {
  version?: number;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  email?: string;
  whatsappNumber?: string;
  imageUrl?: string;
  vehicleType?: 'BICYCLE' | 'MOTORCYCLE' | 'CAR' | 'VAN';
  vehiclePlate?: string;
  availability?: 'ON_DUTY' | 'OFF_DUTY'; // OFF_DUTY rejected (409) if activeDeliveryCount > 0; ON_DUTY rejected if SUSPENDED
}

export interface AdminChangeCourierPasswordRequest {
  newPassword?: string;           // 8..72 chars (letter + digit). Omit to auto-generate 12-char temp password
  requirePasswordChange?: boolean; // defaults to true
}

export interface AdminChangeCourierPasswordResponse {
  courierId: string;
  temporaryPassword: string | null; // populated when auto-generated; show once in a copyable modal
  mustChangePassword: boolean;
}
```

---

### 2.4 Rich User Directory & Detail

- **List/search users:** `GET /api/v1/admin/users?role=&isActive=&q=&createdFrom=&createdTo=&page=0&size=20` (`size` max `50`)
- **Rich user detail:** `GET /api/v1/admin/users/{id}`
- **User orders drill-down:** `GET /api/v1/admin/users/{id}/orders?page=0&size=20`
- **User reviews drill-down:** `GET /api/v1/admin/users/{id}/reviews?page=0&size=20`
- **Activate / deactivate user:** `PATCH /api/v1/admin/users/{id}/status` (`{ "isActive": boolean }`)

```ts
export interface AdminUserSummaryResponse {
  id: string;
  firstName: string | null;
  lastName: string | null;
  phoneNumber: string;
  email: string | null;
  roles: string[];
  isActive: boolean;
  emailVerified: boolean;
  phoneVerified: boolean;
  lastLogin: string | null;
  createdAt: string;
}

export interface AdminUserDetailResponse {
  id: string;
  phoneNumber: string;
  email: string | null;
  roles: string[];
  isActive: boolean;
  emailVerified: boolean;
  phoneVerified: boolean;
  mustChangePassword: boolean;
  lastLogin: string | null;
  createdAt: string;
  updatedAt: string;
  firstName: string | null;
  lastName: string | null;
  whatsappNumber: string | null;
  imageUrl: string | null;
  addresses: Array<{
    userAddressId: string;
    addressId: string;
    label: string | null;
    recipientName: string;
    recipientPhone: string;
    isDefault: boolean;
    provinceId: string;
    province: string;
    municipalityId: string;
    municipality: string;
    neighborhood: string;
    street: string | null;
    building: string | null;
    reference: string;
    resumeLocation: string | null;
    latitude: number;
    longitude: number;
    createdAt: string;
  }>;
  devices: Array<{
    id: string;
    app: 'STORE_APP' | 'DELIVERY_APP' | 'STORE_ADMIN_WEB' | 'ADMIN_WEB';
    platform: string;
    appVersion: number | null;
    timezone: string;
    lastSeenAt: string;
    createdAt: string;
  }>;
  interests: Array<{ categoryId: string; categoryName: string; categorySlug: string }>;
  notificationPreferences: {
    marketingPush: boolean;
    priceDropPush: boolean;
    cartReminderPush: boolean;
    reviewPromptPush: boolean;
    quietHoursStart: string;
    quietHoursEnd: string;
    updatedAt: string;
  } | null;
  activity: {
    totalOrders: number;
    paidOrders: number;
    completedOrders: number;
    cancelledOrders: number;
    totalSpent: string; // "0.00" AOA
    lastOrderAt: string | null;
    reviewCount: number;
    wishlistCount: number;
    followedStoresCount: number;
    activeCartItemCount: number;
  };
  merchantProfile: {
    merchantProfileId: string;
    storeName: string;
    slug: string | null;
    status: string;
    commissionRate: number;
    iban: string | null;
  } | null;
  courierProfile: {
    courierProfileId: string;
    vehicleType: string;
    vehiclePlate: string | null;
    status: string;
    availability: string;
  } | null;
}
```

---

### 2.5 Engagement Notifications (FCM Push & In-App Messages + FIAM)

#### A. FCM Push Campaigns (`/api/v1/admin/notifications/campaigns`)
- `POST /api/v1/admin/notifications/campaigns` — create draft, scheduled, or `sendImmediately: true`
- `POST /api/v1/admin/notifications/campaigns/estimate-audience` — dry-run recipient count
- `GET /api/v1/admin/notifications/campaigns?status=&page=0&size=20`
- `GET /api/v1/admin/notifications/campaigns/{id}`
- `POST /api/v1/admin/notifications/campaigns/{id}/send`
- `POST /api/v1/admin/notifications/campaigns/{id}/cancel` (for `DRAFT` / `SCHEDULED`)

```ts
export type AdminNotificationAudience =
  | 'ALL_BUYERS'
  | 'ALL_MERCHANTS'
  | 'ALL_COURIERS'
  | 'SPECIFIC_USERS'
  | 'SEGMENT';

export type AdminNotificationCampaignStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'SENDING'
  | 'SENT'
  | 'PARTIALLY_FAILED'
  | 'CANCELLED';

export interface NotificationTargetFilter {
  userIds?: string[];
  provinceIds?: string[];
  interestCategoryIds?: string[];
  inactiveDaysMin?: number;
  app?: 'STORE_APP' | 'DELIVERY_APP' | 'STORE_ADMIN_WEB';
  role?: 'CLIENT' | 'MERCHANT' | 'COURIER';
}

export interface CreateAdminNotificationCampaignRequest {
  title: string;                 // max 150
  body: string;                  // max 500
  imageUrl?: string;
  deepLink?: string;             // e.g. ldc://product/... or ldc://campaign/...
  dataPayload?: Record<string, string>;
  fiamTriggerEvent?: string;     // optional Firebase In-App Messaging trigger event name
  category?: 'MARKETING' | 'TRANSACTIONAL';
  targetAudience: AdminNotificationAudience;
  targetFilter?: NotificationTargetFilter;
  respectQuietHours?: boolean;   // default true
  respectMarketingCap?: boolean; // default true
  saveToInbox?: boolean;         // default true
  sendImmediately?: boolean;     // mutually exclusive with scheduledAt
  scheduledAt?: string;          // ISO-8601 UTC
}
```

#### B. In-App Messages (`/api/v1/admin/in-app-messages`)
- `GET /api/v1/admin/in-app-messages?status=&targetApp=&page=0&size=20`
- `GET /api/v1/admin/in-app-messages/{id}`
- `POST /api/v1/admin/in-app-messages` (creates as `DRAFT`)
- `PUT /api/v1/admin/in-app-messages/{id}` (requires `version`, editable when not `ARCHIVED`)
- `POST /api/v1/admin/in-app-messages/{id}/activate` (`DRAFT | PAUSED → ACTIVE`)
- `POST /api/v1/admin/in-app-messages/{id}/pause` (`ACTIVE → PAUSED`)
- `POST /api/v1/admin/in-app-messages/{id}/archive`
- `GET /api/v1/admin/in-app-messages/{id}/metrics` → `{ messageId, uniqueUsersReached, totalImpressions, totalClicks, totalDismissals }`

```ts
export type InAppMessageLayoutType = 'MODAL' | 'BANNER' | 'CARD' | 'FULL_SCREEN';
export type InAppMessageStatus = 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'ARCHIVED';
export type InAppMessageAudience = 'ALL_USERS' | AdminNotificationAudience;

export interface CreateInAppMessageRequest {
  title: string;                 // max 150
  body: string;                  // max 1000
  imageUrl?: string;
  layoutType: InAppMessageLayoutType;
  primaryActionLabel?: string;
  primaryDeepLink?: string;
  secondaryActionLabel?: string;
  fiamTriggerEvent?: string;     // optional FIAM trigger bridge
  targetApp: 'STORE_APP' | 'DELIVERY_APP';
  targetAudience?: InAppMessageAudience;
  targetFilter?: NotificationTargetFilter;
  triggerEvent?: string;         // default 'APP_OPEN' (e.g. APP_OPEN, HOME_VIEW, CHECKOUT_START)
  priority?: number;
  maxImpressionsPerUser?: number; // >= 1, default 1
  startsAt?: string;
  endsAt?: string;
}
```

---

### 2.6 Active Home Layout Editing

Existing campaign endpoints in `AdminCampaignController` (`/api/v1/admin/campaigns`) now support editing `DRAFT`, `SCHEDULED`, and `PUBLISHED` campaigns (only `ARCHIVED` is immutable):

- `PUT /api/v1/admin/campaigns/{id}` (requires `version` in body)
- `PUT /api/v1/admin/campaigns/{id}/sections?version={version}` (body: `CampaignSectionRequest[]`)
- `PUT /api/v1/admin/campaigns/{id}/banners?version={version}` (body: `CampaignBannerRequest[]`)

**Live Edit Behavior:**
- Editing a `PUBLISHED` or `SCHEDULED` layout runs full validation before saving. Invalid edits (e.g., 0 sections, `CAMPAIGN_BANNER` without banners, invalid banner `deepLink`, overlapping priority dates, `endsAt` in the past) return `409 CAMPAIGN_INVALID` with `error.details.errors[]` and **do not modify the live layout**.
- Valid live edits increment `layoutVersion`, record `updatedById` (present on `CampaignDto`), and immediately evict the server's `active-layout` cache.

---

### 2.7 Remote Platform Settings (`ldc.*`)

- `GET /api/v1/admin/settings?category=` (`category` optional `SettingCategory`)
- `GET /api/v1/admin/settings/{key}` (returns `{ setting, recentAudit[] }`)
- `PUT /api/v1/admin/settings/{key}` (`{ value, reason?, version? }`)
- `PATCH /api/v1/admin/settings` (`{ items: [{ key, value, version? }], reason? }`)
- `DELETE /api/v1/admin/settings/{key}?reason=` (resets override back to `application.yml` default)

```ts
export type SettingCategory =
  | 'DELIVERY'
  | 'CHECKOUT'
  | 'MERCHANT_ORDER'
  | 'HOME'
  | 'SEARCH'
  | 'NOTIFICATIONS'
  | 'CART_REMINDER'
  | 'WISHLIST'
  | 'REVIEWS'
  | 'ANALYTICS'
  | 'GEO';

export type SettingValueType = 'INTEGER' | 'DECIMAL' | 'BOOLEAN' | 'STRING' | 'DURATION' | 'STRING_LIST';

export interface PlatformSettingDto {
  key: string;                 // e.g. "ldc.delivery.pool-radius-km"
  category: SettingCategory;
  valueType: SettingValueType;
  currentValue: string;
  defaultValue: string;
  isOverridden: boolean;
  description: string;
  constraints: string;         // e.g. "1..100", "1m..24h", "Formato HH:mm-HH:mm"
  version: number;
  updatedById: string | null;
  updatedAt: string | null;
}

export interface PlatformSettingDetailDto {
  setting: PlatformSettingDto;
  recentAudit: Array<{
    id: string;
    key: string;
    oldValue: string | null;
    newValue: string;
    changedById: string;
    reason: string | null;
    changedAt: string;
  }>;
}
```

---

## 3. Phased Admin Web Implementation Plan

### Phase 1 — Store Full Edit & Bank/IBAN Details
**Target:** Merchants detail & edit page (`/merchants/:id`)
1. Add `Dados Bancários (IBAN)` card/section to the Merchant detail & edit form:
   - `iban` (uppercase input with live helper formatting `AO06 XXXX XXXX XXXX XXXX XXXX X`, client check `^AO06\d{21}$`)
   - `ibanHolderName` (Titular da conta)
   - `bankName` (Nome do banco, e.g. BAI, BFA, BIC, Sol, Atlântico)
2. Add missing editable fields to the Admin Merchant Edit form:
   - `slug` (URL-safe slug input with warning about public storefront URL changes)
   - `rejectionReason` (editable moderation note)
   - `commissionRate` (displayed as `%` in UI, e.g. `10.00%` ↔ `0.1000` sent to API; clamped `0%`–`50%`)
3. Send `version` from loaded `AdminMerchantDetailResponse` in `PATCH /api/v1/admin/merchants/{id}` and handle `409 CONCURRENT_MODIFICATION` and field-level `400 VALIDATION_ERROR` (`details.fields`).

### Phase 2 — Store Payout Status Management & IBAN View
**Target:** Settlements page (`/settlements`)
1. **Merchant Settlement Totals table:**
   - Display `iban`, `ibanHolderName`, and `bankName` columns (with one-click "Copiar IBAN" button and `"IBAN não configurado"` badge when null).
   - Display `inPayout` alongside `pending` and `paidOut`.
2. **Create Payout drawer/modal:**
   - Show the selected store's IBAN, holder name, and bank prominently at the top of the modal before confirming.
   - Allow creating as **`PENDING`** ("Criar pagamento pendente" — no transfer reference needed yet) or **`COMPLETED`** ("Registar pagamento já efectuado" — requires `reference` and `paidAt`).
3. **New "Pagamentos (Payouts)" tab:**
   - Table backed by `GET /api/v1/admin/settlements/payouts` with filters for `merchantId`, `status`, and date range.
   - Columns: Store, IBAN (snapshot), Amount (`AOA`), Status badge (`PENDING`, `PROCESSING`, `COMPLETED`, `FAILED`, `CANCELLED`), Transfer Ref, Paid At, Actions.
4. **Payout Detail & Status Transition Modal:**
   - Fetches `GET /api/v1/admin/settlements/payouts/{id}` showing `ibanSnapshot` vs `currentIban` (highlight if the store changed its IBAN after batch creation), linked `ledgerEntryIds`, `proofUrl`, `notes`, `failureReason`.
   - Action buttons gated by current status:
     - `PENDING` → `Iniciar transferência (PROCESSING)`, `Concluir (COMPLETED)`, `Cancelar (CANCELLED)`
     - `PROCESSING` → `Concluir (COMPLETED)`, `Marcar como falhado (FAILED)`, `Cancelar (CANCELLED)`
   - Require `transferReference` when transitioning to `COMPLETED`, and `failureReason` when transitioning to `FAILED`. Refresh both Payouts and Ledger Entries tabs on success (since `FAILED`/`CANCELLED` release `IN_PAYOUT` entries back to `PENDING`).

### Phase 3 — Courier Full Edit & Password Reset
**Target:** Couriers detail & edit view (`/couriers/:id`)
1. Enrich Courier detail view with `email`, `whatsappNumber`, `imageUrl`, `isActive`, and `version`.
2. Add **"Editar Estafeta"** form/drawer wired to `PATCH /api/v1/admin/couriers/{id}`:
   - Personal & contact: `firstName`, `lastName`, `phoneNumber`, `email`, `whatsappNumber`, `imageUrl`
   - Vehicle: `vehicleType`, `vehiclePlate` (auto-uppercased)
   - Operational availability override: `ON_DUTY` / `OFF_DUTY` (show inline conflict toast if backend returns `409 INVALID_STATUS_TRANSITION` due to active deliveries or suspended status).
3. Add **"Redefinir Senha"** button wired to `POST /api/v1/admin/couriers/{id}/password`:
   - Option to auto-generate temporary password or enter a custom one (8+ chars, letter + digit).
   - Display generated `temporaryPassword` in a one-time copyable dialog (never persist in client storage).

### Phase 4 — Rich User Directory & Detail Page
**Target:** New `/users` and `/users/:id` pages
1. **Users List (`/users`):**
   - Search bar (`q` for name, phone, email, UUID), filters for `role` (`CLIENT`, `MERCHANT`, `COURIER`, `ADMIN`, `SUPER_USER`), `isActive`, and registration date range (`createdFrom` / `createdTo`).
   - Table showing Name, Phone, Email, Role badges, Verification icons (`emailVerified`, `phoneVerified`), Active status, Last Login, Created At.
2. **Rich User Detail (`/users/:id`):**
   - **Header & Account Card:** Status badge, Activate/Deactivate button (`PATCH /api/v1/admin/users/{id}/status` with confirmation dialog; disabled for current logged-in admin), verification flags, `mustChangePassword`, `lastLogin`.
   - **KPI Strip (Buyers):** `totalOrders`, `completedOrders`, `cancelledOrders`, `totalSpent` (`AOA`), `reviewCount`, `wishlistCount`, `followedStoresCount`, `activeCartItemCount`.
   - **Role Link Cards:** If `merchantProfile != null`, show Store card linking to `/merchants/:id` (with `storeName`, `status`, `commissionRate`, `iban`). If `courierProfile != null`, show Courier card linking to `/couriers/:id`.
   - **Tabs:**
     - *Resumo / Moradas & Dispositivos:* Saved addresses (with map coordinates/default badge), registered devices (`app`, `platform`, `appVersion`, `lastSeenAt` — note backend omits `fcmToken`), category interests chips, notification preferences (`marketingPush`, `quietHoursStart`–`quietHoursEnd`).
     - *Encomendas:* Paginated table from `GET /api/v1/admin/users/{id}/orders`.
     - *Avaliações:* Paginated table from `GET /api/v1/admin/users/{id}/reviews`.

### Phase 5 — Engagement Notifications (FCM Push & In-App Messages)
**Target:** New `/engagement/push` and `/engagement/in-app` pages
1. **FCM Push Campaigns (`/engagement/push`):**
   - **Campaign Composer:**
     - Payload: `title`, `body` (live mobile notification preview), `imageUrl`, `deepLink` helper selector (`ldc://product/...`, `ldc://category/...`, `ldc://campaign/...`), optional `fiamTriggerEvent` (for triggering a Firebase In-App Messaging event on arrival), optional `dataPayload` key-value pairs.
     - Audience: `ALL_BUYERS`, `ALL_MERCHANTS`, `ALL_COURIERS`, `SPECIFIC_USERS` (multi-user search picker via `/api/v1/admin/users`), or `SEGMENT` (`role`, `provinceIds`, `interestCategoryIds`, `inactiveDaysMin`, `app`).
     - **Live Estimate Widget:** Button / debounced call to `POST /api/v1/admin/notifications/campaigns/estimate-audience` showing `"X utilizadores elegíveis (Y com dispositivos activos)"`.
     - Delivery options: `category` (`MARKETING` / `TRANSACTIONAL`), `respectQuietHours`, `respectMarketingCap`, `saveToInbox`, and mode (`Rascunho`, `Enviar agora`, or `Agendar` with `scheduledAt`).
   - **Campaign History Table:** Status badges (`DRAFT`, `SCHEDULED`, `SENDING`, `SENT`, `PARTIALLY_FAILED`, `CANCELLED`), targeted/sent/deferred/failed counts, and actions (`Enviar`, `Cancelar`).
2. **In-App Messages (`/engagement/in-app`):**
   - **Message Builder:** `title`, `body`, `imageUrl`, `layoutType` (`MODAL`, `BANNER`, `CARD`, `FULL_SCREEN`) with live phone frame preview, `primaryActionLabel` + `primaryDeepLink`, `secondaryActionLabel`, `targetApp` (`STORE_APP` / `DELIVERY_APP`), `targetAudience` + filters, `triggerEvent` (`APP_OPEN`, `HOME_VIEW`, `CHECKOUT_START`, custom), optional `fiamTriggerEvent`, `priority`, `maxImpressionsPerUser`, `startsAt` / `endsAt`.
   - **Lifecycle Controls & Metrics:** `Activar`, `Pausar`, `Arquivar` buttons + Metrics drawer (`uniqueUsersReached`, `totalImpressions`, `totalClicks`, `totalDismissals`, CTR `%`).

### Phase 6 — Live Home Layout Editing (Published & Scheduled)
**Target:** Campaigns editor (`/campaigns/:id`)
1. Remove UI read-only locks when `campaign.status` is `PUBLISHED` or `SCHEDULED` (only lock editing when `status === 'ARCHIVED'`).
2. Display a prominent amber banner when `status === 'PUBLISHED'`: *"A editar o layout activo em produção. As alterações serão publicadas imediatamente após validação."*
3. Pass `version` on `PUT /api/v1/admin/campaigns/{id}`, `PUT /api/v1/admin/campaigns/{id}/sections?version=...`, and `PUT /api/v1/admin/campaigns/{id}/banners?version=...` (reloading `version` from the returned `CampaignDto` after each save).
4. Surface `409 CAMPAIGN_INVALID` (`error.details.errors[]`) inline above the sections/banners tabs so the admin sees exactly why a live edit was rejected.
5. Display `layoutVersion` and `updatedById` / `updatedAt` in the campaign header.

### Phase 7 — Remote Platform Settings (`ldc.*`)
**Target:** New `/settings` page
1. Fetch `GET /api/v1/admin/settings` and render tabs by `SettingCategory` (`DELIVERY` selected first so `ldc.delivery.pool-radius-km` is immediately accessible).
2. Render dynamic form controls per `SettingValueType`:
   - `INTEGER` / `DECIMAL`: numeric input with `constraints` hint (e.g. `1..100 km`)
   - `BOOLEAN`: switch
   - `DURATION`: duration input with helper examples (`10m`, `2h`, `PT15M`)
   - `STRING`: text input (e.g. `HH:mm-HH:mm` mask for quiet hours)
   - `STRING_LIST`: tag/chip list editor serialized as JSON array string (`ldc.home.search-placeholders`)
3. Show `"Personalizado"` badge when `isOverridden === true`, alongside the `defaultValue` from `application.yml` and a **"Repor padrão"** button (`DELETE /api/v1/admin/settings/{key}?reason=...`).
4. Support both per-row save (`PUT /api/v1/admin/settings/{key}`) and category-wide **"Guardar alterações"** (`PATCH /api/v1/admin/settings` with optional `reason` prompt) using each setting's `version`.
5. Add an **"Histórico"** drawer calling `GET /api/v1/admin/settings/{key}` to display `recentAudit` (`oldValue` → `newValue`, `changedById`, `reason`, `changedAt`).

---

## 4. Error Handling Matrix & QA Checklist

### 4.1 Key Error Codes to Handle Across New Screens

| HTTP | `error.code` | Where It Occurs | Admin Web UX |
| :- | :--- | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Invalid IBAN, slug, commission, payout completion without ref, out-of-range setting | Map `details.fields` to form field errors |
| `403` | `FORBIDDEN` | Insufficient role | Redirect / show `"Sem permissão"` banner |
| `404` | `NOT_FOUND` | Unknown merchant/payout/courier/user/setting key | Show empty state & back button |
| `409` | `CONCURRENT_MODIFICATION` | Stale `version` on merchant, payout, courier, campaign, or setting | Prompt to reload latest server version |
| `409` | `INVALID_STATUS_TRANSITION` | Invalid payout transition, courier `OFF_DUTY` with active deliveries, archived campaign/in-app edit | Display `details.currentStatus` / `details.activeDeliveryCount` message |
| `409` | `CAMPAIGN_INVALID` | Invalid edit on `PUBLISHED`/`SCHEDULED` home layout | Render `details.errors[]` checklist |

### 4.2 Acceptance Checklist (Admin Web)

- [ ] **Merchants:** Admin edits store `slug`, `commissionRate`, `rejectionReason`, `iban`, `ibanHolderName`, `bankName`; invalid IBAN shows inline field error; stale `version` prompts reload.
- [ ] **Payouts:** Admin views store IBAN on Settlements & Payouts; creates `PENDING` payout; transitions `PENDING → PROCESSING → COMPLETED` with transfer ref; tests `FAILED`/`CANCELLED` returning entries to `PENDING`.
- [ ] **Couriers:** Admin edits courier name, phone, email, vehicle type/plate, and availability; generates and copies one-time temporary password.
- [ ] **Users:** Admin searches users by role/query, opens `/users/:id` to inspect addresses, devices, interests, preferences, order metrics, orders/reviews tabs, and toggles active status.
- [ ] **Engagement:** Admin estimates audience, sends immediate or scheduled FCM push (with optional `fiamTriggerEvent`), and creates/activates/pauses an In-App Message with metrics.
- [ ] **Home Layouts:** Admin edits a `PUBLISHED` campaign's metadata, sections, and banners directly; invalid live edits are blocked with validation errors while valid edits bump `layoutVersion`.
- [ ] **Platform Settings:** Admin updates `ldc.delivery.pool-radius-km` under Delivery settings, views audit history, bulk-saves changes, and resets an overridden key back to default.
