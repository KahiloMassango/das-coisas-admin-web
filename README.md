# Loja das Coisas — Admin Web

Platform backoffice (spec §18.2) for the `das-coisas-backend` API. React 19 + TypeScript + Vite, React Router,
TanStack Query, styled with the Larkon theme CSS. The UI text is in pt-AO.

See [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) for the architecture, page/endpoint map and backend gaps.

## Run

```bash
npm install
npm run dev        # http://localhost:5173 — proxies /api and /clients to http://localhost:8080 
```

Sign in with an `ADMIN` or `SUPER_USER` account  (phone number + password; the app logs in as `ADMIN_WEB`).
Accounts with a temporary password are sent to the change-password screen first.

Point the proxy at another backend with `VITE_API_PROXY_TARGET=http://host:8080 npm run dev`.

## Scripts

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Dev server with API proxy |
| `npm run typecheck` | Strict TypeScript check |
| `npm run lint` | oxlint |
| `npm test` | Vitest unit tests |
| `npm run build` | Typecheck + production build into `dist/` |

## Deploying

The backend has no CORS configuration, so serve `dist/` from the same origin as the API (for example behind
the same reverse proxy, with `/api` and `/clients` routed to Spring Boot and every other path falling back to
`index.html`). If the API lives elsewhere, set `VITE_API_BASE_URL` at build time and enable CORS in the backend.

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
