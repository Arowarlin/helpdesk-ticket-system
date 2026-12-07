# API Reference

The Helpdesk Ticket System exposes a JSON API under `/api/v1`. This guide covers
authentication, conventions, every endpoint and request/response examples taken
from the running demo environment. The machine-readable contract is
[`backend/public/docs/openapi.yaml`](../backend/public/docs/openapi.yaml) and is
also browsable through Swagger UI at `http://localhost:8000/api/docs`.

## Base URLs

| Environment | Base URL |
| --- | --- |
| Local backend | `http://localhost:8000/api/v1` |
| Local Swagger UI | `http://localhost:8000/api/docs` |
| Local OpenAPI file | `http://localhost:8000/api/docs/openapi.yaml` |

Times are ISO 8601 strings in UTC. JSON is used for every request and response.
Examples use the seeded demo data; list and dashboard examples may be shortened
for readability while preserving the real response shape.

## Authentication

1. Call `POST /auth/login` or `POST /auth/register`.
2. Store the returned `data.token` securely.
3. Send it on every protected request:

```http
Authorization: Bearer 1|your-personal-access-token
Accept: application/json
```

Tokens are Laravel Sanctum personal access tokens. Logging out revokes the
current token only. Deactivated accounts are rejected even if they still hold a
valid token.

### Demo credentials

When the demo seeder has been run:

| Role | Email | Password |
| --- | --- | --- |
| Administrator | `admin@helpdesk.test` | `Password123!` |
| Agent | `agent@helpdesk.test` | `Password123!` |
| Requester | `requester@helpdesk.test` | `Password123!` |

The login response includes a valid token. Tokens in these examples are
fictitious.

```bash
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@helpdesk.test","password":"Password123!","device_name":"web"}'
```

```json
{
  "data": {
    "token": "1|fictitious-example-token-not-a-real-credential",
    "token_type": "Bearer",
    "user": {
      "id": 1,
      "name": "Avery Stone",
      "email": "admin@helpdesk.test",
      "role": "admin",
      "role_label": "Administrator",
      "is_active": true,
      "created_at": "2026-12-07T09:00:00+00:00"
    }
  }
}
```

## Conventions

### Error responses

```json
{
  "message": "The given data was invalid.",
  "errors": {
    "subject": ["The subject field is required."]
  }
}
```

| Status | Meaning |
| --- | --- |
| `200` | Success |
| `201` | Resource created |
| `204` | Success with no content (delete, logout) |
| `401` | Missing or invalid token |
| `403` | Authenticated but not allowed |
| `404` | Resource not found |
| `422` | Validation failed or an invalid workflow transition |
| `429` | Rate limit exceeded (120 requests/minute; login 5/minute) |

Requesters can only access their own tickets and public comments. Trying to
read another requester's ticket returns `403`.

### Pagination

Paginated endpoints return Laravel's standard `data`, `links` and `meta` keys:

```json
{
  "data": [],
  "links": {
    "first": "http://localhost:8000/api/v1/tickets?page=1",
    "last": "http://localhost:8000/api/v1/tickets?page=2",
    "prev": null,
    "next": "http://localhost:8000/api/v1/tickets?page=2"
  },
  "meta": {
    "current_page": 1,
    "from": 1,
    "last_page": 2,
    "per_page": 15,
    "to": 15,
    "total": 28
  }
}
```

`per_page` accepts 5–100 (default 15).

### Enumerations

| Type | Values |
| --- | --- |
| Role | `admin`, `agent`, `requester` |
| Ticket status | `open`, `in_progress`, `pending`, `resolved`, `closed` |
| Ticket priority | `low`, `medium`, `high`, `urgent` |
| SLA status | `on_track`, `at_risk`, `breached`, `met` |

---

## Endpoint summary

### Authentication

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Create a requester account |
| POST | `/auth/login` | Public | Create a token |
| GET | `/auth/me` | Authenticated | Current profile |
| POST | `/auth/logout` | Authenticated | Revoke current token |

