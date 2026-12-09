# Security Audit — Helpdesk Ticket System

**Date:** 8 December 2026  
**Scope:** local repository `helpdesk-ticket-system`, Laravel API + React SPA, dependencies, authentication, authorization, configuration, and demo readiness.  
**Method:** code review, configuration review, test execution, dependency audits (`composer audit`, `npm audit`), route inspection, and secret scan of tracked files.  
**Not performed:** penetration test, production infrastructure review, load test, or third-party security assessment.

---

## 1. Executive summary

The application has a solid security baseline for a portfolio project: RBAC is enforced server-side, policies and validation are present, passwords are hashed, rate limits are configured, audit logs exist, and dependencies have no known vulnerabilities at audit time.

The main risks are **deployment/demo risks**, not code-injection risks:

1. **Bearer token stored in `localStorage`** — XSS could steal it.
2. **Public demo admin account** — an exposed admin can delete data and manage users.
3. **Default demo password** — `Password123!` is documented in the UI.
4. **No HTTPS/security headers in the app** — must be enforced by the host/proxy.
5. **No backup/restore process** — unacceptable for a public demo with real users.

Nothing was deployed or made public during this audit.

---

## 2. Positive controls verified

| Control | Evidence |
|---|---|
| Server-side RBAC | Policies, role middleware, feature tests for requester/agent/admin isolation |
| Input validation | FormRequests + Zod on the frontend |
| Password hashing | Laravel `hashed` cast / bcrypt |
| Password policy | Minimum 8, mixed case, numbers |
| Login rate limit | 5 requests/minute per email+IP |
| API rate limit | 120 requests/minute per user/IP |
| Token hashing | Sanctum stores hashed personal access tokens |
| Token expiry | Set to 7 days by default (`SANCTUM_EXPIRATION_MINUTES=10080`) |
| CORS restricted | Configurable allowlist, credentials disabled |
| SQL safety | Eloquent/query builder; static `selectRaw`; sort direction validated by `Rule::in` |
| Mass assignment | Explicit `$fillable` on models |
| Audit trail | Ticket activities recorded with actor/timestamp |
| Secrets | No `.env` tracked; only `.env.example` |
| Dependencies | Composer/npm audits: 0 known vulnerabilities at audit time |
| CI | Backend and frontend tests/build pass |
| Tests | 63 backend + 7 frontend + 5 Playwright E2E |

---

## 3. Findings

### S-01 — Token in localStorage (Medium)

**Evidence:** `frontend/src/auth/storage.ts` stores `helpdesk.token` in `window.localStorage`.  
**Risk:** any XSS or malicious third-party script can read the token and impersonate the user until expiry.  
**Current mitigation:** 7-day expiry (added), React escaping by default, no `dangerouslySetInnerHTML` found in the reviewed pages.  
**Recommended:**
- Shorten expiry (e.g., 24h) for public demo.
- Add a strict CSP at the host (no inline scripts, allow only self and API).
- For production, move to `httpOnly` + `Secure` + `SameSite` cookies with CSRF protection, or keep bearer tokens but store them in memory and use refresh tokens.
- Avoid third-party scripts on the authenticated origin.

### S-02 — Public demo administrator can delete data (Medium)

**Evidence:** `DemoDataSeeder` creates `admin@helpdesk.test`; LoginPage exposes a one-click admin login.  
**Risk:** a public visitor can delete tickets, deactivate users, or change SLA policies.  
**Mitigation added:** the administrator demo button is hidden unless `VITE_DEMO_ALLOW_ADMIN=true`; the default is false. For a public demo, expose only **agent** and **requester** accounts, or use a read-only admin.  
**Recommended:** reset the demo database on a schedule; keep admin credentials private; do not seed production.

### S-03 — Default demo password (Medium)

**Evidence:** `Password123!` is documented in `DEMO_SEED_PASSWORD` and shown in the login UI.  
**Risk:** if the demo is public and the admin account is exposed, anyone can log in.  
**Recommended:** set a unique `DEMO_SEED_PASSWORD` per deployment; hide demo hints in production; never use the default in a public environment.

### S-04 — HTTPS and security headers are host responsibilities (Medium)

