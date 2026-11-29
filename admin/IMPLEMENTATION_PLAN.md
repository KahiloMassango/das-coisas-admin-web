# Admin Web — Implementation Plan

Refactor of `admin/` (static Larkon HTML template) into a single-page application that implements the
platform backoffice described in `das-coisas-backend/docs/clients/admin-web.md` (spec §18.2) against the
endpoints that the backend actually exposes today (spec §16.11, verified against the controllers in
`das-coisas-backend/src/main/java/.../*/web/Admin*Controller.java`).

---

## 1. Goals

1. Replace 50+ static template pages with a typed, routed SPA that talks to `/api/v1/admin/**`.
2. Cover every Admin Web page in spec §18.2: dashboard, merchants, couriers, delivery operations, delivery
   settings, orders, payments & refunds, settlements, catalog (categories, attributes, category links),
   coupons, campaigns (editor, validation, QR preview, web schematic preview), reviews, analytics.
3. Keep the Larkon look (Bootstrap 5 theme, light/dark, collapsible sidebar) without its jQuery-era JS.
4. Respect the backend conventions: `ApiResponse<T>` envelope, `PagedResponse` / `CursorResponse`, stable
   `error.code` values (§15), money as strings, ISO-8601 UTC timestamps shown in `Africa/Luanda`,
   optimistic locking via `version`, pt-AO user-facing text.

## 2. Stack

| Concern | Choice | Why |
| :--- | :--- | :--- |
| Build / dev server | **Vite 8** | Fast, standard, dev proxy removes the need for CORS (backend has no CORS bean). |
| UI framework | **React 19 + TypeScript 7** | Most common SPA stack; strict typing of every backend DTO. |
| Routing | **React Router 8** (declarative mode) | Nested layout + protected routes; URLs match backend admin deep links (`/deliveries/{id}`, `/refunds/{id}`). |
| Server state | **TanStack Query 5** | Caching, polling (`refetchInterval` 15 s for delivery ops), invalidation after mutations. |
| Styling | **Larkon compiled CSS** (`app.min.css`, `icons.min.css`, Boxicons font) | Same visual identity as the template; no CSS rewrite. |
| Forms | Controlled components + server validation mapping | Backend Bean Validation is authoritative; `VALIDATION_ERROR.details.fields` is mapped onto inputs. Avoids a form library dependency. |
| Charts | Hand-written SVG | Only two small charts (DAU, funnel); no chart dependency. |
| Tests | **Vitest** | Unit tests for the API client (envelope, refresh, errors) and formatters. |
| Lint | **oxlint** | Vite template default. |

No Bootstrap JS: modals, dropdowns and the mobile sidebar are React state over the theme's CSS classes.

## 3. Architecture

```
admin/
├── index.html                 Vite entry (sets data-bs-theme / data-menu-* attributes)
├── vite.config.ts             /api → http://localhost:8080 proxy (VITE_API_PROXY_TARGET)
├── public/                    favicon, logos
└── src/
    ├── main.tsx / App.tsx     providers + route table
    ├── theme/                 Larkon CSS + fonts (copied from the template)
    ├── api/
    │   ├── client.ts          fetch wrapper: unwrap ApiResponse, ApiError(code, status, details),
    │   │                      Bearer token, single-flight refresh on 401, logout on refresh failure
    │   ├── types.ts           every DTO / enum used by the admin endpoints
    │   └── endpoints.ts       one typed function per endpoint, grouped by module
    ├── auth/                  AuthProvider (login app=ADMIN_WEB, roles, mustChangePassword), RequireAuth
    ├── components/
    │   ├── layout/            Sidebar, Topbar (theme toggle, alerts bell, user menu), AppLayout
    │   └── ui/                PageTitle, Card, StatusBadge, Modal, ConfirmModal, Pagination,
    │                          LoadMore, ErrorAlert, Empty, Spinner, Field, Toasts, KeyValue
    ├── lib/                   format (Kz, dates in Africa/Luanda, durations), labels (enum → pt-AO),
    │                          useDebounced, query keys
    └── features/              one folder per backoffice module (pages + feature components)
```

### API client rules
- Base URL `VITE_API_BASE_URL` (default `/api/v1`, proxied in dev).
- Response `{ success, data, error }` → returns `data` or throws `ApiError`.
- `401 UNAUTHENTICATED` → one shared `POST /auth/refresh` (rotation: store the new pair), replay once; if the
  refresh fails → clear session and redirect to `/login`.
- `403` with `mustChangePassword` (filter in backend) → redirect to `/change-password`.
- Tokens live in `localStorage` (access 15 min, refresh 30 days). Tokens are never logged.

