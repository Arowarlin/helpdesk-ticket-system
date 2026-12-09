# Helpdesk Ticket System

A modern, open-source helpdesk for support teams: a versioned REST API, request
intake, priority-based SLA tracking, role-based access control and an
administrative dashboard.

[![License: MIT](https://img.shields.io/badge/License-MIT-22c55e.svg)](LICENSE)
[![Laravel](https://img.shields.io/badge/Laravel-12-FF2D20?logo=laravel&logoColor=white)](backend/composer.json)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](frontend/package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](frontend/tsconfig.app.json)
[![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)](docs/DATABASE.md)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](frontend/package.json)

![Dashboard](docs/screenshots/dashboard.png)

> Screenshots come from the seeded demo environment in this repository. The
> workflow, SLA states and metrics shown are produced by the real application.

[![Backend CI](https://github.com/Arowarlin/helpdesk-ticket-system/actions/workflows/backend.yml/badge.svg)](https://github.com/Arowarlin/helpdesk-ticket-system/actions/workflows/backend.yml)
[![Frontend CI](https://github.com/Arowarlin/helpdesk-ticket-system/actions/workflows/frontend.yml/badge.svg)](https://github.com/Arowarlin/helpdesk-ticket-system/actions/workflows/frontend.yml)

## Table of contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Requirements](#requirements)
- [Installation](#installation)
- [Environment variables](#environment-variables)
- [Database migrations and seeders](#database-migrations-and-seeders)
- [Running the application](#running-the-application)
- [Demo accounts](#demo-accounts)
- [API documentation](#api-documentation)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [Security](#security)
- [License](#license)

## Features

- **Ticket lifecycle** — create, triage, assign, reply, resolve, close and
  reopen tickets. Every ticket receives a human-readable reference such as
  `TKT-000014`.
- **Role-based access control** — administrators manage users, categories and
  SLA policies; agents work the queue; requesters only see and act on their own
  tickets.
- **Workflow guardrails** — status changes follow an explicit transition
  matrix for staff and requesters. Invalid transitions are rejected by the API.
- **SLA monitoring** — configurable response and resolution targets per
  priority, due dates calculated from creation, and live `on_track`, `at_risk`,
  `breached` and `met` states. A scheduled command keeps stored states current.
- **Priority management** — low, medium, high and urgent priorities, each with
  its own SLA policy.
- **Conversations and internal notes** — public replies are visible to the
  requester; internal notes are staff-only and never count as a first response.
- **Audit trail** — ticket creation, assignment, priority changes, status
  transitions and comments are recorded with actor and timestamp.
- **Administrative dashboard** — open/at-risk/breached counts, SLA compliance,
  first-response and resolution averages, 14-day volume, queue and priority
  breakdowns, and recent tickets. Requesters see the same dashboard scoped to
  their own tickets.
- **Search, filters and pagination** — filter by status, priority, SLA state,
  assignee, category and free-text reference/subject search.
- **Versioned REST API** — `/api/v1`, JSON error responses, bearer tokens and
  an OpenAPI 3.0 specification served through Swagger UI.
- **Accessible, responsive UI** — keyboard-friendly forms, responsive tables and
  a mobile navigation drawer.

## Demo, Docker and security

- **Demo guide:** [docs/DEMO.md](docs/DEMO.md) — fictional accounts, script and limitations.
- **Deployment guide:** [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — hosting options, environment variables and production checklist.
- **Security audit:** [docs/SECURITY_AUDIT.md](docs/SECURITY_AUDIT.md) — findings, token storage trade-offs and P0 remediation.
- **E2E tests:** [docs/E2E.md](docs/E2E.md) — Playwright flows and CI.
- **Docker Compose:** `docker compose up --build` after setting `APP_KEY` in `.env` (see `.env.docker.example`). Docker was not available on the audit host, so this path is prepared but not executed there.

> **Public demo warning:** the administrator demo button is hidden unless `VITE_DEMO_ALLOW_ADMIN=true`. Keep it false for any public demo, and use a unique `DEMO_SEED_PASSWORD`. Do not expose the seeded administrator account.

## Screenshots

| Dashboard | Tickets |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Tickets](docs/screenshots/tickets.png) |

| Ticket detail | SLA policies |
| --- | --- |
| ![Ticket detail](docs/screenshots/ticket-detail.png) | ![SLA policies](docs/screenshots/sla-policies.png) |

| New ticket | API reference (Swagger UI) |
| --- | --- |
| ![New ticket](docs/screenshots/new-ticket.png) | ![API docs](docs/screenshots/api-docs.png) |

## Technology stack

| Layer | Technology |
| --- | --- |
| Backend | PHP 8.2+, Laravel 12, Laravel Sanctum, Eloquent |
| Frontend | React 19, TypeScript 5.9, Vite 8, Tailwind CSS 4 |
| Data fetching | TanStack Query 5 |
| Forms and validation | React Hook Form 7, Zod 4 |
| Charts and icons | Recharts 3, Lucide |
| Database | MySQL 8 (SQLite supported for local development and tests) |
| API documentation | OpenAPI 3.0, Swagger UI (bundled) |
| Testing | PHPUnit 11, Vitest 5 |
| CI | GitHub Actions |
| Code style | Laravel Pint, ESLint 10 |

## Architecture

```mermaid
flowchart LR
    Browser["React SPA<br/>React 19 + TypeScript"] -->|"Bearer token<br/>JSON over HTTPS"| API["Laravel REST API<br/>/api/v1"]
    API --> Auth["Sanctum tokens<br/>role middleware"]
    API --> Policy["Policies and<br/>workflow matrix"]
    API --> SLA["SLA service<br/>response + resolution"]
    API --> DB[("MySQL 8<br/>or SQLite in dev")]
    Scheduler["Laravel scheduler<br/>every 5 minutes"] --> SLA
    API --> Spec["OpenAPI 3.0<br/>Swagger UI"]
```

The frontend is a decoupled SPA; it stores a Sanctum personal access token in
`localStorage` and sends it as `Authorization: Bearer <token>`. No private
credentials or server secrets are ever shipped to the browser. CORS is
restricted to the origins configured in `CORS_ALLOWED_ORIGINS`.

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the request flow, RBAC
matrix, workflow rules and SLA lifecycle. The data model is documented in
[docs/DATABASE.md](docs/DATABASE.md).

## Requirements

| Tool | Version used and verified |
| --- | --- |
| PHP | 8.2.12 (Laravel 12 supports PHP 8.2+) |
| Composer | 2.9 |
| Node.js | 24.13 (Vite 8 requires Node 20.19+ or 22.12+) |
| npm | 11.8 |
| MySQL | 8.x, or SQLite 3 for a zero-configuration local run |
| Git | 2.x |

PHP extensions: `mbstring`, `openssl`, `pdo`, `pdo_mysql` (or `pdo_sqlite`),
`tokenizer`, `xml`, `ctype`, `json`, `bcmath` and `fileinfo`.

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/Arowarlin/helpdesk-ticket-system.git
cd helpdesk-ticket-system
```

### 2. Create the database (MySQL)

```sql
CREATE DATABASE helpdesk CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'helpdesk'@'localhost' IDENTIFIED BY 'replace-with-a-local-password';
GRANT ALL PRIVILEGES ON helpdesk.* TO 'helpdesk'@'localhost';
FLUSH PRIVILEGES;
```

Prefer SQLite for a quick local trial? Skip this step and set
`DB_CONNECTION=sqlite` plus an absolute `DB_DATABASE` path in `backend/.env`
after creating the empty file:

```bash
cd backend
touch database/database.sqlite
# Edit .env: DB_CONNECTION=sqlite
#            DB_DATABASE=/absolute/path/to/backend/database/database.sqlite
```

On Windows PowerShell use `New-Item database/database.sqlite` instead of
`touch`.

### 3. Install and configure the backend

```bash
cd backend
cp .env.example .env          # Windows: Copy-Item .env.example .env
composer install
php artisan key:generate
```

Edit `backend/.env` and set at minimum:

```dotenv
APP_URL=http://localhost:8000
DB_DATABASE=helpdesk
DB_USERNAME=helpdesk
DB_PASSWORD=replace-with-a-local-password
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173
```

Then create the schema and demo data:

```bash
php artisan migrate --seed
```

### 4. Install and configure the frontend

```bash
cd ../frontend
cp .env.example .env          # Windows: Copy-Item .env.example .env
npm ci
```

`frontend/.env`:

```dotenv
VITE_API_URL=http://localhost:8000/api/v1
```

### 5. Start both applications

Terminal 1:

```bash
cd backend
php artisan serve --host=127.0.0.1 --port=8000
```

Terminal 2:

```bash
cd frontend
npm run dev
```

Open <http://localhost:5173> and sign in with a demo account.

To keep stored SLA statuses (used by filters and reporting) accurate while the
app runs, start the scheduler in a third terminal:

```bash
cd backend
php artisan schedule:work
```

The API recalculates SLA status on every read, so this worker is a monitoring
convenience rather than a requirement for displaying correct ticket data.

## Environment variables

Copy `backend/.env.example` to `backend/.env`. Every variable is documented in
that file; the most important are:

| Variable | Purpose | Example |
| --- | --- | --- |
| `APP_ENV` | Runtime environment | `local` |
| `APP_KEY` | Encryption key generated by `php artisan key:generate` | — |
| `APP_URL` | Public backend URL | `http://localhost:8000` |
| `APP_DEBUG` | Detailed errors; must be `false` in production | `true` locally |
| `DB_CONNECTION` | `mysql` or `sqlite` | `mysql` |
| `DB_HOST`, `DB_PORT` | Database endpoint | `127.0.0.1`, `3306` |
| `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | Database credentials | local values only |
| `CORS_ALLOWED_ORIGINS` | Comma-separated browser origins allowed to call the API | `http://localhost:5173` |
| `DEMO_SEED_PASSWORD` | Password for seeded demo accounts (never used in production) | `Password123!` |
| `VITE_API_URL` (frontend) | Base URL of the versioned API | `http://localhost:8000/api/v1` |

> **Never commit `.env`.** The repository `.gitignore` excludes every `.env`
> except the documented `.env.example` templates. Generate a new `APP_KEY` for
> every environment and keep database passwords out of source control.

Production checklist: `APP_ENV=production`, `APP_DEBUG=false`, HTTPS only, a
unique `APP_KEY`, a restricted `CORS_ALLOWED_ORIGINS`, a real database user with
minimal privileges, and **do not run the demo seeder**. Provision the first
administrator with:

```bash
php artisan admin:create admin@your-company.com
```

## Database migrations and seeders

```bash
cd backend

# Apply all migrations
php artisan migrate

# Reset the schema and load reference + demo data (local only)
php artisan migrate:fresh --seed

# Reference data only (SLA policies and categories)
php artisan db:seed --class=SlaPolicySeeder
php artisan db:seed --class=CategorySeeder
```

`DatabaseSeeder` always adds the four SLA policies and six categories. Outside
production it also runs `DemoDataSeeder`, which creates seven demo users, 28
tickets, comments and activity entries. Demo accounts are never created when
`APP_ENV=production`.

Default SLA policies (calendar minutes):

| Priority | First response | Resolution |
| --- | --- | --- |
| Urgent | 30 min | 4 h |
| High | 1 h | 8 h |
| Medium | 4 h | 24 h |
| Low | 8 h | 48 h |

Administrators can edit these values at **SLA policies** in the UI. Saving a
policy recalculates deadlines for unresolved tickets of that priority.

## Demo accounts

Seeded only in non-production environments. The password is controlled by
`DEMO_SEED_PASSWORD` and defaults to `Password123!`.

| Role | Email | Password |
| --- | --- | --- |
| Administrator | `admin@helpdesk.test` | `Password123!` |
| Support agent | `agent@helpdesk.test` | `Password123!` |
| Support agent | `agent2@helpdesk.test` | `Password123!` |
| Requester | `requester@helpdesk.test` | `Password123!` |
| Requester | `requester2@helpdesk.test` | `Password123!` |

These are local demo credentials. Do not reuse them anywhere.

## API documentation

- **Interactive Swagger UI:** <http://localhost:8000/api/docs> while the backend
  runs.
- **OpenAPI 3.0 file:** [`backend/public/docs/openapi.yaml`](backend/public/docs/openapi.yaml).
- **Human-readable guide with request/response examples:** [docs/API.md](docs/API.md).

The API is versioned under `/api/v1`. Obtain a token with `POST /api/v1/auth/login`,
then send it as `Authorization: Bearer <token>`. Error responses use standard
HTTP status codes (`401`, `403`, `404`, `422`).

## Testing

Backend (PHPUnit, SQLite in-memory):

```bash
cd backend
php artisan test
```

Frontend (Vitest, ESLint, TypeScript and production build):

```bash
cd frontend
npm test
npm run lint
npm run typecheck
npm run build
```

Local verification for this snapshot:

| Check | Result |
| --- | --- |
| `php artisan test` | 63 tests, 240 assertions passing |
| `vendor/bin/pint --test` | Passing |
| OpenAPI lint (`@redocly/cli`) | Valid OpenAPI 3.0 |
| `npm test` | 7 tests passing |
| `npm run lint` | No warnings or errors |
| `npm run typecheck` | Passing |
| `npm run build` | Production bundle generated |
| `npm run test:e2e` | 5 Playwright tests passing (Chromium) |

End-to-end tests (start the API and Vite dev server automatically):

```bash
cd frontend
npm run test:e2e
```

The E2E suite uses a disposable SQLite database at `backend/database/e2e.sqlite`
and fictional demo data. See [docs/E2E.md](docs/E2E.md).

GitHub Actions runs the backend, frontend and E2E workflows on every pull request
and on pushes to `main`. The badges at the top of this README report the latest
workflow run for this repository.

## Project structure

```text
helpdesk-ticket-system/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   ├── workflows/
│   │   ├── backend.yml
│   │   └── frontend.yml
│   └── PULL_REQUEST_TEMPLATE.md
├── backend/                 Laravel 12 REST API
│   ├── app/
│   │   ├── Console/Commands First admin and SLA refresh commands
│   │   ├── Enums/           Roles, statuses, priorities, SLA states
│   │   ├── Http/            Controllers, form requests, resources, middleware
│   │   ├── Models/          User, Ticket, Category, SLA, comments, activity
│   │   ├── Policies/        Ticket and category authorization
│   │   └── Services/        Ticket workflow and SLA calculations
│   ├── database/            Migrations, factories, seeders
│   ├── public/docs/         OpenAPI spec + bundled Swagger UI
│   ├── routes/              API v1, docs and scheduler
│   └── tests/               Feature test suite
├── frontend/                React + TypeScript SPA
│   ├── src/api/             Typed API client
│   ├── src/auth/            Token storage, auth context, route guards
│   ├── src/components/      Layout and reusable UI components
│   ├── src/lib/             Formatting, workflow helpers, tests
│   └── src/pages/           Dashboard, tickets, ticket detail, admin pages
├── docs/
│   ├── screenshots/         Authentic screenshots from the demo seed
│   ├── API.md
│   ├── ARCHITECTURE.md
│   └── DATABASE.md
├── .env.example             Index pointing to the two env templates
├── .gitignore
├── CONTRIBUTING.md
├── LICENSE
├── README.md
└── SECURITY.md
```

## Roadmap

Planned enhancements. These are **not implemented yet**:

- Email notifications for assignment, replies and SLA breaches
- File attachments with virus scanning and storage quotas
- CSV export for ticket and SLA reports
- Business-hours SLA calendars and holiday handling
- Docker Compose development stack
- SSO / OAuth providers for enterprise deployments
- Real-time updates via WebSockets
- Saved views and custom ticket fields

Have a different priority? Open a feature request using the GitHub issue
template.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for the
development setup, branch naming, conventional commit examples and the pull
request checklist. By participating you agree to follow the project's
[Code of Conduct](CODE_OF_CONDUCT.md): be respectful, assume good intent and keep
discussions technical.

## Security

Please do not open a public issue for security vulnerabilities. Follow the
private disclosure process in [SECURITY.md](SECURITY.md). The project never
requires secrets in tracked files; report anything that looks like a leaked
credential immediately.

## License

Released under the [MIT License](LICENSE).

Copyright (c) 2026 Helpdesk Ticket System contributors.

The repository bundles the Swagger UI distribution for offline API
documentation. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for its
license and attribution.