### Workspace

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/meta` | Authenticated | Enumerations and workflow transitions |
| GET | `/dashboard/summary` | Authenticated | Scoped dashboard metrics |

### Tickets

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/tickets` | Authenticated | List/filter tickets (scoped) |
| POST | `/tickets` | Authenticated | Create a ticket |
| GET | `/tickets/{ticket}` | Owner or staff | Ticket detail |
| PATCH | `/tickets/{ticket}` | Staff | Update subject, description, priority, category, assignee |
| DELETE | `/tickets/{ticket}` | Admin | Delete a ticket |
| POST | `/tickets/{ticket}/assign` | Staff | Assign or unassign |
| POST | `/tickets/{ticket}/transition` | Owner or staff | Apply a workflow transition |
| GET | `/tickets/{ticket}/comments` | Owner or staff | List comments |
| POST | `/tickets/{ticket}/comments` | Owner or staff | Public reply or internal note |
| GET | `/tickets/{ticket}/activities` | Staff | Audit trail |

### Categories

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/categories` | Authenticated | List categories and ticket counts |
| POST | `/categories` | Admin | Create |
| PATCH | `/categories/{category}` | Admin | Update |
| DELETE | `/categories/{category}` | Admin | Delete (tickets become uncategorised) |

### Users

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/users` | Staff | List users; agents see active staff only |
| POST | `/users` | Admin | Create a user |
| PATCH | `/users/{user}` | Admin | Update role, status or password |

### SLA policies

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/sla-policies` | Staff | List policies |
| PATCH | `/sla-policies/{slaPolicy}` | Admin | Update targets for a priority |

---

## Authentication endpoints

### Register

`POST /auth/register` — public. New accounts always receive the `requester` role.

```bash
curl -X POST http://localhost:8000/api/v1/auth/register \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "New Customer",
    "email": "customer@example.com",
    "password": "Password123!",
    "password_confirmation": "Password123!"
  }'
```

Response `201 Created`:

```json
{
  "data": {
    "token": "4|fictitious-example-token-not-a-real-credential",
    "token_type": "Bearer",
    "user": {
      "id": 8,
      "name": "New Customer",
      "email": "customer@example.com",
      "role": "requester",
      "role_label": "Requester",
      "is_active": true,
      "created_at": "2026-12-07T10:00:00+00:00"
    }
  }
}
```

### Login

`POST /auth/login` — public. Returns `422` with an `email` error for invalid
credentials or a deactivated account. Login is rate limited to 5 attempts per
minute per email/IP combination.

```bash
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{"email":"agent@helpdesk.test","password":"Password123!","device_name":"web"}'
```

### Current user

`GET /auth/me`

```bash
curl http://localhost:8000/api/v1/auth/me \
  -H "Authorization: Bearer $TOKEN" \
  -H "Accept: application/json"
```

```json
{
  "data": {
    "id": 2,
    "name": "Maya Chen",
    "email": "agent@helpdesk.test",
    "role": "agent",
    "role_label": "Support Agent",
    "is_active": true,
    "created_at": "2026-12-07T09:00:00+00:00"
  }
}
```

### Logout

`POST /auth/logout` — revokes the token used for the request. Returns
`204 No Content`.

```bash
curl -X POST http://localhost:8000/api/v1/auth/logout \
  -H "Authorization: Bearer $TOKEN" \
  -H "Accept: application/json"