**Evidence:** no TLS/header configuration in the app; API returns JSON; frontend is static.  
**Risk:** token interception on HTTP; clickjacking; MIME sniffing; no CSP.  
**Recommended:** enforce HTTPS, HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`, and a CSP at the proxy/host.

### S-05 — No account lockout beyond rate limiting (Low–Medium)

**Evidence:** login limiter is 5/min per email+IP; no progressive lockout or CAPTCHA.  
**Risk:** slow credential stuffing from distributed IPs.  
**Recommended:** exponential backoff, temporary lockout after N failures, alerting; consider MFA for admin.

### S-06 — No email verification (Low)

**Evidence:** registration creates a requester immediately.  
**Risk:** fake accounts/spam in a public deployment.  
**Recommended:** enable email verification if public registration is enabled; otherwise disable self-registration for the demo.

### S-07 — Token prefix empty (Low)

**Evidence:** `SANCTUM_TOKEN_PREFIX=` is empty.  
**Risk:** leaked tokens are harder to detect with secret scanning.  
**Recommended:** set a unique prefix (e.g., `helpdesk_`) in production.

### S-08 — No backup/restore process (High for production)

**Evidence:** no backup configuration in the repo.  
**Risk:** data loss; no recovery from a bad migration or incident.  
**Recommended:** daily database backups, retention, restore test, and documented RPO/RTO.

### S-09 — Debug mode must be disabled (High if misconfigured)

**Evidence:** `APP_DEBUG` defaults to false in `config/app.php`, but `.env.example` uses `APP_DEBUG=true` for local.  
**Risk:** stack traces and secrets leakage if deployed with `APP_DEBUG=true`.  
**Recommended:** deployment checklist must enforce `APP_DEBUG=false` and `APP_ENV=production`.

### S-10 — CORS default is localhost (Medium)

**Evidence:** `CORS_ALLOWED_ORIGINS` defaults to localhost origins.  
**Risk:** if the production frontend origin is not set, the app breaks; if set to `*`, it is unsafe.  
**Recommended:** set exact HTTPS origin(s); never use `*` with credentials.

### S-11 — No content security policy (Medium)

**Evidence:** no CSP meta/header.  
**Risk:** XSS impact is higher.  
**Recommended:** strict CSP at the host; test with the built frontend.

### S-12 — Dependency updates (Low)

**Evidence:** Composer/npm audits clean at audit time.  
**Risk:** future vulnerabilities.  
**Recommended:** enable Dependabot/automated PRs and monthly audits.

---

## 4. Prioritized remediation

### P0 — before any public deployment

- [ ] `APP_ENV=production`, `APP_DEBUG=false`, strong `APP_KEY`.
- [ ] Unique demo password; disable admin demo (`VITE_DEMO_ALLOW_ADMIN=false`).
- [ ] HTTPS + HSTS + security headers.
- [ ] CORS locked to the exact frontend origin.
- [ ] Daily backups + restore test.
- [ ] Demo database reset schedule.
- [ ] No default credentials in public UI.
- [ ] Confirm no `.env`/secrets in the image or repo.

### P1 — first month

- [ ] Move tokens to httpOnly cookies + CSRF, or shorten expiry and add CSP.
- [ ] Login lockout/backoff + alerting.
- [ ] Token prefix + secret scanning.
- [ ] Dependency automation.
- [ ] Admin MFA.

### P2 — later

- [ ] Email verification / disable self-registration.
- [ ] WAF/rate limiting at edge.
- [ ] Security logging/SIEM.
- [ ] External penetration test.

---

## 5. Verification commands

```bash
cd backend
composer audit
php artisan route:list --path=api/v1
php artisan test

cd ../frontend
npm audit --omit=dev
npm run typecheck
npm run lint
npm test
npm run test:e2e
```

---

## 6. Conclusion

The code is not the weak point. The weak points are **token storage, demo exposure, and deployment hardening**. With the P0 checklist and the `VITE_DEMO_ALLOW_ADMIN=false` switch, the helpdesk is suitable for a controlled portfolio demo. It is not yet a production multi-tenant SaaS, and it should not be presented as one.