### Error handling
- `VALIDATION_ERROR` → field messages under inputs + summary.
- `CONCURRENT_MODIFICATION` (`version` mismatch) → "Os dados foram alterados por outra pessoa" + refetch.
- `INVALID_STATUS_TRANSITION` → shows `details.currentStatus`, refetches the entity.
- Other codes → backend `message` (already pt-AO) in a toast/alert.

## 4. Pages, endpoints and actions

| Route | Page | Endpoints | Actions |
| :--- | :--- | :--- | :--- |
| `/login` | Login | `POST /auth/login` (`app: ADMIN_WEB`) | Login; rejects non-admin roles |
| `/change-password` | Change password | `POST /auth/change-password` | Forced when `mustChangePassword` |
| `/` | Dashboard | `GET /admin/analytics/overview`, `GET /admin/deliveries` (unclaimed / failed / code locked), `GET /admin/refunds?status=MANUAL_REQUIRED|FAILED`, `GET /admin/merchants?status=PENDING`, `GET /me/notifications` | KPIs (GMV, net revenue, orders, AOV, refunds), DAU chart, funnel, open alert counters linking to the filtered lists |
| `/merchants` | Merchants | `GET /admin/merchants?status&q&page` | Approval queue (status tabs), search |
| `/merchants/:id` | Merchant detail | `GET /admin/merchants/{id}`, `PATCH …/status`, `PATCH …/commission` | Approve / reject / suspend / reactivate (reason required for reject & suspend), commission 0–50 % (SUPER_USER only) |
| `/couriers` | Couriers | `GET /admin/couriers?status&availability&q`, `POST /admin/couriers` | Create (temporary password shown **once**, copy button) |
| `/couriers/:id` | Courier detail | `GET /admin/couriers/{id}`, `PATCH …/status`, `GET /admin/couriers/{id}/deliveries` | Suspend (force when active deliveries → back to pool) / reactivate, delivery history (cursor) |
| `/deliveries` | Delivery operations | `GET /admin/deliveries?status&unclaimedOnly&failedOnly&codeLocked&cursor` (refresh 15 s) | Tabs per situation, unclaimed minutes, quick actions |
| `/deliveries/:id` | Delivery detail | `GET /admin/deliveries/{id}`, `POST …/assign|unassign|resolve-failure|unlock-code` | Assign (courier picker, warning when over max), unassign, re-attempt / cancel (refund delivery fee, restock), unlock code; shows delivery code and status history |
| `/delivery-settings` | Delivery pricing | `GET/PUT /admin/delivery-settings`, `POST …/quote` | Edit parameters (`version`), quote simulator |
| `/orders` | Orders | `GET /admin/orders?q&paymentStatus&fulfillmentStatus&page` | Search by code / phone |
| `/orders/:id` | Order detail | `GET /admin/orders/{id}`, `POST /admin/merchant-orders/{id}/cancel` | Payments, refunds, sub-orders with items, delivery and history; cancel sub-order (note required, T16) |
| `/refunds`, `/refunds/:id` | Refunds | `GET /admin/refunds?status`, `POST …/manual-complete`, `POST …/retry` | Manual completion with reference, retry failed |
| `/settlements` | Settlements | `GET /admin/settlements?merchantId&status&from&to`, `POST /admin/settlements/payouts` | Totals per merchant, select pending entries of one merchant → payout |
| `/catalog/categories` | Categories | `GET/POST/PUT/DELETE /admin/categories`, `PUT /admin/categories/{id}/attributes` | Tree (root + sub), create / edit / delete (only without products), attribute links (required / order) |
| `/catalog/attributes` | Attributes | `GET/POST/PUT /admin/attributes`, `GET/POST/PUT /admin/attributes/{id}/values` | Code immutable after creation, visual flag, values with colour hex, deactivate values |
| `/coupons` | Coupons | `GET/POST/PUT /admin/coupons` | Platform coupons, percentage / fixed, window, limits, active (`version`) |
| `/campaigns` | Campaigns | `GET /admin/campaigns?status`, `POST`, `POST …/duplicate` | List, create, duplicate |
| `/campaigns/:id` | Campaign editor | `GET/PUT /admin/campaigns/{id}`, `PUT …/sections`, `PUT …/banners`, `POST …/validate|preview|publish|archive`, `GET …/resolve` | Details (DRAFT only), sections per variant with drag-and-drop, banners, validation errors/warnings, QR preview, 390×844 web schematic preview with simulation controls, publish, archive |
| `/reviews` | Reviews | `GET /admin/reviews?status&rating&page`, `PATCH …/status` | Hide (reason required) / republish |
| `/analytics` | Analytics | `GET /admin/analytics/overview|sections|searches` | Section performance per variant, funnel, delivery & merchant KPIs, payment expiry, top / zero-result searches |
| `/clients` | Buyers | `GET /clients?page&size`, `PATCH /clients/{id}/deactivate` | List and deactivate (soft) |
| `/settings` | Platform settings | `GET/PUT /admin/cart-settings` | Max items per cart (`version`) |
| topbar | Alerts | `GET /me/notifications`, `PATCH …/{id}/read`, `POST …/read-all` | `ADMIN_ALERT` inbox; deep links `/deliveries/{id}`, `/refunds/{id}` open in the app |

