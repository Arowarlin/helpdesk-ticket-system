# Demo Guide

**Status:** local/demo only. Do not expose to the public until the candidate version is approved and deployed with the security checklist.

---

## 1. Demo accounts

Created by `DemoDataSeeder` when `APP_ENV` is not `production`:

| Role | Email | Password |
|---|---|---|
| Administrator | `admin@helpdesk.test` | `Password123!` |
| Support agent | `agent@helpdesk.test` | `Password123!` |
| Requester | `requester@helpdesk.test` | `Password123!` |

> The administrator demo button is **hidden by default**. Set `VITE_DEMO_ALLOW_ADMIN=true` only for local development. For a public demo, keep it false and use only the agent/requester buttons.

**For a public demo, change these passwords** via `DEMO_SEED_PASSWORD` and document them only in the private demo handout.

---

## 2. What the demo shows

- Dashboard with SLA/queue metrics.
- Ticket list with filters, search, priority, status, SLA state.
- Ticket creation as staff or requester.
- Workflow transitions (start, pending, resolve, close, reopen).
- Public replies and internal notes.
- Activity/audit timeline.
- Admin: users, categories, SLA policies.

All data is fictional. No real customer information is used.

---

## 3. Local run without Docker

### Backend

```bash
cd backend
cp .env.example .env
php artisan key:generate
# Configure SQLite or MySQL in .env
php artisan migrate:fresh --seed
php artisan serve --host=127.0.0.1 --port=8000
```

### Frontend

```bash
cd frontend
cp .env.example .env
npm ci
npm run dev -- --host localhost --port 5173
```

Open http://localhost:5173.

---

## 4. Local run with Docker

See `docs/DEPLOYMENT.md`. Requires Docker; not installed on the current host.

```bash
cp .env.docker.example .env
# set APP_KEY
docker compose up --build
```

---

## 5. Demo script (2–3 minutes)

1. Sign in as **Administrator**.
2. Show dashboard: open/at-risk/breached, volume, queue.
3. Open Tickets → filter by priority/status.
4. Create a ticket with a clear subject and high priority.
5. Show SLA meter and status.
6. Click **Start working**.
7. Add a public reply; add an internal note (staff-only).
8. Show activity timeline.
9. Sign in as **Requester**; show they only see their own tickets and cannot access admin.
10. Close with: “Laravel API + React SPA + RBAC + SLA + 70 tests + CI.”

---

## 6. Demo limitations

- No email ingestion.
- No multi-tenant mode.
- No file attachments in comments (upload support exists for other assets).
- No payment/billing.
- Token stored in localStorage (see security audit).
- Single-tenant only.
