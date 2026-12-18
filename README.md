# Ecommerce Platform (B2C)

The React, TypeScript, and Vite frontend is in
[`ecommerce-frontend/`](./ecommerce-frontend/). The Express, TypeScript, and
Prisma API is in [`ecommerce-backend/`](./ecommerce-backend/).

## Run locally

Requires Node.js, npm, and Docker Desktop (or a local MySQL/Redis setup).

### Backend (Terminal 1)

In PowerShell:

```powershell
cd ecommerce-backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Set `PORT`, `DATABASE_URL`, and a `JWT_ACCESS_SECRET` of at least 32 characters
in `.env`. Keep this file local; do not commit credentials.

```powershell
npm install
docker compose up -d mysql redis
docker compose ps
npm run prisma:generate
npm run prisma:deploy
npx prisma db seed
npm run dev
```

Ensure `DATABASE_URL` points to your local development database before running
the migration command. Wait until MySQL is healthy before applying migrations.
The seed command adds sample categories and products for the storefront. Keep
this terminal open while using the application.

Redis caching is optional. Set `REDIS_URL` in `.env` to enable it. When the API
runs on your host and Redis runs through Docker Compose, use
`redis://127.0.0.1:<REDIS_PORT>`; the client uses `REDIS_PASSWORD` for
authentication when configured. For an API running in the Compose network, use
the Redis service hostname `redis` instead of `127.0.0.1`. If Redis is
unavailable, cache operations are bypassed and MySQL remains the source of
truth.

### Frontend (Terminal 2)

Start this in a second PowerShell terminal from the repository root. The
backend must already be running:

```powershell
cd ecommerce-frontend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm install
npm run dev
```

Open the URL printed by Vite (usually `http://localhost:5173`). In development,
the frontend sends `/api` requests through Vite's proxy to
`http://localhost:3000`. If the backend uses another port, set
`BACKEND_ORIGIN=http://localhost:<PORT>` in `ecommerce-frontend/.env` and
restart Vite. Keep backend secrets only in the backend `.env`; do not put them
in frontend variables.

An administrator account is required to use admin management features. See
the [backend README](./ecommerce-backend/README.md#admin-bootstrap) for
instructions to configure and bootstrap one.

## Swagger

Open `http://localhost:<PORT>/api-docs` for the interactive API documentation,
or `http://localhost:<PORT>/api-docs.json` for the OpenAPI document. Replace
`<PORT>` with the value configured in `.env`.

Registration and login are public. To try authenticated Users endpoints,
register or log in, select **Authorize**, and enter the returned access token.
Swagger UI adds the `Bearer` prefix for you.

## Tests

Run `npm test` from `ecommerce-backend`. See the
[backend README](./ecommerce-backend/README.md) for isolated API test database
setup and other test commands.