```

---

## Meta

`GET /meta` returns the labels and the exact transition matrix the backend
enforces, so clients do not hardcode workflow rules.

```json
{
  "data": {
    "roles": [
      { "value": "admin", "label": "Administrator" },
      { "value": "agent", "label": "Support Agent" },
      { "value": "requester", "label": "Requester" }
    ],
    "statuses": [
      {
        "value": "open",
        "label": "Open",
        "staff_transitions": ["in_progress", "pending", "resolved"],
        "requester_transitions": []
      },
      {
        "value": "resolved",
        "label": "Resolved",
        "staff_transitions": ["closed", "open"],
        "requester_transitions": ["closed", "open"]
      }
    ],
    "priorities": [
      { "value": "low", "label": "Low" },
      { "value": "medium", "label": "Medium" },
      { "value": "high", "label": "High" },
      { "value": "urgent", "label": "Urgent" }
    ],
    "sla_statuses": [
      { "value": "on_track", "label": "On track" },
      { "value": "at_risk", "label": "At risk" },
      { "value": "breached", "label": "Breached" },
      { "value": "met", "label": "Met" }
    ]
  }
}
```

---

## Dashboard

`GET /dashboard/summary` — requesters receive metrics scoped to their own
tickets; agents and administrators receive organisation-wide metrics. All
figures are computed from the database.

```json
{
  "data": {
    "summary": {
      "total_tickets": 28,
      "open_tickets": 12,
      "unassigned_tickets": 1,
      "sla_at_risk": 3,
      "sla_breached": 1,
      "resolved_last_30_days": 16,
      "sla_compliance_rate": 75,
      "avg_first_response_minutes": 179.4,
      "avg_resolution_hours": 20.1,
      "my_assigned_open": 0
    },
    "by_status": [
      { "status": "open", "label": "Open", "count": 2 },
      { "status": "in_progress", "label": "In progress", "count": 9 },
      { "status": "pending", "label": "Pending", "count": 1 },
      { "status": "resolved", "label": "Resolved", "count": 10 },
      { "status": "closed", "label": "Closed", "count": 6 }
    ],
    "active_by_priority": [
      { "priority": "low", "label": "Low", "count": 4 },
      { "priority": "medium", "label": "Medium", "count": 3 },
      { "priority": "high", "label": "High", "count": 4 },
      { "priority": "urgent", "label": "Urgent", "count": 1 }
    ],
    "volume": [
      { "date": "2026-11-24", "created": 2, "resolved": 1 },
      { "date": "2026-11-25", "created": 3, "resolved": 2 }
    ],
    "recent_tickets": []
  }
}
```

`volume` always contains 14 entries (oldest to newest). `sla_compliance_rate`,
`avg_first_response_minutes` and `avg_resolution_hours` may be `null` when no
data exists.

---

## Tickets

### List tickets

`GET /tickets`

Query parameters:

| Parameter | Type | Notes |
| --- | --- | --- |
| `status[]` | array | `open`, `in_progress`, `pending`, `resolved`, `closed` |
| `priority[]` | array | `low`, `medium`, `high`, `urgent` |
| `sla_status` | string | Stored resolution SLA state |
| `assignee_id` | integer | Filter by agent |
| `requester_id` | integer | Requesters are still scoped to themselves |
| `category_id` | integer | Filter by category |
| `unassigned` | boolean | `1` for unassigned only |
| `search` | string | Matches reference or subject (max 120) |
| `sort` | string | `created_at`, `updated_at`, `priority`, `resolution_due_at`, `reference` |
| `direction` | string | `asc` or `desc` |
| `page` | integer | Default 1 |
| `per_page` | integer | 5–100, default 15 |

```bash
curl -G http://localhost:8000/api/v1/tickets \
  -H "Authorization: Bearer $TOKEN" \
  -H "Accept: application/json" \
  --data-urlencode "status[]=in_progress" \
  --data-urlencode "priority[]=high" \
  --data-urlencode "sort=created_at" \
  --data-urlencode "direction=desc"
