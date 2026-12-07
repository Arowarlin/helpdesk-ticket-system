# Contributing to Helpdesk Ticket System

Thank you for considering a contribution. This project aims to stay easy to run,
secure by default and straightforward to review.

By participating, you agree to the [Code of Conduct](CODE_OF_CONDUCT.md) and the
security rules in [SECURITY.md](SECURITY.md). Never include real credentials,
customer data, database dumps or `.env` contents in an issue, commit or pull
request.

## Ways to contribute

- Report reproducible bugs with the bug issue template.
- Propose features or improvements with the feature request template.
- Improve documentation, tests or accessibility.
- Submit a pull request for an open issue or a clearly described change.

For security vulnerabilities, **do not open a public issue**. Follow
[SECURITY.md](SECURITY.md).

## Development setup

The complete installation guide is in the [README](README.md#installation).
Short version:

```bash
# Backend
cd backend
cp .env.example .env
composer install
php artisan key:generate
php artisan migrate --seed
php artisan serve

# Frontend (second terminal)
cd frontend
cp .env.example .env
npm ci
npm run dev
```

Requirements: PHP 8.2+, Composer 2, Node.js 22.12+ (or 20.19+) and MySQL 8 or
SQLite. On Windows, use `Copy-Item .env.example .env` instead of `cp`.

## Branching

`main` is the stable branch. Create a focused branch for every change:

| Prefix | Use |
| --- | --- |
| `feature/` | New user-facing capability |
| `fix/` | Bug fix |
| `docs/` | Documentation only |
| `test/` | Test-only changes |
| `chore/` | Tooling, dependencies or maintenance |
| `refactor/` | Behaviour-preserving restructuring |

Examples: `feature/sla-business-hours`, `fix/ticket-status-transitions`,
`docs/api-authentication`.

Keep branches small and rebase on `main` before opening a pull request.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/). Write the
subject in the imperative mood and keep it under ~72 characters.

```text
feat: implement ticket management API
feat: add SLA monitoring
fix: correct ticket status transitions
test: add ticket authorization tests
docs: improve installation guide
chore: pin frontend tool versions
```

Use the body to explain **why** and note breaking changes. Reference issues with
`Closes #123` when appropriate.

## Code standards

### Backend

- Follow Laravel conventions and PSR-12; run `vendor/bin/pint`.
- Keep controllers thin. Put multi-step domain logic in services.
- Add a form request for new input and a policy or explicit authorization check
  for new actions.
- Query scoping is mandatory: requesters must never be able to list or read
  another requester's tickets.
- Update migrations, factories, seeders and tests together.
- Do not edit an existing migration that has shipped; add a new one.

### Frontend

- TypeScript strict mode is enforced; avoid `any`.
- Reuse the components in `src/components/ui` before adding new primitives.
- Use TanStack Query for server state and invalidate affected queries after
  mutations.
- Keep workflow logic server-driven (`GET /meta`); the UI must not invent
  transitions.
- Check responsive behaviour at mobile and desktop widths.
- Run `npm run lint`, `npm run typecheck` and `npm test`.

### API compatibility

- Preserve `/api/v1` compatibility. Additive fields are fine; breaking changes
  require a new version path and documentation.
- Update `backend/public/docs/openapi.yaml` and `docs/API.md` for every endpoint
  or payload change.
- Add request/response examples that match the implementation.

## Tests

Every behaviour change needs a test. Before opening a pull request:

```bash
cd backend
vendor/bin/pint --test
php artisan test

cd ../frontend
npm run lint
npm run typecheck
npm test
npm run build
```

CI runs the same checks. A pull request with failing checks will not be merged.

## Pull requests

1. Fork the repository and create a branch from `main`.
2. Make the change, including tests and documentation.
3. Verify the diff contains no secrets, `.env` files, database dumps, logs or
   generated dependencies.
4. Open a pull request using the template. Describe the problem, the solution
   and how you tested it.
5. Link related issues and include screenshots for UI changes.
6. Respond to review feedback with additional commits; avoid force-pushing over
   review history unless asked.

Maintainers may request changes for security, compatibility or maintainability
reasons. Approved changes are squash-merged with a conventional commit title.

## Reporting bugs

Include:

- What you expected and what happened.
- Exact steps to reproduce.
- Environment details (OS, PHP, Node, database versions).
- Relevant logs **with secrets removed**.
- A minimal reproduction if possible.

Do not attach a production database or real ticket content. Use the demo seeder
to build a safe reproduction.

## Feature requests

Explain the problem first, then the proposed solution and alternatives. Notes on
how the change fits the current roadmap are welcome. Features documented in the
roadmap are not implemented until they appear in a release.

## License

By contributing, you agree that your contributions are licensed under the
project's [MIT License](LICENSE) and that you have the right to submit them.
Third-party code or assets must include their license and attribution.