## 5. Template migration

Kept: `app.min.css`, `icons.min.css`, Boxicons/Tabler fonts, logos, favicon.
Removed: every `*.html` page, `assets/js` (jQuery/Bootstrap bundle, demo data), `assets/vendor`
(gmaps, jsvectormap), demo images. All of it remains available in git history (`aa8e209`).

## 6. Backend gaps (not implementable in the UI today)

| Gap | Spec | Effect in the UI | Proposal for the backend |
| :--- | :--- | :--- | :--- |
| `GET /admin/payments` not implemented | 16.11 | Payments are shown inside each order detail; no global payments list | Add the endpoint (`status`, `method`, `from`, `to`, paged) |
| `GET /admin/alerts` not implemented | 16.11 | Alerts come from `GET /me/notifications` (type `ADMIN_ALERT`, decision #88) + live counters | Add the endpoint or keep the inbox as the contract |
| Product moderation (deactivate) has no admin endpoint | 18.2 Catalog | Not shown | `GET /admin/products`, `PATCH /admin/products/{id}/status` |
| No admin `GET` for a category's attribute links (only `PUT /admin/categories/{id}/attributes`) | 16.11 | Editor reads the public `GET /categories/{id}/attributes` (effective = own ∪ parent) and derives own links by subtracting the parent's; inherited links are shown read-only | `GET /admin/categories/{id}/attributes` returning own links with `sortOrder` |
| Buyers live in the legacy users module at the server root (`/clients`, not `/api/v1`) | — | Client supports root paths; dev proxy forwards `/clients`; SPA page is `/buyers` to avoid the clash | Move to `/api/v1/admin/buyers` |
| No CORS configuration | — | Dev uses the Vite proxy; production must serve the SPA from the same origin or add a `CorsConfigurationSource` | Add `ldc.web.allowed-origins` |
| Admin creation of merchants, RBAC role editor, support chat, invoices, warehouses | BACKOFFICE_FEATURES.md | Out of MVP scope (spec §20 "Deferred"); not built | — |

## 7. Delivery phases

1. **Foundations** — Vite/React scaffold, theme, layout, API client + auth (login, refresh, change password), UI kit.
2. **Accounts** — merchants (approval, commission), couriers (create, suspend), buyers.
3. **Catalog & commerce** — categories + attribute links, attributes + values, coupons, delivery settings + quote, cart settings.
4. **Operations** — delivery operations (polling, assign/unassign/resolve/unlock), orders + sub-order cancel, refunds.
5. **Finance & trust** — settlements + payouts, review moderation.
6. **Growth** — campaigns editor, validation, QR + web preview, publish/archive; dashboard and analytics.

## 8. Verification

- `npm run typecheck` (strict), `npm run lint` (zero warnings), `npm test` (Vitest), `npm run build` must pass.
- Manual end-to-end against the backend (`./mvnw spring-boot:run -Dspring-boot.run.profiles=dev`, Docker
  for PostgreSQL) following demo script §19.3 steps 1, 4–7 from the admin side.

### Status (2026-11-29)

All phases 1–6 are implemented. Done so far:

- Typecheck, lint (`--deny-warnings`), 21 unit tests (API client envelope, error mapping, single-flight
  refresh and logout on a rejected refresh token; money, Africa/Luanda conversions, enum fallbacks) and the
  production build all pass.
- Browser smoke test (headless Chrome) of all 26 routes against a mock API with the backend's DTO
  shapes: login through the form, every page renders, no console or page errors, no horizontal overflow at
  390 px, and the dark theme, alerts menu, assign-courier modal and campaign validation all work.
- **Not yet done:** a run against the real backend (needs Docker for PostgreSQL). Do the §19.3 walk-through
  before the demo.

## 9. Running

```bash
cd admin
npm install
npm run dev            # http://localhost:5173, proxies /api → http://localhost:8080
VITE_API_PROXY_TARGET=http://other-host:8080 npm run dev
npm run build          # static files in admin/dist
```
