# SafeRoute Admin Dashboard

React + Vite web application for platform administration. Provides feedback management, a safety graph map view of Dublin street segments, and audit log browsing.

---

## Stack

| Technology | Version |
|---|---|
| React | ^19.2.0 |
| Vite | ^7.3.1 |
| TypeScript | ~5.9.3 |
| react-router-dom | ^7.13.0 |
| mapbox-gl | ^3.20.0 |
| date-fns | ^4.1.0 |
| react-datepicker | ^9.1.0 |

---

## Repository Structure

```
admin/admin/
├── src/
│   ├── pages/
│   │   ├── LoginPage.tsx         # Login form (mock auth)
│   │   ├── TicketsPage.tsx       # Feedback / ticket management
│   │   ├── RoutesPage.tsx        # Safety graph map view
│   │   └── AuditPage.tsx         # Audit log viewer
│   ├── components/
│   │   ├── DashboardLayout.tsx   # Main layout with sidebar
│   │   ├── Sidebar.tsx           # Navigation sidebar
│   │   └── ProtectedRoute.tsx    # Auth guard (redirects to /login)
│   ├── contexts/
│   │   ├── AuthContext.tsx       # Auth context provider
│   │   ├── authCore.ts           # Core login/logout logic
│   │   └── authUtils.ts          # Token helpers
│   ├── types/
│   │   ├── audit.ts              # Audit log types
│   │   └── index.ts              # Shared types
│   ├── styles/
│   ├── App.tsx                   # Router setup
│   ├── main.tsx
│   └── index.css
├── index.html
├── vite.config.ts                # Path alias: @ -> src
├── package.json
└── tsconfig.json
```

---

## Getting Started

```bash
cd admin/admin
npm install
npm run dev       # http://localhost:5173
```

```bash
npm run build     # output in dist/
npm run preview   # preview dist/ at http://localhost:4173
npm run lint      # ESLint
```

---

## Routing

```
/login                   -> LoginPage
/dashboard/tickets       -> TicketsPage    (protected)
/dashboard/routes        -> RoutesPage     (protected)
/dashboard/audit         -> AuditPage      (protected)
/                        -> redirects to /dashboard/tickets
```

All dashboard routes are wrapped in `<ProtectedRoute>`. Unauthenticated users are redirected to `/login`.

---

## Authentication

Authentication uses **mock credentials** stored in `sessionStorage` (cleared on browser close). Credentials are hardcoded in `authUtils.ts`:

```typescript
export const MOCK_CREDENTIALS = { username: 'admin', password: 'admin123' };
```

`authCore.ts` defines the `AuthContextType` interface and `useAuth()` hook. `AuthContext.tsx` is the provider that holds login state. `ProtectedRoute.tsx` checks the session and redirects to `/login` if no valid session exists. This is an MVP implementation — no real auth backend.

---

## Pages

### Tickets — `/dashboard/tickets`

Feedback management for user-submitted route and safety reports.

- **Filters:** status (`received` / `resolved` / `rejected`), type (`safety_issue` / `route_quality` / `others`), severity (`low` / `medium` / `high` / `critical`)
- **Pagination:** configurable page size
- **Actions:** update feedback status
- **API:** `fetchFeedbacks()`, `updateFeedbackStatus()` from feedback service

### Routes — `/dashboard/routes`

Mapbox GL map showing the SafeRoute safety graph for Dublin.

- **Map centre:** Dublin (`-6.25, 53.33`)
- **Bounding box:** `-6.45, 53.2, -6.05, 53.45`
- **Edge colours by `safety_factor`:**
  - Green: `safety_factor < 1.0` (safe)
  - Orange: `1.0 <= safety_factor < 1.5` (moderate)
  - Red: `safety_factor >= 1.5` (unsafe)
- **Route selection:** click start/end points on map
- **API:** calls `GET /v1/graph` on routing-service
- **API base URL:** `VITE_ROUTING_API_BASE_URL` env var (default: `http://127.0.0.1:20002`)

### Audit — `/dashboard/audit`

Browse the platform's audit trail.

- **Filters:** `user_id`, `event_type`, date range (via `react-datepicker`)
- **Pagination:** default page size 15
- **Date format:** ISO 8601

---

## Environment Variables

| Variable | Default | Used by |
|---|---|---|
| `VITE_ROUTING_API_BASE_URL` | `http://127.0.0.1:20002` | RoutesPage |

To point to the production API, set `VITE_ROUTING_API_BASE_URL=https://saferoutemap.duckdns.org` in a `.env.local` file.

---

## Mapbox Setup

The Routes page requires a Mapbox public token:

```typescript
// src/pages/RoutesPage.tsx
mapboxgl.accessToken = 'pk.eyJ1...your-token';
```

Get a token at [account.mapbox.com](https://account.mapbox.com).

---

## Production Deployment

The `dist/` output from `npm run build` is a static site and can be deployed to:
- Azure Static Web Apps
- Vercel / Netlify
- Any Nginx/Caddy static file server

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Blank map | Set a valid `mapboxgl.accessToken` in RoutesPage.tsx |
| Login fails | Credentials are hardcoded in `authUtils.ts` — username: `admin`, password: `admin123` |
| Routes page 404 on `/v1/graph` | Check `VITE_ROUTING_API_BASE_URL` points to a running routing-service |
| Vite port conflict | `npm run dev -- --port 5174` |
