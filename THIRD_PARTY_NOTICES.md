# Third-Party Notices

This project is MIT licensed (see `LICENSE`), but it distributes or depends on
third-party software under its own licenses.

## Bundled assets

### Swagger UI

The repository bundles the Swagger UI distribution for offline API
documentation:

- Version: 5.36.0 (`swagger-ui-dist`)
- Location: `backend/public/docs/swagger-ui/`
- Files: `swagger-ui-bundle.js`, `swagger-ui.css`, license and notice files
- License: Apache License 2.0
- Upstream: <https://github.com/swagger-api/swagger-ui>

The original `LICENSE`, `NOTICE` and bundle license text are included in that
directory. Swagger UI is served as-is and is not modified.

## Runtime dependencies

Backend dependencies are listed in `backend/composer.lock` (Laravel, Sanctum and
supporting libraries, primarily MIT). Frontend dependencies are listed in
`frontend/package-lock.json` (React, React Router, TanStack Query, Recharts,
Tailwind CSS, Lucide and others, primarily MIT or Apache-2.0). Each dependency
retains its own license.

## Development tools

PHPUnit, Laravel Pint, ESLint, TypeScript, Vite, Vitest and Redocly CLI are
development-only tools and are not distributed as part of the application
bundle except where their build output is explicitly included.

If you redistribute this project, keep the applicable license and notice files
with the third-party components.
