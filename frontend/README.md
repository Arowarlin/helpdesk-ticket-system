# Frontend — Helpdesk Ticket System

React 19 + TypeScript single-page application for the Helpdesk Ticket System.
It consumes the Laravel API under `/api/v1` and provides the agent/requester
workspace and administrative screens.

Full installation steps are in the [root README](../README.md#installation).

## Quick start

```bash
cp .env.example .env
npm ci
npm run dev
```

Open `http://localhost:5173`. The backend must be running at the URL configured
in `VITE_API_URL` (default `http://localhost:8000/api/v1`).

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite with hot module replacement |
| `npm run build` | Type-check and build a production bundle into `dist/` |
| `npm run preview` | Serve the production build locally on port 4173 |
| `npm run typecheck` | TypeScript project build with no emit |
| `npm run lint` | ESLint with zero warnings allowed |
| `npm test` | Run Vitest unit tests |

## Configuration

| Variable | Description |
| --- | --- |
| `VITE_API_URL` | Versioned API base URL, e.g. `http://localhost:8000/api/v1` |

Vite exposes only variables prefixed with `VITE_`. Never place API secrets,
database credentials or private keys in this application; anything bundled here
is visible in the browser.

## Structure

```text
src/
├── api/
│   ├── client.ts        fetch wrapper, bearer token, typed API errors
│   ├── index.ts         endpoint functions
│   └── types.ts         shared API contracts
├── auth/
│   ├── AuthProvider.tsx session bootstrap, login/register/logout
│   ├── guards.tsx       RequireAuth and RequireAdmin route guards
│   ├── storage.ts       token/user persistence
│   └── useAuth.ts
├── components/
│   ├── layout/          app shell, sidebar, auth shell
│   ├── tickets/         SLA meter, activity timeline
│   └── ui/              buttons, fields, badges, cards, modal, pagination
├── lib/                 formatting, workflow helpers, tests, hooks
├── pages/               dashboard, tickets, detail, new ticket, admin pages
├── App.tsx              routing with lazy-loaded pages
└── main.tsx
```

## Authentication and authorization

- Tokens are obtained from `POST /api/v1/auth/login` and stored in
  `localStorage` under `helpdesk.token`. The user profile is cached separately.
- Every request adds `Authorization: Bearer <token>`. A `401` response clears the
  session and returns the user to the login screen.
- `RequireAuth` protects the workspace; `RequireAdmin` protects team, category
  and SLA settings. The API remains the source of truth for authorization, so
  hiding a control in the UI is never the only protection.
- Requesters can open and follow their own tickets, close or reopen resolved
  tickets, and cannot access internal notes.

## UI behaviour

- TanStack Query caches API data; mutations invalidate the affected ticket,
  list and dashboard queries.
- Ticket workflow buttons are generated from `GET /api/v1/meta`, which exposes
  the same transition matrix the backend enforces.
- SLA state is recalculated by the API on every read, so the UI never derives
  compliance locally.
- Filters, sorting and pagination for the ticket list are reflected in the URL,
  making views shareable.
- Charts use the real dashboard aggregation endpoint; there is no mock data in
  the application code.

## Testing and quality

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

Vitest covers formatting helpers and workflow transition selection. ESLint uses
the flat config in `eslint.config.js`, and TypeScript runs in strict project
mode.

## Deployment

`npm run build` produces static assets in `dist/`. Host them behind any static
web server or CDN and configure a SPA fallback that rewrites unknown paths to
`index.html`. Set `VITE_API_URL` at build time to the public HTTPS API URL, and
add that origin to the backend's `CORS_ALLOWED_ORIGINS`.

## License

MIT. See [`../LICENSE`](../LICENSE).
