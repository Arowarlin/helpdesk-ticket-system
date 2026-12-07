# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 1.x (current `main`) | ✅ Security fixes |
| Earlier snapshots / forks | ❌ |

This is a self-hosted application. The supported version is the latest code on
`main` and tagged 1.x releases.

## Reporting a vulnerability

**Please do not open a public GitHub issue for security vulnerabilities.**

Use GitHub's private vulnerability reporting:

1. Open the repository's **Security** tab.
2. Select **Report a vulnerability**.
3. Describe the issue, affected endpoints or files, reproduction steps and
   impact.

If private reporting is unavailable, open a minimal public issue asking the
maintainers for a private contact channel. Do not include vulnerability details,
proof-of-concept code or affected data in that public issue.

Include when possible:

- Affected version or commit.
- Preconditions (role, token, configuration).
- Step-by-step reproduction.
- Expected and actual behaviour.
- Suggested fix or mitigation.
- Whether you are willing to be credited.

Never include real credentials, personal data, production database dumps or
third-party data. Use the demo seed and fictitious records.

## Response process

| Stage | Target |
| --- | --- |
| Acknowledgment | Within 72 hours |
| Initial assessment and severity | Within 7 days |
| Fix or mitigation plan | Depends on severity and complexity |
| Coordinated disclosure | By agreement, normally within 90 days |

These are best-effort targets for a community project, not a commercial SLA.
We will keep you informed of progress and credit you in the advisory if you
wish.

## Scope

In scope:

- Authentication and token handling.
- Authorization failures, including insecure direct object references (a
  requester reading or modifying another requester's ticket).
- SQL injection, command injection, unsafe deserialization.
- Cross-site scripting (XSS) in rendered ticket content or admin screens.
- Cross-site request forgery.
- Sensitive data exposure in API responses.
- Business-logic bypasses of SLA rules or workflow transitions.
- Rate-limit bypasses on authentication.
- Server-side request forgery (SSRF) if a new integration introduces it.
- Dependency vulnerabilities with a realistic exploit path.

Out of scope:

- Reports that only state "missing security headers" without a concrete impact.
- Demo credentials documented in the README or demo data.
- Denial of service from extremely large traffic volumes without a specific
  bypass.
- Social engineering of maintainers or users.
- Vulnerabilities in third-party services not controlled by this project.
- Automated scanner output without a reproducible finding.

## Known design decisions

- Access tokens are stored in browser `localStorage`. This makes XSS impact high,
  so output encoding and dependency hygiene are treated as security controls.
  Moving to httpOnly cookies would require CSRF protection and a same-site
  deployment; it is not implemented in this release.
- Sanctum tokens do not expire by default. Operators may add expiration in
  `config/sanctum.php` if their policy requires it.
- SLA targets use calendar minutes and do not model business hours.
- The demo seeder creates accounts with a documented password only in
  non-production environments. Never run it in production.

## Secrets and repository hygiene

- `.env` files, database files, logs, `vendor/`, `node_modules/` and build output
  are excluded from Git.
- The repository contains no real credentials, API keys or production data.
- If you believe a secret was committed, report it privately immediately. Do not
  copy the secret into the report; identify the file and commit instead.
- Rotate any exposed credential before the fix is published.

## Dependency updates

Dependabot or manual dependency reviews are welcome. Security updates should be
accompanied by tests and a changelog note when user-visible. Run:

```bash
cd backend && composer audit
cd ../frontend && npm audit --omit=dev
```
