# Database Design

The application targets MySQL 8 with `utf8mb4`. The test suite and a local
zero-configuration setup can use SQLite; migrations avoid database-specific
column types and enums so both drivers behave consistently.

## Entity-relationship diagram

```mermaid
erDiagram
    USERS {
        bigint id PK
        string name
        string email UK
        string password
        string role "admin | agent | requester"
        boolean is_active
        timestamp email_verified_at
        timestamps
    }

    CATEGORIES {
        bigint id PK
        string name UK
        string slug UK
        string description
        timestamps
    }

    SLA_POLICIES {
        bigint id PK
        string priority UK "low | medium | high | urgent"
        int response_minutes
        int resolution_minutes
        boolean is_active
        timestamps
    }

    TICKETS {
        bigint id PK
        string reference UK
        string subject
        text description
        string status
        string priority
        bigint requester_id FK
        bigint assignee_id FK
        bigint category_id FK
        timestamp first_responded_at
        timestamp response_due_at
        timestamp resolution_due_at
        timestamp resolved_at
        timestamp closed_at
        string sla_status
        timestamps
    }

    TICKET_COMMENTS {
        bigint id PK
        bigint ticket_id FK
        bigint user_id FK
        text body
        boolean is_internal
        timestamps
    }

    TICKET_ACTIVITIES {
        bigint id PK
        bigint ticket_id FK
        bigint user_id FK
        string action
        string description
        json meta
        timestamps
    }

    USERS ||--o{ TICKETS : "requests"
    USERS ||--o{ TICKETS : "is assigned"
    CATEGORIES ||--o{ TICKETS : "classifies"
    TICKETS ||--o{ TICKET_COMMENTS : "has"
    USERS ||--o{ TICKET_COMMENTS : "writes"
    TICKETS ||--o{ TICKET_ACTIVITIES : "logs"
    USERS ||--o{ TICKET_ACTIVITIES : "acts"
```

`SLA_POLICIES` is not linked by a foreign key. A ticket's policy is resolved by
matching `sla_policies.priority` to `tickets.priority`, which allows changing
targets without rewriting historical ticket rows.

## Domain tables

### `users`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint unsigned | Primary key |
| `name` | varchar(255) | Display name |
| `email` | varchar(255) | Unique login identifier |
| `email_verified_at` | timestamp nullable | Present for Laravel compatibility |
| `password` | varchar(255) | Bcrypt hash; hidden from serialization |
| `role` | varchar(255) | `admin`, `agent` or `requester`; indexed |
| `is_active` | boolean | Deactivated accounts cannot authenticate; indexed |
| `remember_token` | varchar(100) nullable | Framework table support |
| `created_at`, `updated_at` | timestamps | |

Deactivation is preferred over deletion. The UI does not expose user deletion.
Because `tickets.requester_id` cascades on delete, deleting a requester at the
database level also deletes their tickets.

### `categories`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint unsigned | Primary key |
| `name` | varchar(255) | Unique |
| `slug` | varchar(255) | Unique; generated from the name with a collision suffix |
| `description` | varchar(255) nullable | Shown in the admin UI |
| timestamps | | |

Deleting a category leaves its tickets intact and sets `category_id` to `NULL`
(`nullOnDelete`).

### `sla_policies`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint unsigned | Primary key |
| `priority` | varchar(255) | Unique; one row per priority |
| `response_minutes` | int unsigned | First-response target |
| `resolution_minutes` | int unsigned | Resolution target; must be ≥ response |
| `is_active` | boolean | Inactive policies assign no SLA |
| timestamps | | |

Targets are **calendar minutes**, not business hours. A policy is applied at
ticket creation and whenever the ticket priority changes.