```

Response `200 OK`:

```json
{
  "data": [
    {
      "id": 14,
      "reference": "TKT-000014",
      "subject": "Laptop will not charge after the latest update",
      "status": "in_progress",
      "priority": "urgent",
      "requester": {
        "id": 5,
        "name": "Noah Williams",
        "email": "requester@helpdesk.test",
        "role": "requester",
        "role_label": "Requester",
        "is_active": true,
        "created_at": "2026-12-07T09:00:00+00:00"
      },
      "assignee": {
        "id": 3,
        "name": "Liam Patel",
        "email": "agent2@helpdesk.test",
        "role": "agent",
        "role_label": "Support Agent",
        "is_active": true,
        "created_at": "2026-12-07T09:00:00+00:00"
      },
      "category": {
        "id": 1,
        "name": "Hardware",
        "slug": "hardware",
        "description": "Laptops, peripherals, printers and physical devices.",
        "created_at": "2026-12-07T09:00:00+00:00"
      },
      "sla": {
        "status": "at_risk",
        "response_status": "met",
        "response_due_at": "2026-12-07T10:30:00+00:00",
        "resolution_due_at": "2026-12-07T14:00:00+00:00",
        "response_remaining_minutes": 30,
        "resolution_remaining_minutes": 240,
        "resolution_target_minutes": 240,
        "response_target_minutes": 30
      },
      "first_responded_at": "2026-12-07T09:20:00+00:00",
      "resolved_at": null,
      "closed_at": null,
      "created_at": "2026-12-07T10:00:00+00:00",
      "updated_at": "2026-12-07T10:05:00+00:00"
    }
  ],
  "links": {
    "first": "http://localhost:8000/api/v1/tickets?page=1",
    "last": "http://localhost:8000/api/v1/tickets?page=2",
    "prev": null,
    "next": "http://localhost:8000/api/v1/tickets?page=2"
  },
  "meta": {
    "current_page": 1,
    "from": 1,
    "last_page": 2,
    "per_page": 15,
    "to": 15,
    "total": 28
  }
}
```

The `sla` object is computed live:

- `status` — resolution SLA state.
- `response_status` — whether the first public staff reply met its target.
- `*_remaining_minutes` — negative when overdue; for resolved tickets,
  resolution remaining is measured at the resolution moment.
- `*_target_minutes` — the policy window in calendar minutes.

### Create a ticket

`POST /tickets`

Requesters create tickets for themselves and may not send `assignee_id` or
`requester_id`. Staff may set both (assignee must be an active agent or admin).

```bash
curl -X POST http://localhost:8000/api/v1/tickets \
  -H "Authorization: Bearer $TOKEN" \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{
    "subject": "VPN disconnects every few minutes",
    "description": "The VPN drops every 5-10 minutes when working from home.",
    "priority": "high",
    "category_id": 3
  }'
