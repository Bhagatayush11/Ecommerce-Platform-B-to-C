# Ecommerce backend

## Tests

Install dependencies with `npm install`, then run:

- `npm test` for the Auth and Users unit and API suites.
- `npm run test:watch` while developing.
- `npm run test:coverage` for a V8 coverage report.
- `npm run typecheck:test` to typecheck the source and tests.

Auth and Users service unit tests use mocked repositories and do not connect to
MySQL. Supertest API tests use the real Express app and run only when
`TEST_DATABASE_URL` is configured.

For API tests, configure `TEST_DATABASE_URL` in `.env` using the existing
`.env.example` as the template. Point it to a separate MySQL database whose
name ends in `_test` or `-test`. Create that database, then apply the existing
Prisma migrations to it before running API tests. The `prisma:deploy` script
uses `DATABASE_URL`, so temporarily point that variable at `TEST_DATABASE_URL`
for migration deployment; never run it with the development database URL.
The test runner itself never runs migrations, and the API test database guard
rejects non-MySQL URLs, database names without a test suffix, and a URL
matching the configured development `DATABASE_URL`. API tests clean up only
the users created by those tests.

Never point `TEST_DATABASE_URL` at a development or production database.

Swagger UI is available at `/api-docs` and the raw OpenAPI document at
`/api-docs.json` when the backend is running.

Application logs are written to stdout. Development logs are pretty-printed;
production logs are structured JSON. Set `LOG_LEVEL` to a Pino level (`fatal`,
`error`, `warn`, `info`, `debug`, or `trace`) to change verbosity.

Environment values are loaded and validated centrally by `src/config/env.ts`.
`NODE_ENV` defaults to `development`; `PORT`, Redis port, and JWT TTLs default
to `3000`, `6379`, `900`, and `30` respectively. `DATABASE_URL` is required
outside tests, while `TEST_DATABASE_URL` is optional and is accepted only for
an isolated MySQL database ending in `_test` or `-test`.