### `tickets`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint unsigned | Primary key |
| `reference` | varchar(255) | Unique human-readable ID, e.g. `TKT-000014` |
| `subject` | varchar(160) | |
| `description` | text | |
| `status` | varchar(255) | Indexed workflow state |
| `priority` | varchar(255) | Indexed; drives SLA policy lookup |
| `requester_id` | bigint unsigned | FK → `users.id`, cascade delete |
| `assignee_id` | bigint unsigned nullable | FK → `users.id`, null on delete |
| `category_id` | bigint unsigned nullable | FK → `categories.id`, null on delete |
| `first_responded_at` | timestamp nullable | Set by the first public staff reply |
| `response_due_at` | timestamp nullable | Created + policy response target |
| `resolution_due_at` | timestamp nullable | Created + policy resolution target; indexed |
| `resolved_at` | timestamp nullable | Set on transition to resolved |
| `closed_at` | timestamp nullable | Set on transition to closed |
| `sla_status` | varchar(255) | Stored resolution state; indexed |
| timestamps | | |

Indexes: `status`, `priority`, `sla_status`, `created_at`, `resolution_due_at`,
`reference` (unique), and the implicit foreign-key indexes.

References are generated after insert from the primary key
(`TKT-` + zero-padded six-digit ID). This is race-free and survives concurrent
ticket creation.

### `ticket_comments`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint unsigned | Primary key |
| `ticket_id` | bigint unsigned | FK → `tickets.id`, cascade delete |
| `user_id` | bigint unsigned | FK → `users.id`, cascade delete |
| `body` | text | Max 5,000 characters at the API boundary |
| `is_internal` | boolean | Internal notes are staff-only |
| timestamps | | |

Composite index on `(ticket_id, created_at)` for chronological retrieval.

### `ticket_activities`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint unsigned | Primary key |
| `ticket_id` | bigint unsigned | FK → `tickets.id`, cascade delete |
| `user_id` | bigint unsigned nullable | FK → `users.id`, null on delete |
| `action` | varchar(255) | `created`, `assigned`, `unassigned`, `priority_changed`, `status_changed`, `updated`, `commented` |
| `description` | varchar(255) | Human-readable summary |
| `meta` | json nullable | Structured before/after values |
| timestamps | | |

Activities are append-only from the application's perspective. They are exposed
to staff only.

## Framework tables

Laravel also creates `password_reset_tokens`, `sessions`, `cache`,
`cache_locks`, `jobs`, `job_batches`, `failed_jobs` and
`personal_access_tokens`. Sanctum tokens are hashed in the database; plain-text
tokens exist only in the API response once.

## SLA state model

The resolution state is derived from timestamps and the current policy window:

| State | Condition |
| --- | --- |
| `met` | Ticket resolved at or before `resolution_due_at` |
| `breached` | Resolved after the due time, or unresolved past the due time |
| `at_risk` | Unresolved with ≤ 20% of the resolution window remaining |
| `on_track` | Unresolved with more than 20% remaining, or no policy |

The API recalculates the state on every read. The scheduled command
`tickets:refresh-sla` persists the state every five minutes so filters,
dashboard counts and pagination remain consistent. Both paths use
`App\Services\SlaService`.

The response SLA is evaluated independently: `first_responded_at` compared with
`response_due_at`. A ticket can have a met response SLA and a breached
resolution SLA.

## Seed data

Reference data:

- 4 SLA policies (urgent, high, medium, low).
- 6 categories: Hardware, Software, Network & Access, Billing, Security, Other.

Non-production demo data (`DemoDataSeeder`):

- 1 administrator, 3 agents, 3 requesters.
- 28 tickets spread across the previous 14 days with mixed priorities,
  statuses, comments and internal notes.
- Demo accounts use `DEMO_SEED_PASSWORD` (default `Password123!`).

The demo seeder refuses to run when `APP_ENV=production`.

## Data safety

- Database files (`*.sqlite`, `*.db`) are ignored by Git.
- No production dumps belong in the repository, issues or pull requests.
- Migrations are additive and reversible; `down()` methods drop the tables
  created in the same migration.
- Always back up production data before running migrations. This project does
  not ship a backup tool.