```

Response `201 Created` includes the generated reference and SLA deadlines:

```json
{
  "data": {
    "id": 29,
    "reference": "TKT-000029",
    "subject": "VPN disconnects every few minutes",
    "description": "The VPN drops every 5-10 minutes when working from home.",
    "status": "open",
    "priority": "high",
    "requester": {
      "id": 5,
      "name": "Noah Williams",
      "email": "requester@helpdesk.test",
      "role": "requester",
      "role_label": "Requester",
      "is_active": true,
      "created_at": "2026-12-07T09:00:00+00:00"
    },
    "assignee": null,
    "category": {
      "id": 3,
      "name": "Network & Access",
      "slug": "network-access",
      "description": "VPN, Wi-Fi, connectivity and account access.",
      "created_at": "2026-12-07T09:00:00+00:00"
    },
    "sla": {
      "status": "on_track",
      "response_status": "on_track",
      "response_due_at": "2026-12-07T11:00:00+00:00",
      "resolution_due_at": "2026-12-07T18:00:00+00:00",
      "response_remaining_minutes": 60,
      "resolution_remaining_minutes": 480,
      "resolution_target_minutes": 480,
      "response_target_minutes": 60
    },
    "first_responded_at": null,
    "resolved_at": null,
    "closed_at": null,
    "created_at": "2026-12-07T10:00:00+00:00",
    "updated_at": "2026-12-07T10:00:00+00:00",
    "comments_count": 0,
    "activities_count": 1
  }
}
```

### Get a ticket

`GET /tickets/{ticket}` — `{ticket}` is the integer ID, not the reference.
Returns the same shape as above and includes `description`,
`comments_count` and `activities_count`.

### Update a ticket

`PATCH /tickets/{ticket}` — staff only. All fields are optional: `subject`,
`description`, `priority`, `category_id`, `assignee_id`. Changing priority
recalculates SLA deadlines from the ticket creation time and records an
activity.

```bash
curl -X PATCH http://localhost:8000/api/v1/tickets/29 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{"priority":"urgent","assignee_id":3}'
```

Requesters receive `403 Forbidden` on this endpoint.

### Assign a ticket

`POST /tickets/{ticket}/assign` — staff only.

```json
{ "assignee_id": 3 }
```

Send `{"assignee_id": null}` to unassign. The assignee must be an active agent
or administrator.

### Transition a ticket

`POST /tickets/{ticket}/transition`

```json
{ "status": "in_progress" }
```

Allowed staff transitions:

| From | To |
| --- | --- |
| `open` | `in_progress`, `pending`, `resolved` |
| `in_progress` | `pending`, `resolved`, `open` |
| `pending` | `in_progress`, `resolved`, `open` |
| `resolved` | `closed`, `open` |
| `closed` | `open` |

Requesters may only use `resolved → closed`, `resolved → open` and
`closed → open` on their own tickets. Invalid transitions return `422`:

```json
{
  "message": "A ticket in \"Open\" status cannot be moved to \"Closed\" by this user.",
  "errors": {
    "status": [
      "A ticket in \"Open\" status cannot be moved to \"Closed\" by this user."
    ]
  }
}
```

Resolving sets `resolved_at`; closing sets `closed_at`; reopening clears both.
A reopened ticket keeps its original SLA deadlines, so it may immediately show
as breached.

### Delete a ticket

`DELETE /tickets/{ticket}` — administrators only. Deletes comments and activity
entries with the ticket. Returns `204 No Content`.

### Comments

`GET /tickets/{ticket}/comments` returns comments oldest first. Requesters only
receive public replies; staff receive internal notes as well.

```json
{
  "data": [
    {
      "id": 1,
      "body": "I can reproduce the issue on my side. I am checking whether a recent change is responsible.",
      "is_internal": false,
      "user": {
        "id": 3,
        "name": "Liam Patel",
        "email": "agent2@helpdesk.test",
        "role": "agent",
        "role_label": "Support Agent",
        "is_active": true,
        "created_at": "2026-12-07T09:00:00+00:00"
      },
      "created_at": "2026-12-07T10:15:00+00:00",
      "updated_at": "2026-12-07T10:15:00+00:00"
    }
  ]
}
```

`POST /tickets/{ticket}/comments`

```json
{
  "body": "I am investigating this now and will update you shortly.",
  "is_internal": false
}
```

- Only staff may set `is_internal: true`; requesters receive `422`.
- The first public staff comment sets `first_responded_at` and can satisfy the
  response SLA.
- Internal notes never count as a first response and are hidden from requesters.
- Requesters cannot add comments to closed tickets.
- Response: `201 Created` with the comment object inside `data`.

### Activity trail

`GET /tickets/{ticket}/activities` — staff only, newest first. Actions include
`created`, `assigned`, `unassigned`, `priority_changed`, `status_changed`,
`updated` and `commented`.

```json
{
  "data": [
    {
      "id": 3,
      "action": "status_changed",
      "description": "Status changed from Open to In progress",
      "meta": { "from": "open", "to": "in_progress" },
      "user": {
        "id": 2,
        "name": "Maya Chen",
        "email": "agent@helpdesk.test",
        "role": "agent",
        "role_label": "Support Agent",
        "is_active": true,
        "created_at": "2026-12-07T09:00:00+00:00"
      },
      "created_at": "2026-12-07T10:20:00+00:00"
    }
  ]
}
```

---

## Categories

### List categories

`GET /categories` — any authenticated user. Includes `tickets_count`.

```json
{
  "data": [
    {
      "id": 1,
      "name": "Hardware",
      "slug": "hardware",
      "description": "Laptops, peripherals, printers and physical devices.",
      "tickets_count": 7,
      "created_at": "2026-12-07T09:00:00+00:00"
    }
  ]
}
```

### Create a category

`POST /categories` — admin.

```bash
curl -X POST http://localhost:8000/api/v1/categories \
  -H "Authorization: Bearer $TOKEN" \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{"name":"Workplace","description":"Facilities and workplace requests."}'
