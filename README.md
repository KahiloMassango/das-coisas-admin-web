# Loja das Coisas — Admin Web

Platform backoffice (spec §18.2) for the `das-coisas-backend` API. Vue 3 + Vanilla JavaScript + Vite, Vue Router,
TanStack Vue Query, styled with the Larkon theme CSS. The UI text is in pt-AO.

See [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) for the architecture, page/endpoint map and backend gaps.

## Run

```bash
npm install
npm run dev        # http://localhost:5173 — proxies /api and /clients to http://localhost:8080
```

Sign in with an `ADMIN` or `SUPER_USER` account (phone number + password; the app logs in as `ADMIN_WEB`).
Accounts with a temporary password are sent to the change-password screen first.

Point the proxy at another backend with `VITE_API_PROXY_TARGET=http://host:8080 npm run dev`.

## Scripts

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Dev server with API proxy |
| `npm run lint` | oxlint (Vue plugin) |
| `npm test` | Vitest unit tests |
| `npm run build` | Production build into `dist/` |

## Deploying

The backend has no CORS configuration, so serve `dist/` from the same origin as the API (for example behind
the same reverse proxy, with `/api` and `/clients` routed to Spring Boot and every other path falling back to
`index.html`). If the API lives elsewhere, set `VITE_API_BASE_URL` at build time and enable CORS in the backend.

### Dokploy

Use **Build Type: `Dockerfile`** (default path `Dockerfile`, container port `80`).

- **Runtime environment variable**: `API_PROXY_TARGET` (default: `https://dascoisas.turango.app`, without a trailing slash) — Nginx proxies `/api` and `/clients` to this upstream so requests stay same-origin without CORS.
- **Health check path**: `/healthz`
- **Optional build argument**: `VITE_API_BASE_URL` — only needed if calling a CORS-enabled backend directly instead of using the built-in Nginx proxy.

## Firebase Push Notifications

The backoffice supports receiving real-time `ADMIN_ALERT` push notifications via Firebase Cloud Messaging (Web Push).
Configure the following build-time environment variables (see `.env.example`):

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_VAPID_KEY`

When configured and notification permission is granted in the Alerts dropdown, the app obtains an FCM web token using `/firebase-messaging-sw.js` and registers it with the backend via `POST /api/v1/me/devices` (`app: 'ADMIN_WEB'`, `platform: 'WEB'`), unregistering it on logout via `DELETE /api/v1/me/devices/{fcmToken}`.

## Layout

```
src/
  api/          fetch client (envelope, errors, token refresh), DTO types, one function per endpoint
  auth/         session context, route guard
  components/   layout (sidebar, topbar, alerts), UI kit, charts
  features/     one folder per backoffice module
  lib/          formatting (Kz, Africa/Luanda time), pt-AO labels, hooks
  theme/        Larkon CSS + fonts, app.css additions
```
