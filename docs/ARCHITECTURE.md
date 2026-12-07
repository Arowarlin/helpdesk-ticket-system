# Architecture

This document describes how the Helpdesk Ticket System is put together, the
rules the backend enforces and the trade-offs made in this release. See
[DATABASE.md](DATABASE.md) for the schema and [API.md](API.md) for endpoints.

## System context

```mermaid
flowchart TB
    subgraph Browser
        SPA["React SPA<br/>React Router · TanStack Query<br/>React Hook Form · Recharts"]
    end

    subgraph Server
        Web["Laravel 12 HTTP layer<br/>routes → middleware → controllers"]
        Domain["Domain services<br/>TicketService · SlaService"]
        Auth["Sanctum tokens<br/>role middleware · policies"]
        CLI["Scheduler / artisan<br/>tickets:refresh-sla"]
        Docs["Swagger UI + OpenAPI 3.0"]
    end

    DB[("MySQL 8<br/>SQLite in dev/test")]

    SPA -->|"HTTPS · JSON · Bearer token"| Web
    Web --> Auth
    Web --> Domain
    Domain --> DB
    CLI --> Domain
    Domain --> DB
    Web --> Docs
```

The backend is stateless with respect to browser sessions: authentication uses
personal access tokens, so the API can sit behind a load balancer without sticky
sessions. The frontend is static and can be served from a CDN.

## Request lifecycle

```mermaid
sequenceDiagram
    autonumber
    participant U as Browser
    participant A as Laravel API
    participant M as Sanctum + active middleware
    participant F as FormRequest / Policy
    participant S as TicketService
    participant D as Database

    U->>A: POST /api/v1/tickets (Bearer token)
    A->>M: Validate token and is_active
    M-->>A: Authenticated user
    A->>F: Validate payload and authorize
    F-->>A: Validated data
    A->>S: create(user, data)
    S->>D: Insert ticket + activity, assign reference
    S->>D: Apply SLA policy and save deadlines
    S-->>A: Ticket
    A-->>U: 201 Created (TicketDetailResource)
```

API middleware always forces `Accept: application/json`, so validation and
authorization failures return JSON even for clients that forget the header.

## Backend layers

| Location | Responsibility |
| --- | --- |
| `routes/api.php` | Versioned `/api/v1` routes grouped by authentication and active-account middleware |
| `app/Http/Middleware` | JSON enforcement and deactivated-account blocking |
| `app/Http/Requests` | Input validation and coarse authorization |
| `app/Policies` | Ticket visibility, staff-only updates, admin-only deletion and category deletion |
| `app/Services/TicketService` | Ticket creation, updates, assignment, workflow transitions and comments |
| `app/Services/SlaService` | Deadline calculation, state evaluation, batch refresh, policy recalculation |
| `app/Http/Resources` | Stable API representation; SLA data is evaluated on read |
| `app/Models` | Relationships, casts, scopes (`visibleTo`, `search`) and audit helper |
| `app/Enums` | Roles, statuses, priorities and SLA states with transition matrices |
| `app/Console/Commands` | `admin:create`, `tickets:refresh-sla` |

Controllers stay thin: they authorize, delegate to a service and shape the
response. Workflow rules live in the enum and are enforced in one place
(`TicketService::transition`), which also serves the API metadata.

## Frontend layers

| Location | Responsibility |
| --- | --- |
| `src/api/client.ts` | Fetch wrapper, bearer token, JSON errors, centralized 401 handling |
| `src/api/index.ts` | Typed endpoint functions |
| `src/auth` | Token storage, session bootstrap, route guards |
| `src/components/ui` | Reusable accessible primitives (fields, buttons, modal, badges) |
| `src/components/layout` | Sidebar, app shell, auth shell |
| `src/components/tickets` | SLA meter and activity timeline |
| `src/pages` | Lazy-loaded route screens |
| `src/lib` | Formatting, workflow helpers and unit-tested pure functions |

Server state belongs to TanStack Query. Mutations invalidate the relevant ticket,
list and dashboard queries rather than mutating caches by hand. Ticket list
filters are stored in the URL query string so views can be shared and survive a
refresh.

## Role-based access control

| Capability | Requester | Agent | Administrator |
| --- | --- | --- | --- |
| Register / sign in | ✅ | ✅ | ✅ |
| View own tickets | ✅ | — | — |
| View all tickets | — | ✅ | ✅ |
| Create a ticket | ✅ (self) | ✅ | ✅ |
| Update ticket fields | — | ✅ | ✅ |
| Assign tickets | — | ✅ | ✅ |
| Change status per workflow | Own resolved/closed only | ✅ | ✅ |
| Public replies | Own tickets | ✅ | ✅ |
| Internal notes | — | ✅ | ✅ |
| Read activity trail | — | ✅ | ✅ |
| Delete tickets | — | — | ✅ |
| Manage categories | — | — | ✅ |
| Manage users | — | — | ✅ |
| Edit SLA policies | — | — | ✅ |
| View SLA policies | — | ✅ | ✅ |
| Dashboard scope | Own tickets | All | All |

