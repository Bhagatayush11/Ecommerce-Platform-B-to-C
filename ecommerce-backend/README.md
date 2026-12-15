# Ecommerce backend

## Tests

Install dependencies with `npm install`, then run:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server with watch mode. |
| `npm run build` | Compile the production build. |
| `npm start` | Start the compiled server. |
| `npm test` | Run unit and API tests. |
| `npm run test:watch` | Run Vitest in watch mode. |
| `npm run test:coverage` | Generate a V8 coverage report. |
| `npm run typecheck:test` | Typecheck source and tests. |
| `npm run prisma:generate` | Generate the Prisma client. |
| `npm run prisma:format` | Format the Prisma schema. |
| `npm run prisma:validate` | Validate the Prisma schema. |
| `npm run prisma:migrate` | Create/apply a development migration. |
| `npm run prisma:deploy` | Apply existing migrations to `DATABASE_URL`. |
| `npm run prisma:studio` | Open Prisma Studio. |
| `npx prisma db seed` | Seed the configured database with roles and permissions. |
| `docker compose up -d mysql redis` | Start local MySQL and Redis containers. |
| `npm run admin:bootstrap` | Provision the single configured admin and grant defined permissions. |

Use the isolated test database instructions below before running API tests or
Prisma migration commands. Do not point migration commands at production data.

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

## Admin bootstrap

Set `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` in the ignored local
`.env` file, then run `npm run admin:bootstrap` against the intended database.
The password must be at least 8 characters. The script creates the account
when the email is missing, or assigns the ADMIN role to the matching account
without changing its password, status, or other role assignments. Re-running
the script for that account is idempotent. If another ADMIN account already
exists, bootstrap fails without creating or changing an account. It grants the
ADMIN role only permissions defined by the application. The script logs the
outcome and user ID only; it never logs the email or password.

The application uses the `USER` and `ADMIN` roles. Successful login, refresh,
and logout messages use the assigned role. The shared login endpoint is
`POST /api/auth/login`.

Existing databases with role records outside `USER` and `ADMIN` require an
explicitly approved, data-preserving role migration before they can satisfy the
two-role requirement. Application changes do not rewrite stored role data.

Swagger UI is available at `/api-docs` and the raw OpenAPI document at
`/api-docs.json` when the backend is running. With the default `PORT=3000`,
these are `http://localhost:3000/api-docs` and
`http://localhost:3000/api-docs.json`; the health endpoint is
`http://localhost:3000/health`.

Pino writes compact, human-readable request summaries to the terminal and
structured JSONL records to `logs/app.log`. Terminal timestamps use the
`Asia/Kolkata` timezone. Set `LOG_LEVEL` to `fatal`, `error`, `warn`, `info`,
`debug`, `trace`, or `silent` to change verbosity. `LOG_FILE_ENABLED` controls
file output and defaults to `true` outside tests and `false` in tests.
`LOG_FILE_PATH` defaults to `logs/app.log`, resolved from the backend project
root, and must point directly into its `logs/` directory. Log files are ignored
by Git; `logs/.gitkeep` keeps the directory in the repository.

The provided Docker Compose file runs only MySQL and Redis. If the API is run
in a container and file logs must survive container replacement, mount the
host directory into the backend project’s `logs/` directory, for example:
`./logs:/app/logs`.

Environment values are loaded and validated centrally by `src/config/env.ts`.
`NODE_ENV` defaults to `development`; `PORT`, Redis port, and JWT TTLs default
to `3000`, `6379`, `900`, and `30` respectively. `DATABASE_URL` is required
outside tests, while `TEST_DATABASE_URL` is optional and is accepted only for
an isolated MySQL database ending in `_test` or `-test`.

The complete variable list and host-machine connection URL formats are in
[`.env.example`](./.env.example). Commands and fixed routes are documented
here rather than exposed as environment variables because they are not runtime
configuration.