```

The slug is generated from the name (`workplace`). Response: `201 Created`.

### Update a category

`PATCH /categories/{category}` — admin. Accepts `name` and `description`.
Names are unique; duplicate names return `422`.

### Delete a category

`DELETE /categories/{category}` — admin. Returns `204 No Content`. Existing
tickets are kept and their `category` becomes `null` (the foreign key uses
`nullOnDelete`).

---

## Users

### List users

`GET /users` — staff.

| Parameter | Notes |
| --- | --- |
| `role` | `admin`, `agent`, `requester` |
| `is_active` | boolean |
| `search` | Matches name or email |
| `per_page` | 5–100, default 20 |

Agents always receive only active staff (administrators and agents) and cannot
use this endpoint to enumerate requesters. Administrators receive all users.

```json
{
  "data": [
    {
      "id": 2,
      "name": "Maya Chen",
      "email": "agent@helpdesk.test",
      "role": "agent",
      "role_label": "Support Agent",
      "is_active": true,
      "created_at": "2026-12-07T09:00:00+00:00"
    }
  ],
  "links": { "first": "...", "last": "...", "prev": null, "next": null },
  "meta": {
    "current_page": 1,
    "from": 1,
    "last_page": 1,
    "per_page": 20,
    "to": 2,
    "total": 2
  }
}
```

### Create a user

`POST /users` — admin.

```json
{
  "name": "New Agent",
  "email": "new.agent@example.com",
  "password": "Password123!",
  "password_confirmation": "Password123!",
  "role": "agent",
  "is_active": true
}
```

Passwords require at least 8 characters with upper case, lower case and a
number. Response: `201 Created`.

### Update a user

`PATCH /users/{user}` — admin. All fields are optional: `name`, `email`,
`password`, `password_confirmation`, `role`, `is_active`.

Administrators cannot deactivate their own account or remove their own admin
role; both attempts return `422` with an explanatory validation error.

---

## SLA policies

### List policies

`GET /sla-policies` — staff.

```json
{
  "data": [
    {
      "id": 1,
      "priority": "urgent",
      "response_minutes": 30,
      "resolution_minutes": 240,
      "is_active": true,
      "updated_at": "2026-12-07T09:00:00+00:00"
    }
  ]
}
```

### Update a policy

`PATCH /sla-policies/{slaPolicy}` — admin. Both targets are required and
measured in calendar minutes (1–43,200). Resolution must be greater than or
equal to response.

```bash
curl -X PATCH http://localhost:8000/api/v1/sla-policies/1 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{"response_minutes":30,"resolution_minutes":240,"is_active":true}'
```

Saving recalculates deadlines for every unresolved ticket of that priority.
Setting `is_active` to `false` removes SLA targets for newly created tickets of
that priority; existing unresolved tickets are recalculated without an SLA.

---

## Rate limits

- General API: 120 requests per minute per user (or IP when unauthenticated).
- Login and registration: 5 requests per minute per email/IP combination.

`429 Too Many Requests` includes a `Retry-After` header.

## Versioning and compatibility

The current version is `v1`. Breaking changes will be introduced under a new
path (`/api/v2`). Additive fields and new endpoints may appear in `v1` without a
version bump.
