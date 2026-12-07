# Backend — Helpdesk Ticket System

Laravel 12 REST API for tickets, workflow, SLA policies, comments and support
analytics. The complete installation guide lives in the
[root README](../README.md#installation); this document focuses on backend
development.

## Quick start

```bash
cp .env.example .env
composer install
php artisan key:generate
php artisan migrate --seed
php artisan serve
```

The API is served at `http://localhost:8000/api/v1`; interactive documentation
is at `http://localhost:8000/api/docs`.

## Requirements

- PHP 8.2+ with `mbstring`, `openssl`, `pdo`, `xml`, `ctype`, `json`, `bcmath`,
  `fileinfo` and either `pdo_mysql` or `pdo_sqlite`
- Composer 2
- MySQL 8 (default) or SQLite for local development and tests

## Environment

Copy `.env.example` and adjust:

| Variable | Notes |
| --- | --- |
| `APP_KEY` | Generate with `php artisan key:generate`; never commit it |
| `DB_CONNECTION` | `mysql` or `sqlite` |
| `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | Local database credentials |
| `CORS_ALLOWED_ORIGINS` | Comma-separated frontend origins; defaults to Vite dev/preview ports |
| `DEMO_SEED_PASSWORD` | Password for seeded demo users; ignored in production |

The example file documents every setting, including session, cache, queue, mail
and logging defaults.

## Useful commands

| Command | Purpose |
| --- | --- |
| `php artisan migrate` | Apply migrations |
| `php artisan migrate:fresh --seed` | Rebuild the schema with reference and demo data |
| `php artisan db:seed --class=SlaPolicySeeder` | Load only SLA policies |
| `php artisan db:seed --class=CategorySeeder` | Load only categories |
| `php artisan admin:create` | Create an administrator without demo data |
| `php artisan tickets:refresh-sla` | Recalculate stored SLA states |
| `php artisan schedule:work` | Run the scheduler locally (SLA refresh every 5 minutes) |
| `php artisan test` | Run the PHPUnit suite |
| `vendor/bin/pint --test` | Check code style |

## API

- OpenAPI 3.0 specification: [`public/docs/openapi.yaml`](public/docs/openapi.yaml)
- Swagger UI: `/api/docs`
- Full endpoint examples: [`../docs/API.md`](../docs/API.md)

All API routes are versioned under `/api/v1`. Except for register, login and the
documentation endpoints, requests require a Sanctum bearer token.

## Domain design

- **Enums** — `UserRole`, `TicketStatus`, `TicketPriority`, `SlaStatus`.
- **Workflow** — transitions are defined on `TicketStatus` and enforced by
  `TicketService`; staff and requesters have different allowed transitions.
- **SLA** — `SlaService` applies policy deadlines on creation and priority
  changes, evaluates resolution and response states, and supports recalculation
  when a policy changes. Targets are calendar minutes from ticket creation.
- **Authorization** — `TicketPolicy` scopes ticket visibility and actions;
  form requests enforce admin-only management operations. Requesters are always
  restricted to their own tickets at the query level.
- **Audit trail** — `TicketActivity` records creation, assignment, priority and
  status changes and comments.
- **First response** — the first public staff reply sets `first_responded_at`.
  Internal notes do not count.

Read [`../docs/ARCHITECTURE.md`](../docs/ARCHITECTURE.md) and
[`../docs/DATABASE.md`](../docs/DATABASE.md) for details.

## Testing

```bash
php artisan test
```

Tests use SQLite in memory (see `phpunit.xml`) and cover authentication, RBAC,
ticket CRUD, workflow transitions, SLA evaluation, comments/internal notes,
category management, user management, dashboard scoping, the admin command and
the OpenAPI documentation endpoints.

Static analysis of the spec is part of CI:

```bash
npx --yes @redocly/cli@2 lint public/docs/openapi.yaml
```

## Production notes

- Set `APP_ENV=production` and `APP_DEBUG=false`.
- Run `php artisan migrate --force`, then create the first administrator with
  `php artisan admin:create`.
- Do not run `DatabaseSeeder` in production; the demo seeder refuses to create
  demo accounts when the app environment is `production`.
- Serve over HTTPS and restrict `CORS_ALLOWED_ORIGINS` to trusted domains.
- Run the scheduler for accurate stored SLA states and configure a queue worker
  if you add queued jobs.
- Cache configuration and routes with `php artisan optimize` during deployment.

## License

MIT. See [`../LICENSE`](../LICENSE).
