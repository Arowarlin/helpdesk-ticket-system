# End-to-End Tests

**Tool:** Playwright (Chromium)  
**Status:** 5 tests passing locally on 8 December 2026.

---

## 1. What is covered

| Test | Flow |
|---|---|
| Sign in | Administrator demo account → dashboard |
| Create ticket | Tickets → New ticket → subject/description/priority → detail page |
| Workflow + reply | Start working → resolve button visible → public reply visible |
| RBAC | Requester cannot open `/admin/users` and sees no Team link |
| Demo credentials | `admin@helpdesk.test` / `Password123!` works |

---

## 2. How it runs

The config starts two servers automatically:

- Laravel API on `http://localhost:8000`
- Vite dev server on `http://localhost:5173`

`e2e/global-setup.ts` creates a disposable SQLite database at `backend/database/e2e.sqlite`, runs `migrate:fresh --seed`, and then the tests run against fictional demo data.

```bash
cd frontend
npm run test:e2e
```

Interactive:

```bash
npm run test:e2e:ui
```

Artifacts on failure: `frontend/test-results/` (screenshots, video, trace).

---

## 3. CI

`.github/workflows/e2e.yml` runs on pushes/PRs affecting backend/frontend. It:

1. Installs PHP 8.3 + SQLite.
2. Installs Composer and npm dependencies.
3. Installs Chromium with Playwright.
4. Runs `npm run test:e2e`.

---

## 4. Limitations

- Chromium only (no Firefox/WebKit).
- Single worker, shared database; tests are serial.
- No visual regression.
- No load/performance testing.
- No mobile viewport test yet.
- Requires `php` and `npm` on PATH for local runs.
