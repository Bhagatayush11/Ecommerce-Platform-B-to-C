# Ecommerce Platform (B2C)

The Express, TypeScript, and Prisma API is in [`ecommerce-backend/`](./ecommerce-backend/).

## Run locally

Requires Node.js, npm, and Docker Desktop (or a local MySQL/Redis setup).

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
npm run prisma:generate
npm run prisma:deploy
npm run dev
```

Ensure `DATABASE_URL` points to your local development database before running
the migration command.

Redis caching is optional. Set `REDIS_URL` in `.env` to enable it. When the API
runs on your host and Redis runs through Docker Compose, use
`redis://127.0.0.1:<REDIS_PORT>`; the client uses `REDIS_PASSWORD` for
authentication when configured. For an API running in the Compose network, use
the Redis service hostname `redis` instead of `127.0.0.1`. If Redis is
unavailable, cache operations are bypassed and MySQL remains the source of
truth.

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
