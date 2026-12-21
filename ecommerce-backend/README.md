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

Login and registration return a short-lived access token and set the rotating
refresh token as an `HttpOnly`, `SameSite=Lax` cookie scoped to `/api/auth`.
The cookie is marked `Secure` in production. Refresh requests rotate the
cookie; logout revokes the token and clears it. Refresh tokens are not returned
in JSON responses.

Existing databases with role records outside `USER` and `ADMIN` require an
explicitly approved, data-preserving role migration before they can satisfy the
two-role requirement. Application changes do not rewrite stored role data.

## Product image uploads (Cloudinary)

Product image files are stored in Cloudinary; image metadata is stored in
MySQL. In the local, ignored `.env` file, set all three Cloudinary values:

```dotenv
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

Get these values from your Cloudinary account dashboard. Configure all three;
the application rejects a partially configured set. Never commit `.env` or
share the API secret. Restart the backend after changing these values.

Start the local services and apply migrations to the intended development
database before testing:

```powershell
docker compose up -d mysql redis
npm run prisma:deploy
npm run dev
```

Run the API from the `ecommerce-backend` directory. Keep it running in this
terminal and use a second terminal for the commands below. Uploads require an
`ADMIN` account with `products:update`; image deletion also requires
`products:delete`. If needed, provision the single configured admin using the
[Admin bootstrap](#admin-bootstrap) instructions.

Log in and list available products in the second PowerShell terminal. Enter
your own admin credentials when prompted; do not put credentials in this
README or share them:

```powershell
$base = 'http://localhost:3000/api'
$email = Read-Host 'Admin email'
$securePassword = Read-Host 'Admin password' -AsSecureString
$password = [System.Net.NetworkCredential]::new('', $securePassword).Password
$body = @{ email = $email; password = $password } | ConvertTo-Json
$login = Invoke-RestMethod -Uri "$base/auth/login" -Method Post `
  -ContentType 'application/json' -Body $body
$token = $login.accessToken
if ([string]::IsNullOrWhiteSpace($token)) {
  throw 'Login returned no access token; check the admin credentials.'
}
$headers = @{ Authorization = "Bearer $token" }
$products = Invoke-RestMethod -Uri "$base/products?limit=20" -Headers $headers
$products.data | Select-Object id, name, status, primaryImage
```

Choose an `ACTIVE` product from the output, then upload a local image no larger
than 5 MiB. Replace the product ID and enter the full path to a JPEG, PNG, or
WebP file when prompted:

```powershell
$productId = 'PASTE_PRODUCT_ID_HERE'
$imagePath = Read-Host 'Full path to a JPEG, PNG, or WebP image'
if (-not (Test-Path -LiteralPath $imagePath -PathType Leaf)) {
  throw 'Image file does not exist.'
}
$mimeType = switch ([System.IO.Path]::GetExtension($imagePath).ToLowerInvariant()) {
  '.jpg'  { 'image/jpeg' }
  '.jpeg' { 'image/jpeg' }
  '.png'  { 'image/png' }
  '.webp' { 'image/webp' }
  default { throw 'Supported formats are JPEG, PNG, and WebP.' }
}
$uploadField = "images=@$imagePath;type=$mimeType"
curl.exe -X POST "$base/products/$productId/images" `
  -H "Authorization: Bearer $token" `
  -F $uploadField
```

A successful upload returns `201` with the image metadata and Cloudinary URL.
Verify that it is available through the product API and open the URL:

```powershell
$images = Invoke-RestMethod -Uri "$base/products/$productId/images"
$images.data | Format-Table id, altText, isPrimary, position, imageUrl
$product = Invoke-RestMethod -Uri "$base/products/$productId"
$product.primaryImage
Start-Process $product.primaryImage.imageUrl
```

By default, uploads allow up to 5 MiB per file, 5 files per request, and 20
images per product. These limits can be changed with the
`PRODUCT_IMAGE_MAX_FILE_SIZE_BYTES`, `PRODUCT_IMAGE_MAX_FILES_PER_REQUEST`,
and `PRODUCT_IMAGE_MAX_PER_PRODUCT` variables. Public image reads are available
for active products; image mutations require the admin permissions described
above. Swagger UI at `/api-docs` documents all image endpoints.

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