Every rule above is enforced server-side. Frontend guards and hidden navigation
improve UX but are not security boundaries.

## Workflow matrix

```mermaid
stateDiagram-v2
    [*] --> Open: ticket created
    Open --> InProgress: start work
    Open --> Pending: waiting for input
    Open --> Resolved: resolved
    InProgress --> Pending
    InProgress --> Resolved
    InProgress --> Open
    Pending --> InProgress
    Pending --> Resolved
    Pending --> Open
    Resolved --> Closed: close
    Resolved --> Open: reopen
    Closed --> Open: reopen

    Closed --> [*]
```

- Staff may use the transitions shown above.
- Requesters may only close/reopen their own resolved tickets and reopen their
  own closed tickets.
- The same matrix is returned by `GET /api/v1/meta` and consumed by the UI.
- Resolving sets `resolved_at`; closing sets `closed_at`; reopening clears both
  and keeps the original SLA deadlines.

## SLA lifecycle

```mermaid
stateDiagram-v2
    [*] --> OnTrack: ticket created with an active policy
    OnTrack --> AtRisk: ≤ 20% of resolution window remains
    AtRisk --> Breached: due time passes before resolution
    OnTrack --> Breached: due time passes before resolution
    OnTrack --> Met: resolved on or before due time
    AtRisk --> Met: resolved on or before due time
    Breached --> Breached: reopened after a late resolution
    Met --> Met: closed
```

- Targets are **calendar minutes** from creation: no business-hours calendar in
  this release.
- Priority changes recompute deadlines from the original creation timestamp.
- Policy changes recompute deadlines for unresolved tickets of that priority.
- The first public staff reply sets `first_responded_at`; internal notes do not.
- The API evaluates state on every read. The scheduler persists statuses every
  five minutes so list filters and dashboard counts remain fresh.

These are deliberate trade-offs for a first release and are listed in the
roadmap for business-hours support.

## Authentication and security

- **Tokens:** Laravel Sanctum personal access tokens, stored hashed in
  `personal_access_tokens`. The plain-text token is returned once at login.
- **Token lifetime:** no expiry is configured by default. Deactivating a user
  blocks future requests through the `active` middleware; logout revokes the
  current token. Production deployments should add token expiration if required
  by their policy.
- **CORS:** only origins in `CORS_ALLOWED_ORIGINS` may call the API. Credentials
  are disabled because authentication is header-based.
- **Rate limits:** 120 requests/minute for the API, 5/minute for login and
  registration.
- **Passwords:** hashed with Laravel's default bcrypt driver; minimum 8
  characters with upper, lower and numeric characters.
- **Secrets:** `.env` files, databases, logs, `vendor/` and `node_modules/` are
  ignored. Demo accounts are never seeded in production.
- **Browser:** no server secrets or private API keys are bundled. The frontend
  only knows the public API URL.

## API documentation

`backend/public/docs/openapi.yaml` is the single source of truth for the API
contract. Swagger UI is bundled locally (Apache-2.0) so documentation works
offline; `GET /api/docs` renders it and `GET /api/docs/openapi.yaml` serves the
specification. CI lints the spec with Redocly.

## Testing strategy

| Layer | Tool | Coverage |
| --- | --- | --- |
| Backend feature tests | PHPUnit 11 + SQLite memory | Auth, RBAC, ticket CRUD, workflow, SLA, comments, users, categories, dashboard, docs |
| Frontend unit tests | Vitest 5 | Formatting helpers, workflow transition selection |
| Static checks | Pint, ESLint 10, TypeScript, Vite build | Style, correctness, production bundle |
| Specification | Redocly CLI | OpenAPI 3.0 validity |

CI runs on pull requests and pushes to `main`. Tests use isolated SQLite
databases; no external service is required.

## Deployment topology

```mermaid
flowchart LR
    CDN["Static host / CDN<br/>frontend/dist"] --> Users
    Users["Support team + requesters"] --> API["PHP-FPM / Laravel<br/>api.example.com"]
    API --> MySQL[("Managed MySQL 8")]
    Scheduler["Cron: php artisan schedule:run<br/>every minute"] --> API
    Queue["Queue worker (optional)"] --> MySQL
```

1. Build the frontend with the production `VITE_API_URL` and serve `dist/`.
2. Deploy the backend with `APP_ENV=production`, `APP_DEBUG=false`, HTTPS and a
   restricted `CORS_ALLOWED_ORIGINS`.
3. Run `php artisan migrate --force`, `php artisan optimize` and create the
   first admin with `php artisan admin:create`.
4. Add a cron entry for `php artisan schedule:run` and restart queue workers on
   deploy.
5. Do not run demo seeders in production.

## Deliberate limitations

- No attachments, email delivery, SSO, exports or real-time updates in this
  release; these are roadmap items, not hidden behaviour.
- SLA windows do not skip weekends or holidays.
- Dashboard averages are computed from the last 30 days of relevant tickets in
  PHP/SQL and are intended for team-sized data sets, not multi-million-row
  warehouses.
- Deleting a user is not exposed in the UI. Deactivation preserves history and
  remains the recommended workflow.
