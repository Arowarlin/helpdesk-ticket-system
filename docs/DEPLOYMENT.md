# Deployment Guide

**Status:** preparation only. Nothing has been deployed. Costs are estimates and must be verified before purchase.

---

## 1. Recommended demo topology

```text
Browser
  -> HTTPS
  -> Frontend (static build or Node dev server)
  -> Laravel API (PHP 8.2)
  -> MySQL 8
```

For a public portfolio demo, the simplest reliable option is a **single small VPS** running Docker Compose, or a **managed PHP host + managed MySQL**. A free-tier setup is possible but may sleep, reset data, or have tight limits.

---

## 2. Hosting options

| Option | Estimated cost | Pros | Cons | Verdict |
|---|---:|---|---|---|
| **VPS + Docker Compose** (Hetzner/DigitalOcean) | US$5–8/mo | Full control, MySQL + app together, HTTPS via Caddy | You manage OS, backups, updates | **Recommended for demo** |
| Railway | ~US$5–10/mo usage | Easy MySQL + Docker, good DX | Usage-based; can grow | Good alternative |
| Render + managed MySQL | ~US$7–15/mo | Simple deploys, TLS | MySQL is external/managed; free tier sleeps | Good if MySQL available |
| Shared PHP hosting | US$3–10/mo | Cheap, cPanel | No Docker, old PHP, limited queue/scheduler | Acceptable for simple demo |
| Free tier (Render/Railway) | US$0 | No cost | Sleeps, data resets, unreliable for demo | Not recommended for portfolio |

**Do not buy** until the candidate version is approved.

---

## 3. Environment variables

| Variable | Example | Required |
|---|---|---|
| `APP_ENV` | `production` | Yes |
| `APP_DEBUG` | `false` | Yes |
| `APP_KEY` | generated with `php artisan key:generate --show` | Yes |
| `APP_URL` | `https://demo.example.com` | Yes |
| `DB_CONNECTION` | `mysql` | Yes |
| `DB_HOST` | `db` / managed host | Yes |
| `DB_DATABASE` | `helpdesk` | Yes |
| `DB_USERNAME` | `helpdesk` | Yes |
| `DB_PASSWORD` | strong random | Yes |
| `CORS_ALLOWED_ORIGINS` | `https://demo.example.com` | Yes |
| `SANCTUM_EXPIRATION_MINUTES` | `10080` | Recommended |
| `DEMO_FRESH` | `false` in production | Demo only |
| `DEMO_SEED_PASSWORD` | random, not default | Demo only |

**Never** commit `.env`. Use the host's secret manager/environment settings.

---

## 4. Docker Compose (demo)

```bash
cp .env.docker.example .env
# Generate a key:
php backend/artisan key:generate --show
# Paste it into .env as APP_KEY=...
docker compose up --build
```

Open:
- Frontend: http://localhost:5173
- API health: http://localhost:8000/up

**Note:** Docker is not installed on the current Windows host, so this compose file was **not executed** in this audit. It is prepared for a machine with Docker.

---

## 5. Production checklist

- [ ] `APP_DEBUG=false`
- [ ] `APP_ENV=production`
- [ ] Strong `APP_KEY` and DB password.
- [ ] HTTPS/TLS (Caddy/Let's Encrypt or host).
- [ ] CORS restricted to the frontend origin.
- [ ] `SANCTUM_EXPIRATION_MINUTES` set.
- [ ] Demo seeder disabled in production.
- [ ] Demo accounts use non-default passwords; or no demo accounts.
- [ ] Backups daily; restore tested.
- [ ] Logs/monitoring configured.
- [ ] Rate limits reviewed.
- [ ] Security headers at the edge (CSP, HSTS, X-Content-Type-Options, Referrer-Policy).
- [ ] No secrets in repo or images.
- [ ] Migrations run once; no `migrate:fresh` in production.

---

## 6. Demo reset

For a public demo with fictional data:

```bash
php artisan migrate:fresh --seed --force
```

This destroys all data. Only use it on the demo database. Never on production.

---

## 7. Rollback

1. Keep the previous Docker image tag.
2. Keep a database backup before migrations.
3. If deployment fails, stop the new container, restore the previous image, restore DB if needed.
4. Document incident and root cause.

---

## 8. Cost summary (estimate)

| Item | Monthly |
|---|---:|
| VPS | US$5–8 |
| Domain | ~US$1 (annual US$12) |
| Backups | US$0–2 |
| **Total** | **US$6–11/mo** |

No purchase without approval.
