# Ecommerce Frontend

React, TypeScript, and Vite application for the B2C ecommerce platform.

## Setup

From this directory, install dependencies and create a local environment file:

```powershell
npm install
Copy-Item .env.example .env
```

`VITE_API_BASE_URL` is the frontend API path. The Vite development server
proxies `/api` requests to `BACKEND_ORIGIN`, which defaults to
`http://localhost:3000`. Keep secrets out of frontend environment variables.

## Authentication

The login and registration forms use the backend's `/api/auth` endpoints.
The short-lived access token stays in memory. The backend sends the rotating
refresh token in an `HttpOnly`, `SameSite=Lax` cookie, so the frontend can
restore the session after a page reload without putting refresh tokens in
JavaScript-accessible storage. The API client refreshes the access token on
startup and after an unauthorized response; logout revokes and clears the
cookie. The signed-in profile is loaded from `/api/users/me` for role and
permission checks.

The Vite proxy is for local development. In production, route `/api` to the
backend on the same origin. The refresh cookie is `SameSite=Lax` and `Secure`
in production; a separate frontend/API origin also needs credentialed CORS on
the backend and must remain same-site. Cross-site hosting requires a deliberate
cookie and CSRF-protection design.

The frontend image limit variables in `.env.example` are UI-side prechecks for
the backend defaults (5 MiB per file, 5 files per request, and 20 images per
product). If the backend limits are customized, set the corresponding Vite
values to match. The backend remains authoritative for upload size, file type,
Cloudinary configuration, and per-product image limits.

## Commands

```powershell
npm run dev
npm run lint
npm run typecheck
npm run build
npm run preview
```

## Storefront catalog

The home page, category browsing (`/categories` and `/categories/:slug`), and
product listing/details (`/products` and `/products/:slug`) use the backend
catalog APIs. Product search, category/brand/price/featured filters, sorting,
and pagination are sent using the supported product-list query parameters.
Public catalog requests show active products only. Product details display the
backend image gallery when available; the current product response does not
include a currency, so prices are formatted as INR.

## Account profile and addresses

The protected `/account` page loads the signed-in profile and saved addresses
from `/api/users/me` and `/api/users/me/addresses`. Profile editing uses the
backend's supported name, phone, and avatar URL fields; email and avatar upload
are not supported by the current API. Saved addresses support create, update,
and delete through the authenticated user routes.

## Administration

The protected `/admin` area uses the existing ADMIN role and catalog
permissions from the signed-in profile. The overview derives product-status
and category totals from the implemented list endpoints; the backend does not
provide a separate dashboard or analytics endpoint. Product and category
management use the existing `/api/products` and `/api/categories` CRUD routes.

Product deletion in the backend archives the product instead of permanently
removing it. Category deletion is permanent and is rejected while products or
child categories reference it. Product image upload and gallery management are
available from each product's image manager; product details and images remain
separate management workflows.

An authenticated administrator account is required to exercise management
mutations. The frontend hides controls and protects routes by permission, and
the backend remains authoritative for authorization.

## Product image management

From `/admin/products`, open a product's image manager to upload multiple
JPEG, PNG, or WebP images, preview files, enter per-image alt text, view the
gallery, change the primary image and ordering, update saved alt text, or
delete an image. Uploads use `POST /api/products/:productId/images` as
multipart form data with repeated `images` fields and an `altTexts` JSON array.
Image gallery reads and updates use the existing product-image routes; no
Cloudinary credentials are exposed to the frontend.

Uploads, primary-image changes, reordering, and metadata updates require
`products:update`; image deletion requires `products:delete`. Cloudinary must
be configured by the backend for upload and deletion. The API can still reject
requests for unsupported file contents, configured limit mismatches, missing
Cloudinary configuration, or other validation errors, which are shown in the
admin interface.
