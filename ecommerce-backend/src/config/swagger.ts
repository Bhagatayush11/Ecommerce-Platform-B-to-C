import { Express } from "express";
import { OpenAPIV3 } from "openapi-types";
import swaggerUi from "swagger-ui-express";
import { AddressType, InventoryTransactionType, OrderStatusActorType, PaymentStatus, UserStatus } from "../../generated/prisma";
import {
  APP_CONSTANTS,
  HTTP_STATUS,
  ORDER_STATUS_VALUES,
  PAYMENT_ATTEMPT_STATUSES,
  PAYMENT_CONSTANTS,
  PAYMENT_PROVIDER_VALUES,
  REFUND_STATUSES,
  ROLES,
  VALIDATION_LIMITS,
} from "../common/constants";

const ref = (name: string): OpenAPIV3.ReferenceObject => ({
  $ref: `#/components/schemas/${name}`,
});

const responseRef = (name: string): OpenAPIV3.ReferenceObject => ({
  $ref: `#/components/responses/${name}`,
});

const addressIdParameter: OpenAPIV3.ParameterObject = {
  name: "addressId",
  in: "path",
  required: true,
  description: "ID of an address owned by the authenticated user.",
  schema: {
    type: "string",
    minLength: VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH,
    maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH,
  },
};

const addressIdParameterRef: OpenAPIV3.ReferenceObject = {
  $ref: "#/components/parameters/AddressId",
};

const bearerSecurity: OpenAPIV3.SecurityRequirementObject[] = [
  { bearerAuth: [] },
];

const addressListOperation: OpenAPIV3.OperationObject = {
  tags: ["Users"],
  operationId: "listMyAddresses",
  summary: "List my addresses",
  description: "Returns addresses belonging to the authenticated user.",
  security: bearerSecurity,
  responses: {
    "200": {
      description: "Address list.",
      content: {
        "application/json": {
          schema: { type: "array", items: ref("Address") },
        },
      },
    },
    "401": responseRef("Unauthorized"),
    "500": responseRef("InternalServerError"),
  },
};

const createAddressOperation: OpenAPIV3.OperationObject = {
  tags: ["Users"],
  operationId: "createMyAddress",
  summary: "Add an address",
  description:
    "Creates an address for the authenticated user. Ownership always comes from the bearer token; `userId` is not accepted.",
  security: bearerSecurity,
  requestBody: {
    required: true,
    content: {
      "application/json": {
        schema: ref("CreateAddressRequest"),
        example: {
          type: AddressType.HOME,
          fullName: "Aarav Sharma",
          phone: "+919876543210",
          addressLine1: "12 Example Road",
          addressLine2: "Apartment 4B",
          city: "Mumbai",
          state: "Maharashtra",
          country: "India",
          postalCode: "400001",
          isDefault: true,
        },
      },
    },
  },
  responses: {
    "201": {
      description: "Address created.",
      content: {
        "application/json": { schema: ref("Address") },
      },
    },
    "400": responseRef("BadRequest"),
    "401": responseRef("Unauthorized"),
    "500": responseRef("InternalServerError"),
  },
};

const getAddressOperation: OpenAPIV3.OperationObject = {
  tags: ["Users"],
  operationId: "getMyAddress",
  summary: "Get an address",
  description:
    "Returns an address only when it belongs to the authenticated user.",
  security: bearerSecurity,
  parameters: [addressIdParameterRef],
  responses: {
    "200": {
      description: "Address details.",
      content: {
        "application/json": { schema: ref("Address") },
      },
    },
    "400": responseRef("BadRequest"),
    "401": responseRef("Unauthorized"),
    "404": responseRef("NotFound"),
    "500": responseRef("InternalServerError"),
  },
};

const updateAddressOperation: OpenAPIV3.OperationObject = {
  tags: ["Users"],
  operationId: "updateMyAddress",
  summary: "Update an address",
  description:
    "Updates an address only when it belongs to the authenticated user. Setting `isDefault` to true unsets the user's previous default address.",
  security: bearerSecurity,
  parameters: [addressIdParameterRef],
  requestBody: {
    required: true,
    content: {
      "application/json": {
        schema: ref("UpdateAddressRequest"),
        example: { city: "Pune", isDefault: true },
      },
    },
  },
  responses: {
    "200": {
      description: "Address updated.",
      content: {
        "application/json": { schema: ref("Address") },
      },
    },
    "400": responseRef("BadRequest"),
    "401": responseRef("Unauthorized"),
    "404": responseRef("NotFound"),
    "500": responseRef("InternalServerError"),
  },
};

const deleteAddressOperation: OpenAPIV3.OperationObject = {
  tags: ["Users"],
  operationId: "deleteMyAddress",
  summary: "Delete an address",
  description:
    "Deletes an address only when it belongs to the authenticated user.",
  security: bearerSecurity,
  parameters: [addressIdParameterRef],
  responses: {
    "200": {
      description: "Address deleted.",
      content: {
        "application/json": { schema: ref("DeleteConfirmation") },
      },
    },
    "400": responseRef("BadRequest"),
    "401": responseRef("Unauthorized"),
    "404": responseRef("NotFound"),
    "500": responseRef("InternalServerError"),
  },
};

export const swaggerDocument: OpenAPIV3.Document = {
  openapi: "3.0.3",
  info: {
    title: "Ecommerce API",
    version: "1.0.0",
    description:
      "Shared authentication and user/admin profile endpoints for the ecommerce backend.",
  },
  servers: [{ url: "/api", description: "API base path" }],
  tags: [
    { name: "Auth", description: "User registration and shared token sessions." },
    { name: "Users", description: "Authenticated user profile and addresses." },
    { name: "Admin", description: "ADMIN-only account and user management." },
    { name: "Categories", description: "Public and administrative category management." },
    { name: "Products", description: "Public product browsing and administrative product management." },
    { name: "Product Images", description: "Product image browsing and administrative image management." },
    { name: "Inventory", description: "ADMIN-only stock management, low-stock monitoring, and immutable transaction history." },
    { name: "Cart", description: "Customer shopping cart management scoped to the authenticated USER." },
    { name: "Orders", description: "Customer checkout/order lifecycle and ADMIN order management." },
    { name: "Bulk Product Import", description: "ADMIN-only bulk product import via Excel (.xlsx/.xls), XML, and PDF." },
  ],
  paths: {
    "/admin/bulk-import/upload": {
      post: {
        tags: ["Bulk Product Import"],
        operationId: "uploadBulkImportFile",
        summary: "Upload a product import file",
        description: "Uploads and parses an Excel (.xlsx/.xls), XML, or PDF file containing product records. ADMIN-only with products:create permission. Rate-limited.",
        security: bearerSecurity,
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                required: ["file"],
                properties: {
                  file: { type: "string", format: "binary" },
                  sheetName: { type: "string", description: "Optional Excel worksheet name." },
                  recordElement: { type: "string", description: "Optional XML element name for records." },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "File uploaded and parsed.", content: { "application/json": { schema: { type: "object", properties: { message: { type: "string" }, data: ref("BulkImportJob") } } } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "429": { description: "Too many upload requests.", content: { "application/json": { schema: ref("ApiError") } } },
        },
      },
    },
    "/admin/bulk-import/history": {
      get: {
        tags: ["Bulk Product Import"],
        operationId: "listBulkImportHistory",
        summary: "List bulk import job history",
        security: bearerSecurity,
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 25 } },
          { name: "status", in: "query", schema: { type: "string", enum: ["UPLOADED", "PARSED", "VALIDATED", "QUEUED", "PROCESSING", "COMPLETED", "PARTIALLY_COMPLETED", "FAILED"] } },
          { name: "fileType", in: "query", schema: { type: "string", enum: ["XLSX", "XLS", "XML", "PDF"] } },
        ],
        responses: {
          "200": { description: "Paginated import job history.", content: { "application/json": { schema: ref("BulkImportJob") } } },
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
        },
      },
    },
    "/admin/bulk-import/{jobId}": {
      get: {
        tags: ["Bulk Product Import"],
        operationId: "getBulkImportJob",
        summary: "Get bulk import job status",
        security: bearerSecurity,
        parameters: [{ name: "jobId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Import job details.", content: { "application/json": { schema: { type: "object", properties: { message: { type: "string" }, data: ref("BulkImportJob") } } } } },
          "404": responseRef("NotFound"),
        },
      },
    },
    "/admin/bulk-import/{jobId}/preview": {
      get: {
        tags: ["Bulk Product Import"],
        operationId: "previewBulkImportRows",
        summary: "Preview parsed/validated import rows",
        security: bearerSecurity,
        parameters: [
          { name: "jobId", in: "path", required: true, schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 25 } },
          { name: "status", in: "query", schema: { type: "string" } },
          { name: "needsReview", in: "query", schema: { type: "boolean" } },
          { name: "search", in: "query", schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Paginated preview rows." },
          "404": responseRef("NotFound"),
        },
      },
    },
    "/admin/bulk-import/{jobId}/validate": {
      post: {
        tags: ["Bulk Product Import"],
        operationId: "validateBulkImportJob",
        summary: "Validate mapped rows and apply corrections",
        security: bearerSecurity,
        parameters: [{ name: "jobId", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: ref("ValidateBulkImportRequest") } },
        },
        responses: {
          "200": { description: "Validation completed.", content: { "application/json": { schema: { type: "object", properties: { message: { type: "string" }, data: ref("BulkImportJob") } } } } },
          "400": responseRef("BadRequest"),
          "409": responseRef("Conflict"),
        },
      },
    },
    "/admin/bulk-import/{jobId}/confirm": {
      post: {
        tags: ["Bulk Product Import"],
        operationId: "confirmBulkImportJob",
        summary: "Confirm and queue bulk import job",
        security: bearerSecurity,
        parameters: [
          { name: "jobId", in: "path", required: true, schema: { type: "string" } },
          { name: "Idempotency-Key", in: "header", required: false, schema: { type: "string", maxLength: 100 } },
        ],
        requestBody: {
          required: false,
          content: { "application/json": { schema: ref("ConfirmBulkImportRequest") } },
        },
        responses: {
          "202": { description: "Import queued for batched background processing." },
          "400": responseRef("BadRequest"),
          "409": responseRef("Conflict"),
        },
      },
    },
    "/admin/bulk-import/{jobId}/results": {
      get: {
        tags: ["Bulk Product Import"],
        operationId: "getBulkImportResults",
        summary: "Get bulk import execution results",
        security: bearerSecurity,
        parameters: [
          { name: "jobId", in: "path", required: true, schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 25 } },
          { name: "status", in: "query", schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Paginated row-level import results." },
          "404": responseRef("NotFound"),
        },
      },
    },
    "/products": {
      get: {
        tags: ["Products"],
        operationId: "listProducts",
        summary: "List products",
        description: "Lists active products publicly. AUTHENTICATED ADMIN users with products:read may filter and view all statuses.",
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
          { name: "search", in: "query", schema: { type: "string", maxLength: 100 } },
          { name: "sku", in: "query", schema: { type: "string", maxLength: 100 } },
          { name: "categoryId", in: "query", schema: { type: "integer", minimum: 1 } },
          { name: "status", in: "query", description: "ADMIN only.", schema: { type: "string", enum: ["DRAFT", "ACTIVE", "ARCHIVED"] } },
          { name: "brand", in: "query", schema: { type: "string", maxLength: 100 } },
          { name: "minPrice", in: "query", schema: { type: "string", pattern: "^(?:0|[1-9][0-9]*)(?:\\.[0-9]{1,2})?$" } },
          { name: "maxPrice", in: "query", schema: { type: "string", pattern: "^(?:0|[1-9][0-9]*)(?:\\.[0-9]{1,2})?$" } },
          { name: "isFeatured", in: "query", schema: { type: "boolean" } },
          { name: "sortBy", in: "query", schema: { type: "string", enum: ["price", "name", "createdAt", "updatedAt"], default: "createdAt" } },
          { name: "sortOrder", in: "query", schema: { type: "string", enum: ["asc", "desc"], default: "desc" } },
        ],
        responses: {
          "200": { description: "Paginated product list.", content: { "application/json": { schema: ref("ProductList") } } },
          "400": responseRef("BadRequest"),
          "500": responseRef("InternalServerError"),
        },
      },
      post: {
        tags: ["Products"],
        operationId: "createProduct",
        summary: "Create a product",
        description: "Requires the ADMIN role and products:create permission.",
        security: bearerSecurity,
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: ref("CreateProductRequest"),
              example: {
                name: "Wireless Headphones",
                sku: "WH-100-BLK",
                description: "Noise cancelling wireless headphones",
                shortDescription: "Premium wireless audio",
                brand: "Example",
                price: "4999.00",
                compareAtPrice: "5999.00",
                categoryId: 1,
                status: "ACTIVE",
                isFeatured: true,
              },
            },
          },
        },
        responses: {
          "201": { description: "Product created.", content: { "application/json": { schema: ref("Product") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "409": responseRef("Conflict"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/products/featured": {
      get: {
        tags: ["Products"],
        operationId: "listFeaturedProducts",
        summary: "List featured products",
        description: "Returns active featured products from active categories.",
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
        ],
        responses: {
          "200": { description: "Paginated featured product list.", content: { "application/json": { schema: ref("ProductList") } } },
          "400": responseRef("BadRequest"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/products/slug/{slug}": {
      get: {
        tags: ["Products"],
        operationId: "getProductBySlug",
        summary: "Get a product by slug",
        parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string", maxLength: 200 } }],
        responses: {
          "200": { description: "Product details.", content: { "application/json": { schema: ref("Product") } } },
          "400": responseRef("BadRequest"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/products/{id}": {
      get: {
        tags: ["Products"],
        operationId: "getProductById",
        summary: "Get a product by ID",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", maxLength: 30 } }],
        responses: {
          "200": { description: "Product details.", content: { "application/json": { schema: ref("Product") } } },
          "400": responseRef("BadRequest"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
      patch: {
        tags: ["Products"],
        operationId: "updateProduct",
        summary: "Update a product",
        description: "Requires the ADMIN role and products:update permission.",
        security: bearerSecurity,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", maxLength: 30 } }],
        requestBody: { required: true, content: { "application/json": { schema: ref("UpdateProductRequest"), example: { price: "4499.00", isFeatured: false } } } },
        responses: {
          "200": { description: "Product updated.", content: { "application/json": { schema: ref("Product") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "409": responseRef("Conflict"),
          "500": responseRef("InternalServerError"),
        },
      },
      delete: {
        tags: ["Products"],
        operationId: "archiveProduct",
        summary: "Archive a product",
        description: "Archives a product instead of physically deleting it. Requires the ADMIN role and products:delete permission.",
        security: bearerSecurity,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", maxLength: 30 } }],
        responses: {
          "200": { description: "Product archived.", content: { "application/json": { schema: ref("DeleteConfirmation") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/products/{productId}/images": {
      get: {
        tags: ["Product Images"],
        operationId: "listProductImages",
        summary: "List images for a product",
        description: "Lists active product images publicly. AUTHENTICATED ADMIN users with products:read may view images for all product statuses.",
        parameters: [{ name: "productId", in: "path", required: true, schema: { type: "string", maxLength: 30 } }],
        responses: {
          "200": { description: "Product images.", content: { "application/json": { schema: ref("ProductImageList") } } },
          "400": responseRef("BadRequest"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
      post: {
        tags: ["Product Images"],
        operationId: "uploadProductImages",
        summary: "Upload product images",
        description: "Requires the ADMIN role and products:update permission. Uploads JPEG, PNG, or WebP images.",
        security: bearerSecurity,
        parameters: [{ name: "productId", in: "path", required: true, schema: { type: "string", maxLength: 30 } }],
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: ref("UploadProductImagesRequest"),
              encoding: { altTexts: { contentType: "application/json" } },
            },
          },
        },
        responses: {
          "201": { description: "Images uploaded.", content: { "application/json": { schema: ref("ProductImageList") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
          "503": { description: "Cloudinary image storage is not configured.", content: { "application/json": { schema: ref("ApiError") } } },
        },
      },
    },
    "/products/{productId}/images/{imageId}/primary": {
      patch: {
        tags: ["Product Images"],
        operationId: "setPrimaryProductImage",
        summary: "Set a product's primary image",
        description: "Requires the ADMIN role and products:update permission.",
        security: bearerSecurity,
        parameters: [
          { name: "productId", in: "path", required: true, schema: { type: "string", maxLength: 30 } },
          { name: "imageId", in: "path", required: true, schema: { type: "string", maxLength: 30 } },
        ],
        responses: {
          "200": { description: "Primary image updated.", content: { "application/json": { schema: ref("ProductImage") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/products/{productId}/images/reorder": {
      patch: {
        tags: ["Product Images"],
        operationId: "reorderProductImages",
        summary: "Reorder a product's images",
        description: "Requires the ADMIN role and products:update permission. Provide every image ID for the product exactly once.",
        security: bearerSecurity,
        parameters: [{ name: "productId", in: "path", required: true, schema: { type: "string", maxLength: 30 } }],
        requestBody: { required: true, content: { "application/json": { schema: ref("ReorderProductImagesRequest") } } },
        responses: {
          "200": { description: "Images reordered.", content: { "application/json": { schema: ref("ProductImageList") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/product-images/{imageId}": {
      get: {
        tags: ["Product Images"],
        operationId: "getProductImage",
        summary: "Get a product image",
        description: "Active product images are public. AUTHENTICATED ADMIN users with products:read may view images for all product statuses.",
        parameters: [{ name: "imageId", in: "path", required: true, schema: { type: "string", maxLength: 30 } }],
        responses: {
          "200": { description: "Product image details.", content: { "application/json": { schema: ref("ProductImage") } } },
          "400": responseRef("BadRequest"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
      patch: {
        tags: ["Product Images"],
        operationId: "updateProductImage",
        summary: "Update product image metadata",
        description: "Requires the ADMIN role and products:update permission.",
        security: bearerSecurity,
        parameters: [{ name: "imageId", in: "path", required: true, schema: { type: "string", maxLength: 30 } }],
        requestBody: { required: true, content: { "application/json": { schema: ref("UpdateProductImageRequest") } } },
        responses: {
          "200": { description: "Product image updated.", content: { "application/json": { schema: ref("ProductImage") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
      delete: {
        tags: ["Product Images"],
        operationId: "deleteProductImage",
        summary: "Delete a product image",
        description: "Requires the ADMIN role and products:delete permission.",
        security: bearerSecurity,
        parameters: [{ name: "imageId", in: "path", required: true, schema: { type: "string", maxLength: 30 } }],
        responses: {
          "200": { description: "Product image deleted.", content: { "application/json": { schema: ref("DeleteConfirmation") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/auth/register": {
      post: {
        tags: ["Auth"],
        operationId: "registerUser",
        summary: "Register a user",
        description:
          "Creates a USER account, returns a short-lived access token, and sets an HttpOnly refresh-token cookie.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: ref("RegisterRequest"),
              example: {
                firstName: "Aarav",
                lastName: "Sharma",
                email: "aarav@example.com",
                phone: "+919876543210",
                password: "A-strong-password-2026",
              },
            },
          },
        },
        responses: {
          "201": {
            description: "User registered; an HttpOnly refresh-token cookie is set.",
            headers: {
              "Set-Cookie": {
                description: "HttpOnly refresh-token cookie.",
                schema: { type: "string" },
              },
            },
            content: {
              "application/json": { schema: ref("AuthSession") },
            },
          },
          "400": responseRef("BadRequest"),
          "409": responseRef("Conflict"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        operationId: "loginUser",
        summary: "Log in",
        description:
          "Authenticates with exactly one identifier: email or phone, plus password. Returns a short-lived access token and sets an HttpOnly refresh-token cookie.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: ref("LoginRequest"),
              examples: {
                email: {
                  summary: "Login with email",
                  value: {
                    email: "aarav@example.com",
                    password: "A-strong-password-2026",
                  },
                },
                phone: {
                  summary: "Login with phone",
                  value: {
                    phone: "+919876543210",
                    password: "A-strong-password-2026",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Login successful; an HttpOnly refresh-token cookie is set.",
            headers: {
              "Set-Cookie": {
                description: "HttpOnly refresh-token cookie.",
                schema: { type: "string" },
              },
            },
            content: {
              "application/json": { schema: ref("AuthSession") },
            },
          },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/auth/refresh": {
      post: {
        tags: ["Auth"],
        operationId: "refreshSession",
        summary: "Refresh tokens",
        description:
          "Rotates the HttpOnly refresh-token cookie (or an optional refreshToken request field) and returns a new short-lived access token. The previous token is revoked and cannot be reused.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: ref("RefreshTokenRequest"),
              example: { refreshToken: "<refresh-token>" },
            },
          },
        },
        responses: {
          "200": {
            description: "Access token refreshed and refresh-token cookie rotated.",
            headers: {
              "Set-Cookie": {
                description: "Rotated HttpOnly refresh-token cookie.",
                schema: { type: "string" },
              },
            },
            content: {
              "application/json": { schema: ref("AuthSession") },
            },
          },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Auth"],
        operationId: "logoutUser",
        summary: "Log out",
        description:
          "Revokes the refresh-token cookie (or supplied refreshToken body field) and clears the cookie.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: ref("RefreshTokenRequest"),
              example: { refreshToken: "<refresh-token>" },
            },
          },
        },
        responses: {
          "204": {
            description: "Refresh token revoked and cookie cleared.",
            headers: {
              "Set-Cookie": {
                description: "Expired refresh-token cookie.",
                schema: { type: "string" },
              },
            },
          },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/auth/email/send-verification": {
      post: {
        tags: ["Auth"],
        operationId: "sendEmailVerification",
        summary: "Send email verification OTP",
        description:
          "Generates a cryptographically secure numeric OTP, stores only its HMAC hash in Redis/MySQL, invalidates any prior pending OTP, and sends it to the authenticated user's email address. Subject to resend cooldown and rate limits.",
        security: bearerSecurity,
        responses: {
          "200": {
            description: "Verification OTP issued.",
            content: {
              "application/json": { schema: ref("SendVerificationResponse") },
            },
          },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "429": {
            description: "Resend cooldown active or rate limit exceeded.",
            content: { "application/json": { schema: ref("ApiError") } },
          },
          "503": {
            description: "Redis or email provider unavailable.",
            content: { "application/json": { schema: ref("ApiError") } },
          },
        },
      },
    },
    "/auth/email/resend-verification": {
      post: {
        tags: ["Auth"],
        operationId: "resendEmailVerification",
        summary: "Resend email verification OTP",
        description:
          "Invalidates the previous pending email OTP and issues a new one when the resend cooldown has elapsed.",
        security: bearerSecurity,
        responses: {
          "200": {
            description: "New verification OTP issued.",
            content: {
              "application/json": { schema: ref("SendVerificationResponse") },
            },
          },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "429": {
            description: "Resend cooldown active or rate limit exceeded.",
            content: { "application/json": { schema: ref("ApiError") } },
          },
          "503": {
            description: "Redis or email provider unavailable.",
            content: { "application/json": { schema: ref("ApiError") } },
          },
        },
      },
    },
    "/auth/email/verify": {
      post: {
        tags: ["Auth"],
        operationId: "verifyEmailOtp",
        summary: "Verify email OTP",
        description:
          "Validates the OTP in constant time, enforces max attempt limits, prevents OTP reuse, and marks the authenticated user's email as verified.",
        security: bearerSecurity,
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: ref("VerifyOtpRequest") },
          },
        },
        responses: {
          "200": {
            description: "Email verified successfully.",
            content: {
              "application/json": { schema: ref("VerifyOtpResponse") },
            },
          },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "429": {
            description: "Maximum verification attempts exceeded.",
            content: { "application/json": { schema: ref("ApiError") } },
          },
          "503": {
            description: "Redis unavailable.",
            content: { "application/json": { schema: ref("ApiError") } },
          },
        },
      },
    },
    "/auth/phone/send-verification": {
      post: {
        tags: ["Auth"],
        operationId: "sendPhoneVerification",
        summary: "Send phone verification OTP",
        description:
          "Normalizes the phone number to E.164 format, verifies it is not owned by another account, invalidates any prior pending phone OTP, and sends an OTP via the configured SMS provider adapter.",
        security: bearerSecurity,
        requestBody: {
          required: false,
          content: {
            "application/json": {
              schema: ref("SendPhoneVerificationRequest"),
            },
          },
        },
        responses: {
          "200": {
            description: "Verification OTP issued.",
            content: {
              "application/json": { schema: ref("SendVerificationResponse") },
            },
          },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "409": responseRef("Conflict"),
          "429": {
            description: "Resend cooldown active or rate limit exceeded.",
            content: { "application/json": { schema: ref("ApiError") } },
          },
          "503": {
            description: "Redis or SMS provider unavailable.",
            content: { "application/json": { schema: ref("ApiError") } },
          },
        },
      },
    },
    "/auth/phone/resend-verification": {
      post: {
        tags: ["Auth"],
        operationId: "resendPhoneVerification",
        summary: "Resend phone verification OTP",
        description:
          "Invalidates the previous pending phone OTP and issues a new one when the resend cooldown has elapsed.",
        security: bearerSecurity,
        requestBody: {
          required: false,
          content: {
            "application/json": {
              schema: ref("SendPhoneVerificationRequest"),
            },
          },
        },
        responses: {
          "200": {
            description: "New verification OTP issued.",
            content: {
              "application/json": { schema: ref("SendVerificationResponse") },
            },
          },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "409": responseRef("Conflict"),
          "429": {
            description: "Resend cooldown active or rate limit exceeded.",
            content: { "application/json": { schema: ref("ApiError") } },
          },
          "503": {
            description: "Redis or SMS provider unavailable.",
            content: { "application/json": { schema: ref("ApiError") } },
          },
        },
      },
    },
    "/auth/phone/verify": {
      post: {
        tags: ["Auth"],
        operationId: "verifyPhoneOtp",
        summary: "Verify phone OTP",
        description:
          "Validates the SMS OTP in constant time, enforces max attempt limits, prevents OTP reuse, and marks the authenticated user's normalized phone number as verified.",
        security: bearerSecurity,
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: ref("VerifyOtpRequest") },
          },
        },
        responses: {
          "200": {
            description: "Phone number verified successfully.",
            content: {
              "application/json": { schema: ref("VerifyOtpResponse") },
            },
          },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "409": responseRef("Conflict"),
          "429": {
            description: "Maximum verification attempts exceeded.",
            content: { "application/json": { schema: ref("ApiError") } },
          },
          "503": {
            description: "Redis unavailable.",
            content: { "application/json": { schema: ref("ApiError") } },
          },
        },
      },
    },
    "/categories": {
      get: {
        tags: ["Categories"],
        operationId: "listCategories",
        summary: "List categories",
        description: "Lists categories. Public requests receive active categories only; an authenticated ADMIN with categories:manage may include inactive categories.",
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
          { name: "search", in: "query", schema: { type: "string", maxLength: 100 } },
          { name: "isActive", in: "query", schema: { type: "boolean" } },
          { name: "parentId", in: "query", schema: { type: "integer", minimum: 1, nullable: true } },
          { name: "sortBy", in: "query", schema: { type: "string", enum: ["name", "createdAt", "updatedAt"], default: "createdAt" } },
          { name: "sortOrder", in: "query", schema: { type: "string", enum: ["asc", "desc"], default: "desc" } },
        ],
        responses: {
          "200": { description: "Paginated category list.", content: { "application/json": { schema: ref("CategoryList") } } },
          "400": responseRef("BadRequest"),
          "500": responseRef("InternalServerError"),
        },
      },
      post: {
        tags: ["Categories"],
        operationId: "createCategory",
        summary: "Create a category",
        description: "Creates a category. Requires the ADMIN role and categories:manage permission.",
        security: bearerSecurity,
        requestBody: {
          required: true,
          content: { "application/json": { schema: ref("CreateCategoryRequest"), example: { name: "Electronics", slug: "electronics", description: "Electronic products", isActive: true } } },
        },
        responses: {
          "201": { description: "Category created.", content: { "application/json": { schema: ref("Category") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "409": responseRef("Conflict"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/categories/slug/{slug}": {
      get: {
        tags: ["Categories"],
        operationId: "getCategoryBySlug",
        summary: "Get a category by slug",
        description: "Returns an active category publicly. ADMIN users with categories:manage may retrieve inactive categories.",
        parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string", maxLength: 120 } }],
        responses: {
          "200": { description: "Category details.", content: { "application/json": { schema: ref("Category") } } },
          "400": responseRef("BadRequest"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/categories/{id}": {
      get: {
        tags: ["Categories"],
        operationId: "getCategoryById",
        summary: "Get a category by integer ID",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
        responses: {
          "200": { description: "Category details.", content: { "application/json": { schema: ref("Category") } } },
          "400": responseRef("BadRequest"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
      patch: {
        tags: ["Categories"],
        operationId: "updateCategory",
        summary: "Update a category",
        description: "Updates category fields. Requires the ADMIN role and categories:manage permission.",
        security: bearerSecurity,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
        requestBody: { required: true, content: { "application/json": { schema: ref("UpdateCategoryRequest"), example: { isActive: false } } } },
        responses: {
          "200": { description: "Category updated.", content: { "application/json": { schema: ref("Category") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "409": responseRef("Conflict"),
          "500": responseRef("InternalServerError"),
        },
      },
      delete: {
        tags: ["Categories"],
        operationId: "deleteCategory",
        summary: "Delete a category",
        description: "Deletes a category only if it has no subcategories and no products use it.",
        security: bearerSecurity,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
        responses: {
          "200": {
            description: "Category deleted.",
            content: {
              "application/json": { schema: ref("DeleteConfirmation") },
            },
          },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/users/me": {
      get: {
        tags: ["Users"],
        operationId: "getMyProfile",
        summary: "Get my profile",
        description:
          "Returns the authenticated user's profile, addresses, roles, and permissions.",
        security: bearerSecurity,
        responses: {
          "200": {
            description: "Complete user profile.",
            content: {
              "application/json": { schema: ref("CompleteUser") },
            },
          },
          "401": responseRef("Unauthorized"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
      patch: {
        tags: ["Users"],
        operationId: "updateMyProfile",
        summary: "Update my profile",
        description:
          "Updates the authenticated user's editable profile fields. Roles and permissions cannot be changed here.",
        security: bearerSecurity,
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: ref("UpdateProfileRequest"),
              example: {
                firstName: "Aarav",
                avatarUrl: "https://example.com/avatar.png",
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Updated user profile.",
            content: {
              "application/json": { schema: ref("User") },
            },
          },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "404": responseRef("NotFound"),
          "409": responseRef("Conflict"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/users/addresses": {
      get: addressListOperation,
      post: createAddressOperation,
    },
    "/users/addresses/{addressId}": {
      get: getAddressOperation,
      patch: updateAddressOperation,
      delete: deleteAddressOperation,
    },
    "/admin/me": {
      get: {
        tags: ["Admin"],
        operationId: "getAdminProfile",
        summary: "Get the authenticated admin profile",
        description: "Requires the ADMIN role and users:read permission.",
        security: bearerSecurity,
        responses: {
          "200": { description: "Admin profile.", content: { "application/json": { schema: ref("AdminAccount") } } },
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
        },
      },
      patch: {
        tags: ["Admin"],
        operationId: "updateAdminProfile",
        summary: "Update the authenticated admin profile",
        description: "Requires the ADMIN role and users:update permission. Role and authentication fields are not editable.",
        security: bearerSecurity,
        requestBody: { required: true, content: { "application/json": { schema: ref("UpdateAdminProfileRequest") } } },
        responses: {
          "200": { description: "Updated admin profile.", content: { "application/json": { schema: ref("AdminAccount") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
        },
      },
    },
    "/admin/users": {
      get: {
        tags: ["Admin"],
        operationId: "listUsersForAdmin",
        summary: "List users",
        description: "Requires ADMIN role and users:read permission. Results are paginated.",
        security: bearerSecurity,
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
          { name: "search", in: "query", schema: { type: "string", maxLength: 100 } },
          { name: "status", in: "query", schema: ref("UserStatus") },
          { name: "role", in: "query", schema: ref("RoleName") },
          { name: "sortBy", in: "query", schema: { type: "string", enum: ["createdAt", "name"], default: "createdAt" } },
          { name: "sortOrder", in: "query", schema: { type: "string", enum: ["asc", "desc"], default: "desc" } },
        ],
        responses: {
          "200": { description: "Paginated user accounts.", content: { "application/json": { schema: ref("AdminUserList") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
        },
      },
      post: {
        tags: ["Admin"],
        operationId: "createUserForAdmin",
        summary: "Create a user account",
        description: "Requires ADMIN role and users:create permission. Passwords are securely hashed and are never returned.",
        security: bearerSecurity,
        requestBody: { required: true, content: { "application/json": { schema: ref("CreateAdminUserRequest") } } },
        responses: {
          "201": { description: "User account created.", content: { "application/json": { schema: ref("AdminAccount") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "409": responseRef("Conflict"),
        },
      },
    },
    "/admin/users/{id}": {
      get: {
        tags: ["Admin"],
        operationId: "getUserForAdmin",
        summary: "View a user account",
        description: "Requires ADMIN role and users:read permission.",
        security: bearerSecurity,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH } }],
        responses: {
          "200": { description: "User account and saved addresses.", content: { "application/json": { schema: ref("AdminUserDetails") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
        },
      },
      patch: {
        tags: ["Admin"],
        operationId: "updateUserForAdmin",
        summary: "Update a user account",
        description: "Requires ADMIN role and users:update permission. Administrators cannot change their own role or remove the last active admin.",
        security: bearerSecurity,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH } }],
        requestBody: { required: true, content: { "application/json": { schema: ref("UpdateAdminUserRequest") } } },
        responses: {
          "200": { description: "User account updated.", content: { "application/json": { schema: ref("AdminAccount") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "409": responseRef("Conflict"),
        },
      },
      delete: {
        tags: ["Admin"],
        operationId: "deleteUserForAdmin",
        summary: "Delete a user account",
        description: "Soft-deletes the account to preserve order history. Requires ADMIN role and users:delete permission. Administrators cannot delete their own account or the last active admin.",
        security: bearerSecurity,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH } }],
        responses: {
          "200": { description: "User account marked as deleted.", content: { "application/json": { schema: ref("AdminAccount") } } },
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
        },
      },
    },
    "/admin/users/{id}/status": {
      patch: {
        tags: ["Admin"],
        operationId: "updateUserStatusForAdmin",
        summary: "Activate or deactivate a user",
        description: "Requires ADMIN role and users:update permission. Deactivation revokes active refresh tokens.",
        security: bearerSecurity,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH } }],
        requestBody: { required: true, content: { "application/json": { schema: ref("UpdateStatusRequest") } } },
        responses: {
          "200": { description: "Updated user account status.", content: { "application/json": { schema: ref("AdminAccount") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
        },
      },
    },
    "/inventory": {
      get: {
        tags: ["Inventory"],
        operationId: "listInventory",
        summary: "List inventory records",
        description: "ADMIN-only. Requires `inventory:read` permission. Supports pagination, search, low-stock/out-of-stock filters, and sorting.",
        security: bearerSecurity,
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: APP_CONSTANTS.INVENTORY_DEFAULT_PAGE } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: APP_CONSTANTS.INVENTORY_MAX_LIMIT, default: APP_CONSTANTS.INVENTORY_DEFAULT_LIMIT } },
          { name: "search", in: "query", schema: { type: "string", maxLength: APP_CONSTANTS.PRODUCT_NAME_MAX_LENGTH } },
          { name: "lowStock", in: "query", schema: { type: "boolean" } },
          { name: "outOfStock", in: "query", schema: { type: "boolean" } },
          { name: "sortBy", in: "query", schema: { type: "string", enum: ["availableStock", "totalStock", "reservedStock", "updatedAt"], default: "updatedAt" } },
          { name: "sortOrder", in: "query", schema: { type: "string", enum: ["asc", "desc"], default: "desc" } },
        ],
        responses: {
          "200": { description: "Paginated inventory list.", content: { "application/json": { schema: ref("InventoryList") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/inventory/low-stock": {
      get: {
        tags: ["Inventory"],
        operationId: "listLowStockInventory",
        summary: "List low-stock inventory records",
        description: "ADMIN-only. Requires `inventory:read` permission. Returns products where availableStock <= lowStockThreshold.",
        security: bearerSecurity,
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: APP_CONSTANTS.INVENTORY_DEFAULT_PAGE } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: APP_CONSTANTS.INVENTORY_MAX_LIMIT, default: APP_CONSTANTS.INVENTORY_DEFAULT_LIMIT } },
          { name: "search", in: "query", schema: { type: "string", maxLength: APP_CONSTANTS.PRODUCT_NAME_MAX_LENGTH } },
        ],
        responses: {
          "200": { description: "Paginated low-stock inventory list.", content: { "application/json": { schema: ref("LowStockInventoryList") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/inventory/transactions": {
      get: {
        tags: ["Inventory"],
        operationId: "listInventoryTransactions",
        summary: "List inventory transactions",
        description: "ADMIN-only. Requires `inventory:history:read` permission. Immutable audit history sorted newest first.",
        security: bearerSecurity,
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: APP_CONSTANTS.INVENTORY_DEFAULT_PAGE } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: APP_CONSTANTS.INVENTORY_MAX_LIMIT, default: APP_CONSTANTS.INVENTORY_DEFAULT_LIMIT } },
          { name: "productId", in: "query", schema: { type: "string", maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH } },
          { name: "type", in: "query", schema: ref("InventoryTransactionType") },
          { name: "adminId", in: "query", schema: { type: "string", maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH } },
          { name: "startDate", in: "query", schema: { type: "string", format: "date-time" } },
          { name: "endDate", in: "query", schema: { type: "string", format: "date-time" } },
        ],
        responses: {
          "200": { description: "Paginated inventory transaction history.", content: { "application/json": { schema: ref("InventoryTransactionList") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/inventory/{productId}": {
      get: {
        tags: ["Inventory"],
        operationId: "getInventoryByProductId",
        summary: "Get inventory details for a product",
        description: "ADMIN-only. Requires `inventory:read` permission. Returns stock details and recent transactions.",
        security: bearerSecurity,
        parameters: [{ $ref: "#/components/parameters/InventoryProductId" }],
        responses: {
          "200": { description: "Inventory details.", content: { "application/json": { schema: ref("InventoryDetail") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/inventory/{productId}/history": {
      get: {
        tags: ["Inventory"],
        operationId: "getProductInventoryHistory",
        summary: "Get inventory transaction history for a product",
        description: "ADMIN-only. Requires `inventory:history:read` permission.",
        security: bearerSecurity,
        parameters: [
          { $ref: "#/components/parameters/InventoryProductId" },
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: APP_CONSTANTS.INVENTORY_DEFAULT_PAGE } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: APP_CONSTANTS.INVENTORY_MAX_LIMIT, default: APP_CONSTANTS.INVENTORY_DEFAULT_LIMIT } },
          { name: "type", in: "query", schema: ref("InventoryTransactionType") },
          { name: "adminId", in: "query", schema: { type: "string", maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH } },
          { name: "startDate", in: "query", schema: { type: "string", format: "date-time" } },
          { name: "endDate", in: "query", schema: { type: "string", format: "date-time" } },
        ],
        responses: {
          "200": { description: "Product inventory transaction history.", content: { "application/json": { schema: ref("InventoryTransactionList") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/inventory/{productId}/add-stock": {
      post: {
        tags: ["Inventory"],
        operationId: "addInventoryStock",
        summary: "Add stock for a product",
        description: "ADMIN-only. Requires `inventory:update` permission. Creates an inventory record if missing and records a STOCK_ADDED transaction.",
        security: bearerSecurity,
        parameters: [{ $ref: "#/components/parameters/InventoryProductId" }],
        requestBody: { required: true, content: { "application/json": { schema: ref("AddStockRequest") } } },
        responses: {
          "200": { description: "Stock added.", content: { "application/json": { schema: { type: "object", properties: { message: { type: "string" }, data: ref("Inventory") } } } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/inventory/{productId}/remove-stock": {
      post: {
        tags: ["Inventory"],
        operationId: "removeInventoryStock",
        summary: "Remove stock for a product",
        description: "ADMIN-only. Requires `inventory:update` permission. Prevents negative stock and records a STOCK_REMOVED transaction.",
        security: bearerSecurity,
        parameters: [{ $ref: "#/components/parameters/InventoryProductId" }],
        requestBody: { required: true, content: { "application/json": { schema: ref("RemoveStockRequest") } } },
        responses: {
          "200": { description: "Stock removed.", content: { "application/json": { schema: { type: "object", properties: { message: { type: "string" }, data: ref("Inventory") } } } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/inventory/{productId}/adjust-stock": {
      post: {
        tags: ["Inventory"],
        operationId: "adjustInventoryStock",
        summary: "Adjust stock for a product",
        description: "ADMIN-only. Requires `inventory:adjust` permission. Supports positive and negative adjustments while preventing negative stock.",
        security: bearerSecurity,
        parameters: [{ $ref: "#/components/parameters/InventoryProductId" }],
        requestBody: { required: true, content: { "application/json": { schema: ref("AdjustStockRequest") } } },
        responses: {
          "200": { description: "Stock adjusted.", content: { "application/json": { schema: { type: "object", properties: { message: { type: "string" }, data: ref("Inventory") } } } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/cart": {
      get: {
        tags: ["Cart"],
        operationId: "getMyCart",
        summary: "Get my cart",
        description: "Customer-only (`USER` role). Returns the authenticated user's cart with live product prices, images, availability, and backend-calculated totals.",
        security: bearerSecurity,
        responses: {
          "200": { description: "Authenticated user's cart.", content: { "application/json": { schema: ref("Cart") } } },
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "500": responseRef("InternalServerError"),
        },
      },
      delete: {
        tags: ["Cart"],
        operationId: "clearMyCart",
        summary: "Clear my cart",
        description: "Customer-only (`USER` role). Removes all items from the authenticated user's cart.",
        security: bearerSecurity,
        responses: {
          "200": { description: "Cart cleared.", content: { "application/json": { schema: { type: "object", properties: { message: { type: "string" } } } } } },
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/cart/items": {
      post: {
        tags: ["Cart"],
        operationId: "addCartItem",
        summary: "Add an item to my cart",
        description: "Customer-only (`USER` role). Creates the cart if missing, increments quantity if product already exists, validates product availability and stock (without reserving).",
        security: bearerSecurity,
        requestBody: { required: true, content: { "application/json": { schema: ref("AddCartItemRequest") } } },
        responses: {
          "200": { description: "Updated cart.", content: { "application/json": { schema: { type: "object", properties: { message: { type: "string" }, data: ref("Cart") } } } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/cart/items/{productId}": {
      patch: {
        tags: ["Cart"],
        operationId: "updateCartItemQuantity",
        summary: "Update cart item quantity",
        description: "Customer-only (`USER` role). Replaces the quantity of an existing item in the authenticated user's cart after validating availability and stock.",
        security: bearerSecurity,
        parameters: [{ $ref: "#/components/parameters/CartProductId" }],
        requestBody: { required: true, content: { "application/json": { schema: ref("UpdateCartItemRequest") } } },
        responses: {
          "200": { description: "Updated cart.", content: { "application/json": { schema: { type: "object", properties: { message: { type: "string" }, data: ref("Cart") } } } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
      delete: {
        tags: ["Cart"],
        operationId: "removeCartItem",
        summary: "Remove an item from my cart",
        description: "Customer-only (`USER` role). Removes the specified product from the authenticated user's cart.",
        security: bearerSecurity,
        parameters: [{ $ref: "#/components/parameters/CartProductId" }],
        responses: {
          "200": { description: "Updated cart.", content: { "application/json": { schema: { type: "object", properties: { message: { type: "string" }, data: ref("Cart") } } } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/orders": {
      post: {
        tags: ["Orders"],
        operationId: "createOrder",
        summary: "Create an order from my cart",
        description: "Customer-only (`USER` role). Creates an order from the authenticated user's cart with backend-calculated prices, snapshots, inventory reservation, and optional idempotencyKey.",
        security: bearerSecurity,
        requestBody: { required: true, content: { "application/json": { schema: ref("CreateOrderRequest") } } },
        responses: {
          "201": { description: "Order created.", content: { "application/json": { schema: { type: "object", properties: { message: { type: "string" }, data: ref("OrderDetail") } } } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
      get: {
        tags: ["Orders"],
        operationId: "listMyOrders",
        summary: "List my orders",
        description: "Customer-only (`USER` role). Returns paginated orders belonging to the authenticated user.",
        security: bearerSecurity,
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: APP_CONSTANTS.ORDER_DEFAULT_PAGE } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: APP_CONSTANTS.ORDER_MAX_LIMIT, default: APP_CONSTANTS.ORDER_DEFAULT_LIMIT } },
          { name: "status", in: "query", schema: ref("OrderStatus") },
          { name: "paymentStatus", in: "query", schema: ref("PaymentStatus") },
          { name: "sortOrder", in: "query", schema: { type: "string", enum: ["asc", "desc"], default: "desc" } },
        ],
        responses: {
          "200": { description: "Paginated customer orders.", content: { "application/json": { schema: ref("OrderList") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/orders/{orderId}": {
      get: {
        tags: ["Orders"],
        operationId: "getMyOrderById",
        summary: "Get my order details",
        description: "Customer-only (`USER` role). Returns full details only if the order belongs to the authenticated user.",
        security: bearerSecurity,
        parameters: [{ $ref: "#/components/parameters/OrderId" }],
        responses: {
          "200": { description: "Order details.", content: { "application/json": { schema: ref("OrderDetail") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/orders/{orderId}/history": {
      get: {
        tags: ["Orders"],
        operationId: "getMyOrderHistory",
        summary: "Get my order status history",
        description: "Customer-only (`USER` role). Returns paginated status history only if the order belongs to the authenticated user.",
        security: bearerSecurity,
        parameters: [
          { $ref: "#/components/parameters/OrderId" },
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: APP_CONSTANTS.ORDER_DEFAULT_PAGE } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: APP_CONSTANTS.ORDER_MAX_LIMIT, default: APP_CONSTANTS.ORDER_DEFAULT_LIMIT } },
          { name: "sortOrder", in: "query", schema: { type: "string", enum: ["asc", "desc"], default: "asc" } },
        ],
        responses: {
          "200": { description: "Paginated order status history.", content: { "application/json": { schema: ref("OrderStatusHistoryList") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/orders/{orderId}/cancel": {
      patch: {
        tags: ["Orders"],
        operationId: "cancelMyOrder",
        summary: "Cancel my order",
        description: "Customer-only (`USER` role). Cancels an eligible order and releases reserved inventory once.",
        security: bearerSecurity,
        parameters: [{ $ref: "#/components/parameters/OrderId" }],
        requestBody: { required: false, content: { "application/json": { schema: ref("CancelOrderRequest") } } },
        responses: {
          "200": { description: "Order cancelled.", content: { "application/json": { schema: { type: "object", properties: { message: { type: "string" }, data: ref("OrderDetail") } } } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "409": responseRef("Conflict"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/admin/orders": {
      get: {
        tags: ["Orders"],
        operationId: "listAdminOrders",
        summary: "List all orders (ADMIN)",
        description: "ADMIN-only. Requires `orders:read` permission. Supports search, status/payment filters, date range, and pagination.",
        security: bearerSecurity,
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: APP_CONSTANTS.ORDER_DEFAULT_PAGE } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: APP_CONSTANTS.ORDER_MAX_LIMIT, default: APP_CONSTANTS.ORDER_DEFAULT_LIMIT } },
          { name: "search", in: "query", schema: { type: "string", maxLength: 100 } },
          { name: "status", in: "query", schema: ref("OrderStatus") },
          { name: "paymentStatus", in: "query", schema: ref("PaymentStatus") },
          { name: "startDate", in: "query", schema: { type: "string", format: "date-time" } },
          { name: "endDate", in: "query", schema: { type: "string", format: "date-time" } },
          { name: "sortOrder", in: "query", schema: { type: "string", enum: ["asc", "desc"], default: "desc" } },
        ],
        responses: {
          "200": { description: "Paginated orders list.", content: { "application/json": { schema: ref("OrderList") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/admin/orders/{orderId}": {
      get: {
        tags: ["Orders"],
        operationId: "getAdminOrderById",
        summary: "Get order details (ADMIN)",
        description: "ADMIN-only. Requires `orders:read` permission.",
        security: bearerSecurity,
        parameters: [{ $ref: "#/components/parameters/OrderId" }],
        responses: {
          "200": { description: "Admin order details.", content: { "application/json": { schema: ref("AdminOrderDetail") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/admin/orders/{orderId}/history": {
      get: {
        tags: ["Orders"],
        operationId: "getAdminOrderHistory",
        summary: "Get order status history (ADMIN)",
        description: "ADMIN-only. Requires `orders:read` permission. Returns paginated status history for any order.",
        security: bearerSecurity,
        parameters: [
          { $ref: "#/components/parameters/OrderId" },
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: APP_CONSTANTS.ORDER_DEFAULT_PAGE } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: APP_CONSTANTS.ORDER_MAX_LIMIT, default: APP_CONSTANTS.ORDER_DEFAULT_LIMIT } },
          { name: "sortOrder", in: "query", schema: { type: "string", enum: ["asc", "desc"], default: "asc" } },
        ],
        responses: {
          "200": { description: "Paginated order status history.", content: { "application/json": { schema: ref("OrderStatusHistoryList") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/admin/orders/{orderId}/status": {
      patch: {
        tags: ["Orders"],
        operationId: "updateOrderStatus",
        summary: "Update order status (ADMIN)",
        description: "ADMIN-only. Requires `orders:update` permission. Enforces valid lifecycle transitions and records immutable status history.",
        security: bearerSecurity,
        parameters: [{ $ref: "#/components/parameters/OrderId" }],
        requestBody: { required: true, content: { "application/json": { schema: ref("UpdateOrderStatusRequest") } } },
        responses: {
          "200": { description: "Order status updated.", content: { "application/json": { schema: { type: "object", properties: { message: { type: "string" }, data: ref("AdminOrderDetail") } } } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "409": responseRef("Conflict"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/admin/orders/{orderId}/cancel": {
      patch: {
        tags: ["Orders"],
        operationId: "cancelOrderAsAdmin",
        summary: "Cancel an order (ADMIN)",
        description: "ADMIN-only. Requires `orders:update` permission. Uses the same cancellation and inventory-release rules as customer cancellation.",
        security: bearerSecurity,
        parameters: [{ $ref: "#/components/parameters/OrderId" }],
        requestBody: { required: false, content: { "application/json": { schema: ref("CancelOrderRequest") } } },
        responses: {
          "200": { description: "Order cancelled.", content: { "application/json": { schema: { type: "object", properties: { message: { type: "string" }, data: ref("AdminOrderDetail") } } } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "409": responseRef("Conflict"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/admin/orders/audit-logs": {
      get: {
        tags: ["Orders"],
        operationId: "listAdminOrderAuditLogs",
        summary: "List order audit logs",
        description:
          "ADMIN-only endpoint requiring orders:read. Returns append-only order audit entries from ALL actors (CUSTOMER, ADMIN, WEBHOOK, SYSTEM).",
        security: bearerSecurity,
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
          { name: "orderId", in: "query", schema: { type: "string" } },
          { name: "action", in: "query", schema: { type: "string" } },
          { name: "actorId", in: "query", schema: { type: "string" } },
          { name: "startDate", in: "query", schema: { type: "string", format: "date-time" } },
          { name: "endDate", in: "query", schema: { type: "string", format: "date-time" } },
          { name: "sortOrder", in: "query", schema: { type: "string", enum: ["asc", "desc"], default: "desc" } },
        ],
        responses: {
          "200": { description: "Paginated order audit logs." },
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/payments/admin/audit-logs": {
      get: {
        tags: ["Payments"],
        operationId: "listAdminPaymentAuditLogs",
        summary: "List payment audit logs",
        description:
          "ADMIN-only endpoint requiring payments:read. Returns append-only payment, refund, and webhook audit entries from ALL actors (CUSTOMER, ADMIN, WEBHOOK, SYSTEM).",
        security: bearerSecurity,
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
          { name: "entityType", in: "query", schema: { type: "string", enum: ["PAYMENT", "REFUND", "WEBHOOK_EVENT"] } },
          { name: "entityId", in: "query", schema: { type: "string" } },
          { name: "action", in: "query", schema: { type: "string" } },
          { name: "actorId", in: "query", schema: { type: "string" } },
          { name: "startDate", in: "query", schema: { type: "string", format: "date-time" } },
          { name: "endDate", in: "query", schema: { type: "string", format: "date-time" } },
          { name: "sortOrder", in: "query", schema: { type: "string", enum: ["asc", "desc"], default: "desc" } },
        ],
        responses: {
          "200": { description: "Paginated payment audit logs." },
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/payments/providers": {
      get: {
        tags: ["Payments"],
        operationId: "listAvailablePaymentProviders",
        summary: "List available payment providers",
        description:
          "Returns configured payment providers, supported currencies, and non-secret public SDK metadata.",
        responses: {
          "200": {
            description: "Available payment providers.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    data: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          code: { type: "string", enum: [...PAYMENT_PROVIDER_VALUES] },
                          enabled: { type: "boolean" },
                          supportedCurrencies: {
                            type: "array",
                            items: { type: "string" },
                          },
                          publicConfig: { type: "object" },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/payments": {
      post: {
        tags: ["Payments"],
        operationId: "createPayment",
        summary: "Initiate payment for an order",
        description: "Customer-only (`USER` role). Calculates payable amount from the database order record and creates a checkout session with the selected provider (`RAZORPAY`, `STRIPE`, or `PAYPAL`).",
        security: bearerSecurity,
        requestBody: { required: true, content: { "application/json": { schema: ref("CreatePaymentRequest") } } },
        responses: {
          "201": { description: "Payment initiated.", content: { "application/json": { schema: { type: "object", properties: { message: { type: "string" }, data: ref("PaymentCheckoutResponse") } } } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "409": responseRef("Conflict"),
          "503": { description: "Selected payment provider is not configured." },
        },
      },
    },
    "/payments/order/{orderId}": {
      get: {
        tags: ["Payments"],
        operationId: "listMyOrderPayments",
        summary: "List payment attempts for my order",
        description: "Customer-only (`USER` role). Returns all payment attempts belonging to the authenticated user's order.",
        security: bearerSecurity,
        parameters: [{ $ref: "#/components/parameters/OrderId" }],
        responses: {
          "200": { description: "Order payment attempts.", content: { "application/json": { schema: { type: "object", properties: { data: { type: "array", items: ref("PaymentSummary") } } } } } },
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
        },
      },
    },
    "/payments/{paymentId}": {
      get: {
        tags: ["Payments"],
        operationId: "getMyPaymentById",
        summary: "Get my payment details",
        description: "Customer-only (`USER` role). Returns full payment attempt details including transactions, refunds, and status history.",
        security: bearerSecurity,
        parameters: [{ $ref: "#/components/parameters/PaymentId" }],
        responses: {
          "200": { description: "Payment details.", content: { "application/json": { schema: ref("PaymentDetail") } } },
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
        },
      },
    },
    "/payments/{paymentId}/verify": {
      post: {
        tags: ["Payments"],
        operationId: "verifyPayment",
        summary: "Verify checkout payment",
        description: "Customer-only (`USER` role). Verifies provider signature/status, validates exact amount and currency against DB, updates payment & order status atomically.",
        security: bearerSecurity,
        parameters: [{ $ref: "#/components/parameters/PaymentId" }],
        requestBody: { required: true, content: { "application/json": { schema: ref("VerifyPaymentRequest") } } },
        responses: {
          "200": { description: "Payment verified.", content: { "application/json": { schema: { type: "object", properties: { message: { type: "string" }, data: ref("PaymentDetail") } } } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "409": responseRef("Conflict"),
        },
      },
    },
    "/payments/admin": {
      get: {
        tags: ["Payments"],
        operationId: "listAdminPayments",
        summary: "List all payments (ADMIN)",
        description: "ADMIN-only. Requires `payments:read` permission.",
        security: bearerSecurity,
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: PAYMENT_CONSTANTS.DEFAULT_PAGE } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: PAYMENT_CONSTANTS.MAX_LIMIT, default: PAYMENT_CONSTANTS.DEFAULT_LIMIT } },
          { name: "provider", in: "query", schema: ref("PaymentProvider") },
          { name: "status", in: "query", schema: ref("PaymentAttemptStatus") },
          { name: "orderId", in: "query", schema: { type: "string" } },
          { name: "sortOrder", in: "query", schema: { type: "string", enum: ["asc", "desc"], default: "desc" } },
        ],
        responses: {
          "200": { description: "Paginated payments list.", content: { "application/json": { schema: ref("PaymentList") } } },
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
        },
      },
    },
    "/payments/admin/reconcile": {
      post: {
        tags: ["Payments"],
        operationId: "reconcilePayments",
        summary: "Reconcile stale payments and refunds (ADMIN)",
        description: "ADMIN-only. Requires `payments:refund` permission. Idempotently checks stale pending payments and pending refunds with provider APIs.",
        security: bearerSecurity,
        responses: {
          "200": { description: "Reconciliation completed." },
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
        },
      },
    },
    "/payments/admin/{paymentId}": {
      get: {
        tags: ["Payments"],
        operationId: "getAdminPaymentById",
        summary: "Get payment details (ADMIN)",
        description: "ADMIN-only. Requires `payments:read` permission.",
        security: bearerSecurity,
        parameters: [{ $ref: "#/components/parameters/PaymentId" }],
        responses: {
          "200": { description: "Payment details.", content: { "application/json": { schema: ref("PaymentDetail") } } },
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
        },
      },
    },
    "/payments/admin/{paymentId}/refunds": {
      post: {
        tags: ["Payments"],
        operationId: "initiateRefund",
        summary: "Initiate full or partial refund (ADMIN)",
        description: "ADMIN-only. Requires `payments:refund` permission. Locks payment row to prevent concurrent over-refunds and logs action in `payment_audit_logs`.",
        security: bearerSecurity,
        parameters: [{ $ref: "#/components/parameters/PaymentId" }],
        requestBody: { required: true, content: { "application/json": { schema: ref("InitiateRefundRequest") } } },
        responses: {
          "201": { description: "Refund initiated.", content: { "application/json": { schema: { type: "object", properties: { message: { type: "string" }, data: ref("Refund") } } } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
        },
      },
      get: {
        tags: ["Payments"],
        operationId: "listRefundsForPayment",
        summary: "List refunds for a payment (ADMIN)",
        description: "ADMIN-only. Requires `payments:read` permission.",
        security: bearerSecurity,
        parameters: [{ $ref: "#/components/parameters/PaymentId" }],
        responses: {
          "200": { description: "Refunds list.", content: { "application/json": { schema: { type: "object", properties: { data: { type: "array", items: ref("Refund") } } } } } },
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
        },
      },
    },
    "/payments/webhooks/razorpay": {
      post: {
        tags: ["Payments"],
        operationId: "razorpayWebhook",
        summary: "Razorpay webhook receiver",
        description: "Public endpoint verified using `x-razorpay-signature` HMAC-SHA256 over the raw request body. Deduplicated by `(provider, eventId)`.",
        responses: {
          "200": { description: "Webhook acknowledged." },
          "400": responseRef("BadRequest"),
        },
      },
    },
    "/payments/webhooks/stripe": {
      post: {
        tags: ["Payments"],
        operationId: "stripeWebhook",
        summary: "Stripe webhook receiver",
        description: "Public endpoint verified using `stripe-signature` via official Stripe SDK over the raw request body. Deduplicated by `(provider, eventId)`.",
        responses: {
          "200": { description: "Webhook acknowledged." },
          "400": responseRef("BadRequest"),
        },
      },
    },
    "/payments/webhooks/paypal": {
      post: {
        tags: ["Payments"],
        operationId: "paypalWebhook",
        summary: "PayPal webhook receiver",
        description: "Public endpoint verified via PayPal `/v1/notifications/verify-webhook-signature`. Deduplicated by `(provider, eventId)`.",
        responses: {
          "200": { description: "Webhook acknowledged." },
          "400": responseRef("BadRequest"),
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        description: "Paste the access token returned by an Auth endpoint.",
      },
    },
    parameters: {
      AddressId: addressIdParameter,
      PaymentId: {
        name: "paymentId",
        in: "path",
        required: true,
        description: "Internal payment attempt ID.",
        schema: {
          type: "string",
          minLength: 1,
          maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH,
        },
      },
      InventoryProductId: {
        name: "productId",
        in: "path",
        required: true,
        description: "ID of the product whose inventory is being managed.",
        schema: {
          type: "string",
          minLength: VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH,
          maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH,
        },
      },
      CartProductId: {
        name: "productId",
        in: "path",
        required: true,
        description: "ID of the product in the authenticated user's cart.",
        schema: {
          type: "string",
          minLength: VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH,
          maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH,
        },
      },
      OrderId: {
        name: "orderId",
        in: "path",
        required: true,
        description: "ID of the order.",
        schema: {
          type: "string",
          minLength: VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH,
          maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH,
        },
      },
    },
    responses: {
      BadRequest: {
        description: "Request validation failed.",
        content: {
          "application/json": { schema: ref("ApiError") },
        },
      },
      Unauthorized: {
        description: "Authentication failed or the credentials/token are invalid.",
        content: {
          "application/json": { schema: ref("ApiError") },
        },
      },
      Forbidden: {
        description: "The authenticated user lacks the required permission.",
        content: {
          "application/json": { schema: ref("ApiError") },
        },
      },
      NotFound: {
        description: "The requested resource was not found or is not owned by the user.",
        content: {
          "application/json": { schema: ref("ApiError") },
        },
      },
      Conflict: {
        description: "A user with the supplied email or phone already exists.",
        content: {
          "application/json": { schema: ref("ApiError") },
        },
      },
      InternalServerError: {
        description: "Unexpected server error.",
        content: {
          "application/json": { schema: ref("ApiError") },
        },
      },
    },
    schemas: {
      ApiError: {
        type: "object",
        required: ["error"],
        properties: {
          error: { type: "string" },
          details: {
            type: "array",
            items: ref("ValidationIssue"),
          },
        },
      },
      DeleteConfirmation: {
        type: "object",
        required: ["success", "message", "data"],
        properties: {
          success: { type: "boolean", enum: [true] },
          message: { type: "string" },
          data: { type: "string", nullable: true, enum: [null] },
        },
      },
      ProductCore: {
        type: "object",
        required: ["id", "name", "slug", "sku", "price", "categoryId", "category", "primaryImage", "status", "isFeatured", "createdAt", "updatedAt"],
        properties: {
          id: { type: "string", maxLength: 30 },
          name: { type: "string", maxLength: 200 },
          slug: { type: "string", maxLength: 200 },
          sku: { type: "string", maxLength: 100 },
          description: { type: "string", nullable: true, maxLength: 10000 },
          shortDescription: { type: "string", nullable: true, maxLength: 500 },
          brand: { type: "string", nullable: true, maxLength: 100 },
          price: { type: "string", description: "Fixed-point decimal serialized with two decimal places." },
          compareAtPrice: { type: "string", nullable: true, description: "Fixed-point decimal serialized with two decimal places." },
          categoryId: { type: "integer", minimum: 1 },
          category: {
            type: "object",
            required: ["name", "slug", "isActive"],
            properties: {
              name: { type: "string" },
              slug: { type: "string" },
              isActive: { type: "boolean" },
            },
          },
          primaryImage: { allOf: [ref("ProductImageSummary")], nullable: true },
          status: { type: "string", enum: ["DRAFT", "ACTIVE", "ARCHIVED"] },
          isFeatured: { type: "boolean" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      Product: {
        allOf: [
          ref("ProductCore"),
          {
            type: "object",
            required: ["images"],
            properties: {
              images: { type: "array", items: ref("ProductImageSummary") },
            },
          },
        ],
      },
      ProductListItem: ref("ProductCore"),
      ProductList: {
        type: "object",
        required: ["data", "pagination"],
        properties: {
          data: { type: "array", items: ref("ProductListItem") },
          pagination: {
            type: "object",
            required: ["page", "limit", "total", "totalPages"],
            properties: {
              page: { type: "integer", minimum: 1 },
              limit: { type: "integer", minimum: 1 },
              total: { type: "integer", minimum: 0 },
              totalPages: { type: "integer", minimum: 0 },
            },
          },
        },
      },
      ProductImageSummary: {
        type: "object",
        required: ["id", "imageUrl", "altText", "isPrimary", "position"],
        properties: {
          id: { type: "string", maxLength: 30 },
          imageUrl: { type: "string", format: "uri", maxLength: 1000 },
          altText: { type: "string", nullable: true, maxLength: 255 },
          isPrimary: { type: "boolean" },
          position: { type: "integer", minimum: 0 },
        },
      },
      ProductImage: {
        type: "object",
        required: ["id", "productId", "imageUrl", "altText", "isPrimary", "position", "createdAt", "updatedAt"],
        properties: {
          id: { type: "string", maxLength: 30 },
          productId: { type: "string", maxLength: 30 },
          imageUrl: { type: "string", format: "uri", maxLength: 1000 },
          altText: { type: "string", nullable: true, maxLength: 255 },
          isPrimary: { type: "boolean" },
          position: { type: "integer", minimum: 0 },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      ProductImageList: {
        type: "object",
        required: ["data"],
        properties: {
          data: { type: "array", items: ref("ProductImage") },
        },
      },
      UploadProductImagesRequest: {
        type: "object",
        required: ["images"],
        properties: {
          images: {
            type: "array",
            minItems: 1,
            maxItems: 5,
            items: { type: "string", format: "binary" },
            description: "JPEG, PNG, or WebP files; maximum 5 MiB each.",
          },
          altTexts: {
            type: "string",
            description: "Optional JSON array of alt text values, one per uploaded image.",
            example: "[\"Front view\", \"Side view\"]",
          },
        },
      },
      UpdateProductImageRequest: {
        type: "object",
        minProperties: 1,
        additionalProperties: false,
        properties: {
          altText: { type: "string", nullable: true, maxLength: 255 },
          position: { type: "integer", minimum: 0, maximum: 4294967295 },
        },
      },
      ReorderProductImagesRequest: {
        type: "object",
        required: ["imageIds"],
        additionalProperties: false,
        properties: {
          imageIds: {
            type: "array",
            minItems: 1,
            maxItems: 20,
            uniqueItems: true,
            items: { type: "string", maxLength: 30 },
          },
        },
      },
      CreateProductRequest: {
        type: "object",
        required: ["name", "sku", "price", "categoryId"],
        additionalProperties: false,
        properties: {
          name: { type: "string", minLength: 1, maxLength: 200 },
          slug: { type: "string", minLength: 1, maxLength: 200, pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" },
          sku: { type: "string", minLength: 1, maxLength: 100 },
          description: { type: "string", nullable: true, maxLength: 10000 },
          shortDescription: { type: "string", nullable: true, maxLength: 500 },
          brand: { type: "string", nullable: true, maxLength: 100 },
          price: { type: "string", pattern: "^(?:0|[1-9][0-9]*)(?:\\.[0-9]{1,2})?$" },
          compareAtPrice: { type: "string", nullable: true, pattern: "^(?:0|[1-9][0-9]*)(?:\\.[0-9]{1,2})?$" },
          categoryId: { type: "integer", minimum: 1 },
          status: { type: "string", enum: ["DRAFT", "ACTIVE", "ARCHIVED"], default: "DRAFT" },
          isFeatured: { type: "boolean", default: false },
        },
      },
      UpdateProductRequest: {
        type: "object",
        minProperties: 1,
        additionalProperties: false,
        properties: {
          name: { type: "string", minLength: 1, maxLength: 200 },
          slug: { type: "string", minLength: 1, maxLength: 200, pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" },
          sku: { type: "string", minLength: 1, maxLength: 100 },
          description: { type: "string", nullable: true, maxLength: 10000 },
          shortDescription: { type: "string", nullable: true, maxLength: 500 },
          brand: { type: "string", nullable: true, maxLength: 100 },
          price: { type: "string", pattern: "^(?:0|[1-9][0-9]*)(?:\\.[0-9]{1,2})?$" },
          compareAtPrice: { type: "string", nullable: true, pattern: "^(?:0|[1-9][0-9]*)(?:\\.[0-9]{1,2})?$" },
          categoryId: { type: "integer", minimum: 1 },
          status: { type: "string", enum: ["DRAFT", "ACTIVE", "ARCHIVED"] },
          isFeatured: { type: "boolean" },
        },
      },
      Category: {
        type: "object",
        required: ["id", "name", "slug", "description", "imageUrl", "parentId", "isActive", "createdAt", "updatedAt"],
        properties: {
          id: { type: "integer", minimum: 1 },
          name: { type: "string", maxLength: 100 },
          slug: { type: "string", maxLength: 120 },
          description: { type: "string", nullable: true, maxLength: 5000 },
          imageUrl: { type: "string", format: "uri", nullable: true, maxLength: 500 },
          parentId: { type: "integer", minimum: 1, nullable: true },
          isActive: { type: "boolean" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      CategoryList: {
        type: "object",
        required: ["data", "pagination"],
        properties: {
          data: { type: "array", items: ref("Category") },
          pagination: {
            type: "object",
            required: ["page", "limit", "total", "totalPages"],
            properties: {
              page: { type: "integer", minimum: 1 },
              limit: { type: "integer", minimum: 1 },
              total: { type: "integer", minimum: 0 },
              totalPages: { type: "integer", minimum: 0 },
            },
          },
        },
      },
      CreateCategoryRequest: {
        type: "object",
        required: ["name"],
        additionalProperties: false,
        properties: {
          name: { type: "string", minLength: 1, maxLength: 100 },
          slug: { type: "string", maxLength: 120, pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" },
          description: { type: "string", nullable: true, maxLength: 5000 },
          imageUrl: { type: "string", format: "uri", nullable: true, maxLength: 500 },
          parentId: { type: "integer", minimum: 1, nullable: true },
          isActive: { type: "boolean", default: true },
        },
      },
      UpdateCategoryRequest: {
        type: "object",
        minProperties: 1,
        additionalProperties: false,
        properties: {
          name: { type: "string", minLength: 1, maxLength: 100 },
          slug: { type: "string", maxLength: 120, pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" },
          description: { type: "string", nullable: true, maxLength: 5000 },
          imageUrl: { type: "string", format: "uri", nullable: true, maxLength: 500 },
          parentId: { type: "integer", minimum: 1, nullable: true },
          isActive: { type: "boolean" },
        },
      },
      ValidationIssue: {
        type: "object",
        required: ["code", "path", "message"],
        properties: {
          code: { type: "string" },
          path: {
            type: "array",
            items: {
              oneOf: [{ type: "string" }, { type: "integer" }],
            },
          },
          message: { type: "string" },
        },
        additionalProperties: true,
      },
      UserStatus: {
        type: "string",
        enum: Object.values(UserStatus),
      },
      AddressType: {
        type: "string",
        enum: Object.values(AddressType),
      },
      User: {
        type: "object",
        required: [
          "id",
          "firstName",
          "lastName",
          "email",
          "phone",
          "status",
          "emailVerified",
          "emailVerifiedAt",
          "phoneVerified",
          "phoneVerifiedAt",
          "avatarUrl",
          "createdAt",
          "updatedAt",
        ],
        properties: {
          id: { type: "string", maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH },
          firstName: {
            type: "string",
            maxLength: VALIDATION_LIMITS.FIRST_NAME_MAX_LENGTH,
          },
          lastName: {
            type: "string",
            nullable: true,
            maxLength: VALIDATION_LIMITS.LAST_NAME_MAX_LENGTH,
          },
          email: {
            type: "string",
            format: "email",
            maxLength: VALIDATION_LIMITS.EMAIL_MAX_LENGTH,
          },
          phone: {
            type: "string",
            nullable: true,
            maxLength: VALIDATION_LIMITS.PHONE_MAX_LENGTH,
          },
          status: ref("UserStatus"),
          emailVerified: { type: "boolean" },
          emailVerifiedAt: {
            type: "string",
            format: "date-time",
            nullable: true,
          },
          phoneVerified: { type: "boolean" },
          phoneVerifiedAt: {
            type: "string",
            format: "date-time",
            nullable: true,
          },
          avatarUrl: {
            type: "string",
            format: "uri",
            nullable: true,
            maxLength: VALIDATION_LIMITS.AVATAR_URL_MAX_LENGTH,
          },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      VerifyOtpRequest: {
        type: "object",
        additionalProperties: false,
        required: ["otp"],
        properties: {
          otp: {
            type: "string",
            pattern: "^\\d{4,10}$",
            example: "482913",
          },
        },
      },
      SendPhoneVerificationRequest: {
        type: "object",
        additionalProperties: false,
        properties: {
          phone: {
            type: "string",
            minLength: VALIDATION_LIMITS.PHONE_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.PHONE_MAX_LENGTH,
            example: "+919876543210",
          },
        },
      },
      SendVerificationResponse: {
        type: "object",
        required: [
          "channel",
          "maskedDestination",
          "expiresInSeconds",
          "resendCooldownSeconds",
          "message",
        ],
        properties: {
          channel: { type: "string", enum: ["EMAIL", "PHONE"] },
          maskedDestination: { type: "string", example: "aa***@example.com" },
          expiresInSeconds: { type: "integer", example: 600 },
          resendCooldownSeconds: { type: "integer", example: 60 },
          message: { type: "string" },
        },
      },
      VerifyOtpResponse: {
        type: "object",
        required: ["channel", "verified", "verifiedAt", "message", "user"],
        properties: {
          channel: { type: "string", enum: ["EMAIL", "PHONE"] },
          verified: { type: "boolean", example: true },
          verifiedAt: { type: "string", format: "date-time" },
          message: { type: "string" },
          user: ref("User"),
        },
      },
      Permission: {
        type: "object",
        required: ["id", "key", "description"],
        properties: {
          id: { type: "string", maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH },
          key: { type: "string", maxLength: 100 },
          description: { type: "string", nullable: true, maxLength: 255 },
        },
      },
      Role: {
        type: "object",
        required: ["id", "name", "description", "permissions"],
        properties: {
          id: { type: "string", maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH },
          name: ref("RoleName"),
          description: { type: "string", nullable: true, maxLength: 255 },
          permissions: {
            type: "array",
            items: ref("Permission"),
          },
        },
      },
      RoleName: {
        type: "string",
        enum: [ROLES.USER, ROLES.ADMIN],
      },
      AdminAccount: {
        allOf: [
          ref("User"),
          {
            type: "object",
            required: ["roles"],
            properties: {
              roles: {
                type: "array",
                items: {
                  type: "object",
                  required: ["assignedAt", "role"],
                  properties: {
                    assignedAt: { type: "string", format: "date-time" },
                    role: ref("Role"),
                  },
                },
              },
            },
          },
        ],
      },
      AdminUserDetails: {
        allOf: [
          ref("AdminAccount"),
          {
            type: "object",
            required: ["addresses"],
            properties: {
              addresses: {
                type: "array",
                items: ref("Address"),
              },
            },
          },
        ],
      },
      AdminUserList: {
        type: "object",
        required: ["data", "pagination"],
        properties: {
          data: { type: "array", items: ref("AdminAccount") },
          pagination: {
            type: "object",
            required: ["page", "limit", "total", "totalPages"],
            properties: {
              page: { type: "integer", minimum: 1 },
              limit: { type: "integer", minimum: 1 },
              total: { type: "integer", minimum: 0 },
              totalPages: { type: "integer", minimum: 0 },
            },
          },
        },
      },
      UpdateAdminProfileRequest: {
        type: "object",
        minProperties: 1,
        additionalProperties: false,
        properties: {
          firstName: { type: "string", minLength: VALIDATION_LIMITS.FIRST_NAME_MIN_LENGTH, maxLength: VALIDATION_LIMITS.FIRST_NAME_MAX_LENGTH },
          lastName: { type: "string", nullable: true, maxLength: VALIDATION_LIMITS.LAST_NAME_MAX_LENGTH },
          phone: { type: "string", nullable: true, minLength: VALIDATION_LIMITS.PHONE_MIN_LENGTH, maxLength: VALIDATION_LIMITS.PHONE_MAX_LENGTH },
          avatarUrl: { type: "string", format: "uri", nullable: true, maxLength: VALIDATION_LIMITS.AVATAR_URL_MAX_LENGTH },
        },
      },
      UpdateStatusRequest: {
        type: "object",
        required: ["status"],
        additionalProperties: false,
        properties: {
          status: { type: "string", enum: [UserStatus.ACTIVE, UserStatus.INACTIVE] },
        },
      },
      CreateAdminUserRequest: {
        type: "object",
        required: ["firstName", "email", "password", "role"],
        additionalProperties: false,
        properties: {
          firstName: { type: "string", minLength: VALIDATION_LIMITS.FIRST_NAME_MIN_LENGTH, maxLength: VALIDATION_LIMITS.FIRST_NAME_MAX_LENGTH },
          lastName: { type: "string", nullable: true, maxLength: VALIDATION_LIMITS.LAST_NAME_MAX_LENGTH },
          email: { type: "string", format: "email", maxLength: VALIDATION_LIMITS.EMAIL_MAX_LENGTH },
          password: { type: "string", minLength: VALIDATION_LIMITS.PASSWORD_MIN_LENGTH, maxLength: VALIDATION_LIMITS.PASSWORD_MAX_LENGTH },
          role: ref("RoleName"),
        },
      },
      UpdateAdminUserRequest: {
        type: "object",
        minProperties: 1,
        additionalProperties: false,
        properties: {
          firstName: { type: "string", minLength: VALIDATION_LIMITS.FIRST_NAME_MIN_LENGTH, maxLength: VALIDATION_LIMITS.FIRST_NAME_MAX_LENGTH },
          lastName: { type: "string", nullable: true, maxLength: VALIDATION_LIMITS.LAST_NAME_MAX_LENGTH },
          email: { type: "string", format: "email", maxLength: VALIDATION_LIMITS.EMAIL_MAX_LENGTH },
          role: ref("RoleName"),
        },
      },
      UserRole: {
        type: "object",
        required: ["userId", "roleId", "assignedAt", "role"],
        properties: {
          userId: {
            type: "string",
            maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH,
          },
          roleId: {
            type: "string",
            maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH,
          },
          assignedAt: { type: "string", format: "date-time" },
          role: ref("Role"),
        },
      },
      CompleteUser: {
        allOf: [
          ref("User"),
          {
            type: "object",
            required: ["addresses", "roles"],
            properties: {
              addresses: {
                type: "array",
                items: ref("Address"),
              },
              roles: {
                type: "array",
                items: ref("UserRole"),
              },
            },
          },
        ],
      },
      Address: {
        type: "object",
        required: [
          "id",
          "type",
          "fullName",
          "phone",
          "addressLine1",
          "addressLine2",
          "landmark",
          "city",
          "state",
          "country",
          "postalCode",
          "isDefault",
          "createdAt",
          "updatedAt",
        ],
        properties: {
          id: { type: "string", maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH },
          type: ref("AddressType"),
          fullName: {
            type: "string",
            maxLength: VALIDATION_LIMITS.ADDRESS_NAME_MAX_LENGTH,
          },
          phone: {
            type: "string",
            maxLength: VALIDATION_LIMITS.PHONE_MAX_LENGTH,
          },
          addressLine1: {
            type: "string",
            maxLength: VALIDATION_LIMITS.ADDRESS_LINE_MAX_LENGTH,
          },
          addressLine2: {
            type: "string",
            nullable: true,
            maxLength: VALIDATION_LIMITS.ADDRESS_LINE_MAX_LENGTH,
          },
          landmark: {
            type: "string",
            nullable: true,
            maxLength: VALIDATION_LIMITS.LANDMARK_MAX_LENGTH,
          },
          city: {
            type: "string",
            maxLength: VALIDATION_LIMITS.LOCALITY_MAX_LENGTH,
          },
          state: {
            type: "string",
            maxLength: VALIDATION_LIMITS.LOCALITY_MAX_LENGTH,
          },
          country: {
            type: "string",
            maxLength: VALIDATION_LIMITS.COUNTRY_MAX_LENGTH,
          },
          postalCode: {
            type: "string",
            maxLength: VALIDATION_LIMITS.POSTAL_CODE_MAX_LENGTH,
          },
          isDefault: { type: "boolean" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      AuthSession: {
        type: "object",
        required: ["user", "accessToken", "tokenType", "expiresIn"],
        properties: {
          user: ref("User"),
          accessToken: {
            type: "string",
            description: "Short-lived JWT access token.",
          },
          tokenType: {
            type: "string",
            enum: [APP_CONSTANTS.BEARER_TOKEN_TYPE],
          },
          expiresIn: {
            type: "integer",
            description: "Access token lifetime in seconds.",
            example: 900,
          },
        },
      },
      RegisterRequest: {
        type: "object",
        additionalProperties: false,
        required: ["firstName", "email", "password"],
        properties: {
          firstName: {
            type: "string",
            minLength: VALIDATION_LIMITS.FIRST_NAME_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.FIRST_NAME_MAX_LENGTH,
          },
          lastName: {
            type: "string",
            nullable: true,
            maxLength: VALIDATION_LIMITS.LAST_NAME_MAX_LENGTH,
          },
          email: {
            type: "string",
            format: "email",
            maxLength: VALIDATION_LIMITS.EMAIL_MAX_LENGTH,
            description: "Normalized to lowercase.",
          },
          phone: {
            type: "string",
            nullable: true,
            minLength: VALIDATION_LIMITS.PHONE_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.PHONE_MAX_LENGTH,
          },
          password: {
            type: "string",
            format: "password",
            minLength: VALIDATION_LIMITS.PASSWORD_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.PASSWORD_MAX_LENGTH,
          },
        },
      },
      LoginRequest: {
        oneOf: [
          {
            type: "object",
            additionalProperties: false,
            required: ["email", "password"],
            properties: {
              email: {
                type: "string",
                format: "email",
                maxLength: VALIDATION_LIMITS.EMAIL_MAX_LENGTH,
              },
              password: {
                type: "string",
                format: "password",
                minLength: VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH,
                maxLength: VALIDATION_LIMITS.PASSWORD_MAX_LENGTH,
              },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["phone", "password"],
            properties: {
              phone: {
                type: "string",
                minLength: VALIDATION_LIMITS.PHONE_MIN_LENGTH,
                maxLength: VALIDATION_LIMITS.PHONE_MAX_LENGTH,
              },
              password: {
                type: "string",
                format: "password",
                minLength: VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH,
                maxLength: VALIDATION_LIMITS.PASSWORD_MAX_LENGTH,
              },
            },
          },
        ],
      },
      RefreshTokenRequest: {
        type: "object",
        additionalProperties: false,
        properties: {
          refreshToken: {
            type: "string",
            minLength: VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.REFRESH_TOKEN_MAX_LENGTH,
          },
        },
      },
      UpdateProfileRequest: {
        type: "object",
        additionalProperties: false,
        properties: {
          firstName: {
            type: "string",
            minLength: VALIDATION_LIMITS.FIRST_NAME_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.FIRST_NAME_MAX_LENGTH,
          },
          lastName: {
            type: "string",
            nullable: true,
            maxLength: VALIDATION_LIMITS.LAST_NAME_MAX_LENGTH,
          },
          phone: {
            type: "string",
            nullable: true,
            minLength: VALIDATION_LIMITS.PHONE_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.PHONE_MAX_LENGTH,
          },
          avatarUrl: {
            type: "string",
            format: "uri",
            nullable: true,
            maxLength: VALIDATION_LIMITS.AVATAR_URL_MAX_LENGTH,
          },
        },
      },
      CreateAddressRequest: {
        type: "object",
        additionalProperties: false,
        required: [
          "fullName",
          "phone",
          "addressLine1",
          "city",
          "state",
          "postalCode",
        ],
        properties: {
          type: {
            allOf: [ref("AddressType")],
            description: "Defaults to HOME.",
            default: AddressType.HOME,
          },
          fullName: {
            type: "string",
            minLength: VALIDATION_LIMITS.ADDRESS_NAME_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.ADDRESS_NAME_MAX_LENGTH,
          },
          phone: {
            type: "string",
            minLength: VALIDATION_LIMITS.PHONE_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.PHONE_MAX_LENGTH,
          },
          addressLine1: {
            type: "string",
            minLength: VALIDATION_LIMITS.ADDRESS_LINE_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.ADDRESS_LINE_MAX_LENGTH,
          },
          addressLine2: {
            type: "string",
            nullable: true,
            maxLength: VALIDATION_LIMITS.ADDRESS_LINE_MAX_LENGTH,
          },
          landmark: {
            type: "string",
            nullable: true,
            maxLength: VALIDATION_LIMITS.LANDMARK_MAX_LENGTH,
          },
          city: {
            type: "string",
            minLength: VALIDATION_LIMITS.LOCALITY_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.LOCALITY_MAX_LENGTH,
          },
          state: {
            type: "string",
            minLength: VALIDATION_LIMITS.LOCALITY_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.LOCALITY_MAX_LENGTH,
          },
          country: {
            type: "string",
            minLength: VALIDATION_LIMITS.COUNTRY_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.COUNTRY_MAX_LENGTH,
            default: APP_CONSTANTS.DEFAULT_COUNTRY,
          },
          postalCode: {
            type: "string",
            minLength: VALIDATION_LIMITS.POSTAL_CODE_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.POSTAL_CODE_MAX_LENGTH,
          },
          isDefault: {
            type: "boolean",
            default: APP_CONSTANTS.DEFAULT_ADDRESS_IS_DEFAULT,
          },
        },
      },
      UpdateAddressRequest: {
        type: "object",
        additionalProperties: false,
        properties: {
          type: ref("AddressType"),
          fullName: {
            type: "string",
            minLength: VALIDATION_LIMITS.ADDRESS_NAME_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.ADDRESS_NAME_MAX_LENGTH,
          },
          phone: {
            type: "string",
            minLength: VALIDATION_LIMITS.PHONE_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.PHONE_MAX_LENGTH,
          },
          addressLine1: {
            type: "string",
            minLength: VALIDATION_LIMITS.ADDRESS_LINE_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.ADDRESS_LINE_MAX_LENGTH,
          },
          addressLine2: {
            type: "string",
            nullable: true,
            maxLength: VALIDATION_LIMITS.ADDRESS_LINE_MAX_LENGTH,
          },
          landmark: {
            type: "string",
            nullable: true,
            maxLength: VALIDATION_LIMITS.LANDMARK_MAX_LENGTH,
          },
          city: {
            type: "string",
            minLength: VALIDATION_LIMITS.LOCALITY_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.LOCALITY_MAX_LENGTH,
          },
          state: {
            type: "string",
            minLength: VALIDATION_LIMITS.LOCALITY_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.LOCALITY_MAX_LENGTH,
          },
          country: {
            type: "string",
            minLength: VALIDATION_LIMITS.COUNTRY_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.COUNTRY_MAX_LENGTH,
          },
          postalCode: {
            type: "string",
            minLength: VALIDATION_LIMITS.POSTAL_CODE_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.POSTAL_CODE_MAX_LENGTH,
          },
          isDefault: { type: "boolean" },
        },
      },
      InventoryStockStatus: {
        type: "string",
        enum: ["IN_STOCK", "LOW_STOCK", "OUT_OF_STOCK"],
      },
      InventoryTransactionType: {
        type: "string",
        enum: Object.values(InventoryTransactionType),
      },
      Inventory: {
        type: "object",
        properties: {
          id: { type: "string" },
          productId: { type: "string" },
          product: {
            type: "object",
            properties: {
              id: { type: "string" },
              name: { type: "string" },
              sku: { type: "string" },
              status: { type: "string" },
            },
          },
          totalStock: { type: "integer", minimum: 0 },
          reservedStock: { type: "integer", minimum: 0 },
          availableStock: { type: "integer", minimum: 0 },
          lowStockThreshold: { type: "integer", minimum: 0 },
          stockStatus: ref("InventoryStockStatus"),
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      InventoryTransaction: {
        type: "object",
        properties: {
          id: { type: "string" },
          productId: { type: "string" },
          product: {
            type: "object",
            properties: {
              id: { type: "string" },
              name: { type: "string" },
              sku: { type: "string" },
            },
          },
          type: ref("InventoryTransactionType"),
          quantity: { type: "integer" },
          previousStock: { type: "integer" },
          newStock: { type: "integer" },
          reason: { type: "string", nullable: true },
          adminId: { type: "string", nullable: true },
          admin: {
            type: "object",
            nullable: true,
            properties: {
              id: { type: "string" },
              firstName: { type: "string" },
              lastName: { type: "string", nullable: true },
              email: { type: "string", format: "email" },
            },
          },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      InventoryDetail: {
        allOf: [
          ref("Inventory"),
          {
            type: "object",
            properties: {
              recentTransactions: {
                type: "array",
                items: ref("InventoryTransaction"),
              },
            },
          },
        ],
      },
      InventoryList: {
        type: "object",
        properties: {
          data: { type: "array", items: ref("Inventory") },
          pagination: {
            type: "object",
            properties: {
              page: { type: "integer" },
              limit: { type: "integer" },
              total: { type: "integer" },
              totalPages: { type: "integer" },
            },
          },
        },
      },
      LowStockInventoryItem: {
        type: "object",
        properties: {
          id: { type: "string" },
          productId: { type: "string" },
          productName: { type: "string" },
          sku: { type: "string" },
          availableStock: { type: "integer" },
          reservedStock: { type: "integer" },
          totalStock: { type: "integer" },
          lowStockThreshold: { type: "integer" },
          stockStatus: ref("InventoryStockStatus"),
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      LowStockInventoryList: {
        type: "object",
        properties: {
          data: { type: "array", items: ref("LowStockInventoryItem") },
          pagination: {
            type: "object",
            properties: {
              page: { type: "integer" },
              limit: { type: "integer" },
              total: { type: "integer" },
              totalPages: { type: "integer" },
            },
          },
        },
      },
      InventoryTransactionList: {
        type: "object",
        properties: {
          data: { type: "array", items: ref("InventoryTransaction") },
          pagination: {
            type: "object",
            properties: {
              page: { type: "integer" },
              limit: { type: "integer" },
              total: { type: "integer" },
              totalPages: { type: "integer" },
            },
          },
        },
      },
      AddStockRequest: {
        type: "object",
        additionalProperties: false,
        required: ["quantity"],
        properties: {
          quantity: { type: "integer", minimum: 1 },
          reason: { type: "string", maxLength: APP_CONSTANTS.INVENTORY_REASON_MAX_LENGTH },
          lowStockThreshold: { type: "integer", minimum: 0 },
        },
      },
      RemoveStockRequest: {
        type: "object",
        additionalProperties: false,
        required: ["quantity", "reason"],
        properties: {
          quantity: { type: "integer", minimum: 1 },
          reason: { type: "string", minLength: 1, maxLength: APP_CONSTANTS.INVENTORY_REASON_MAX_LENGTH },
        },
      },
      AdjustStockRequest: {
        type: "object",
        additionalProperties: false,
        required: ["adjustment", "reason"],
        properties: {
          adjustment: { type: "integer", description: "Non-zero integer adjustment (positive or negative)." },
          reason: { type: "string", minLength: 1, maxLength: APP_CONSTANTS.INVENTORY_REASON_MAX_LENGTH },
          lowStockThreshold: { type: "integer", minimum: 0 },
        },
      },
      CartItemAvailabilityStatus: {
        type: "string",
        enum: ["AVAILABLE", "OUT_OF_STOCK", "INSUFFICIENT_STOCK", "UNAVAILABLE"],
      },
      CartItem: {
        type: "object",
        properties: {
          id: { type: "string" },
          productId: { type: "string" },
          productName: { type: "string" },
          slug: { type: "string" },
          sku: { type: "string" },
          imageUrl: { type: "string", nullable: true },
          unitPrice: { type: "string", example: "199.99" },
          quantity: { type: "integer", minimum: 1 },
          subtotal: { type: "string", example: "399.98" },
          availableStock: { type: "integer", nullable: true },
          availabilityStatus: ref("CartItemAvailabilityStatus"),
          isPurchasable: { type: "boolean" },
        },
      },
      Cart: {
        type: "object",
        properties: {
          id: { type: "string", nullable: true },
          items: { type: "array", items: ref("CartItem") },
          totalItems: { type: "integer", minimum: 0 },
          subtotal: { type: "string", example: "399.98" },
          totalAmount: { type: "string", example: "399.98" },
        },
      },
      AddCartItemRequest: {
        type: "object",
        additionalProperties: false,
        required: ["productId", "quantity"],
        properties: {
          productId: { type: "string", minLength: 1, maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH },
          quantity: { type: "integer", minimum: 1, maximum: APP_CONSTANTS.CART_MAX_ITEM_QUANTITY },
        },
      },
      UpdateCartItemRequest: {
        type: "object",
        additionalProperties: false,
        required: ["quantity"],
        properties: {
          quantity: { type: "integer", minimum: 1, maximum: APP_CONSTANTS.CART_MAX_ITEM_QUANTITY },
        },
      },
      OrderStatus: {
        type: "string",
        enum: [...ORDER_STATUS_VALUES],
      },
      OrderStatusActorType: {
        type: "string",
        enum: Object.values(OrderStatusActorType),
      },
      PaymentStatus: {
        type: "string",
        enum: Object.values(PaymentStatus),
      },
      OrderItem: {
        type: "object",
        properties: {
          id: { type: "string" },
          productId: { type: "string" },
          productName: { type: "string" },
          productImage: { type: "string", nullable: true },
          sku: { type: "string", nullable: true },
          unitPrice: { type: "string", example: "199.99" },
          quantity: { type: "integer", minimum: 1 },
          subtotal: { type: "string", example: "399.98" },
        },
      },
      OrderStatusHistoryEntry: {
        type: "object",
        properties: {
          id: { type: "string" },
          orderId: { type: "string" },
          previousStatus: { type: "string", nullable: true },
          newStatus: ref("OrderStatus"),
          actorType: ref("OrderStatusActorType"),
          actorId: { type: "string", nullable: true },
          changedBy: { type: "string", nullable: true },
          reason: { type: "string", nullable: true },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      OrderStatusHistoryList: {
        type: "object",
        properties: {
          data: { type: "array", items: ref("OrderStatusHistoryEntry") },
          pagination: {
            type: "object",
            properties: {
              page: { type: "integer" },
              limit: { type: "integer" },
              total: { type: "integer" },
              totalPages: { type: "integer" },
            },
          },
        },
      },
      OrderSummary: {
        type: "object",
        properties: {
          id: { type: "string" },
          orderNumber: { type: "string" },
          status: ref("OrderStatus"),
          paymentStatus: ref("PaymentStatus"),
          subtotal: { type: "string" },
          discountAmount: { type: "string" },
          shippingAmount: { type: "string" },
          totalAmount: { type: "string" },
          currency: { type: "string" },
          cancelledAt: { type: "string", format: "date-time", nullable: true },
          cancellationReason: { type: "string", nullable: true },
          items: { type: "array", items: ref("OrderItem") },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      OrderDetail: {
        allOf: [
          ref("OrderSummary"),
          {
            type: "object",
            properties: {
              shippingAddress: { type: "object" },
              billingAddress: { type: "object", nullable: true },
              notes: { type: "string", nullable: true },
              statusHistory: { type: "array", items: ref("OrderStatusHistoryEntry") },
            },
          },
        ],
      },
      AdminOrderDetail: {
        allOf: [
          ref("OrderDetail"),
          {
            type: "object",
            properties: {
              customer: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  firstName: { type: "string" },
                  lastName: { type: "string", nullable: true },
                  email: { type: "string", format: "email" },
                },
              },
            },
          },
        ],
      },
      OrderList: {
        type: "object",
        properties: {
          data: { type: "array", items: ref("OrderSummary") },
          pagination: {
            type: "object",
            properties: {
              page: { type: "integer" },
              limit: { type: "integer" },
              total: { type: "integer" },
              totalPages: { type: "integer" },
            },
          },
        },
      },
      CreateOrderRequest: {
        type: "object",
        additionalProperties: false,
        required: ["shippingAddressId"],
        properties: {
          shippingAddressId: { type: "string", minLength: 1, maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH },
          billingAddressId: { type: "string", minLength: 1, maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH },
          notes: { type: "string", maxLength: APP_CONSTANTS.ORDER_NOTES_MAX_LENGTH },
          idempotencyKey: { type: "string", minLength: 1, maxLength: APP_CONSTANTS.ORDER_IDEMPOTENCY_KEY_MAX_LENGTH },
        },
      },
      CancelOrderRequest: {
        type: "object",
        additionalProperties: false,
        properties: {
          reason: { type: "string", minLength: 1, maxLength: APP_CONSTANTS.ORDER_CANCELLATION_REASON_MAX_LENGTH },
        },
      },
      UpdateOrderStatusRequest: {
        type: "object",
        additionalProperties: false,
        required: ["status"],
        properties: {
          status: ref("OrderStatus"),
          reason: { type: "string", minLength: 1, maxLength: APP_CONSTANTS.ORDER_CANCELLATION_REASON_MAX_LENGTH },
        },
      },
      PaymentProvider: {
        type: "string",
        enum: [...PAYMENT_PROVIDER_VALUES],
      },
      PaymentAttemptStatus: {
        type: "string",
        enum: Object.values(PAYMENT_ATTEMPT_STATUSES),
      },
      RefundStatus: {
        type: "string",
        enum: Object.values(REFUND_STATUSES),
      },
      PaymentSummary: {
        type: "object",
        properties: {
          id: { type: "string" },
          orderId: { type: "string" },
          userId: { type: "string" },
          provider: ref("PaymentProvider"),
          providerOrderId: { type: "string", nullable: true },
          providerPaymentId: { type: "string", nullable: true },
          providerSessionId: { type: "string", nullable: true },
          amount: { type: "string" },
          currency: { type: "string" },
          status: ref("PaymentAttemptStatus"),
          capturedAmount: { type: "string" },
          refundedAmount: { type: "string" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      PaymentDetail: {
        allOf: [
          ref("PaymentSummary"),
          {
            type: "object",
            properties: {
              transactions: { type: "array", items: { type: "object" } },
              refunds: { type: "array", items: ref("Refund") },
              statusHistory: { type: "array", items: { type: "object" } },
            },
          },
        ],
      },
      PaymentCheckoutResponse: {
        type: "object",
        properties: {
          payment: ref("PaymentSummary"),
          checkout: { type: "object", additionalProperties: true },
        },
      },
      PaymentList: {
        type: "object",
        properties: {
          data: { type: "array", items: ref("PaymentSummary") },
          pagination: {
            type: "object",
            properties: {
              page: { type: "integer" },
              limit: { type: "integer" },
              total: { type: "integer" },
              totalPages: { type: "integer" },
            },
          },
        },
      },
      Refund: {
        type: "object",
        properties: {
          id: { type: "string" },
          paymentId: { type: "string" },
          orderId: { type: "string" },
          provider: ref("PaymentProvider"),
          providerRefundId: { type: "string", nullable: true },
          amount: { type: "string" },
          currency: { type: "string" },
          status: ref("RefundStatus"),
          reason: { type: "string", nullable: true },
          idempotencyKey: { type: "string" },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      CreatePaymentRequest: {
        type: "object",
        additionalProperties: false,
        required: ["orderId", "provider"],
        properties: {
          orderId: { type: "string", maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH },
          provider: ref("PaymentProvider"),
          idempotencyKey: { type: "string", maxLength: PAYMENT_CONSTANTS.IDEMPOTENCY_KEY_MAX_LENGTH },
        },
      },
      VerifyPaymentRequest: {
        type: "object",
        additionalProperties: false,
        properties: {
          providerOrderId: { type: "string" },
          providerPaymentId: { type: "string" },
          providerSessionId: { type: "string" },
          signature: { type: "string" },
        },
      },
      InitiateRefundRequest: {
        type: "object",
        additionalProperties: false,
        required: ["idempotencyKey"],
        properties: {
          amount: { type: "string", example: "100.00" },
          reason: { type: "string", maxLength: PAYMENT_CONSTANTS.REASON_MAX_LENGTH },
          idempotencyKey: { type: "string", maxLength: PAYMENT_CONSTANTS.IDEMPOTENCY_KEY_MAX_LENGTH },
        },
      },
      BulkImportJob: {
        type: "object",
        properties: {
          id: { type: "string" },
          adminId: { type: "string" },
          fileName: { type: "string" },
          fileType: { type: "string", enum: ["XLSX", "XLS", "XML", "PDF"] },
          fileSizeBytes: { type: "integer" },
          selectedSheet: { type: "string", nullable: true },
          availableSheets: { type: "array", items: { type: "string" }, nullable: true },
          availableColumns: { type: "array", items: { type: "string" } },
          columnMapping: { type: "object", additionalProperties: { type: "string" }, nullable: true },
          status: { type: "string", enum: ["UPLOADED", "PARSED", "VALIDATED", "QUEUED", "PROCESSING", "COMPLETED", "PARTIALLY_COMPLETED", "FAILED"] },
          duplicatePolicy: { type: "string", enum: ["SKIP", "UPDATE", "REJECT"] },
          updateInventoryOnDuplicate: { type: "boolean" },
          totalRows: { type: "integer" },
          validRows: { type: "integer" },
          invalidRows: { type: "integer" },
          duplicateRows: { type: "integer" },
          successfulRows: { type: "integer" },
          failedRows: { type: "integer" },
          skippedRows: { type: "integer" },
          extractionConfidence: { type: "string", enum: ["HIGH", "MEDIUM", "LOW"], nullable: true },
          requiresManualReview: { type: "boolean" },
          errorMessage: { type: "string", nullable: true },
          startedAt: { type: "string", format: "date-time", nullable: true },
          completedAt: { type: "string", format: "date-time", nullable: true },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      ValidateBulkImportRequest: {
        type: "object",
        properties: {
          columnMapping: { type: "object", additionalProperties: { type: "string" } },
          selectedSheet: { type: "string" },
          duplicatePolicy: { type: "string", enum: ["SKIP", "UPDATE", "REJECT"], default: "SKIP" },
          updateInventoryOnDuplicate: { type: "boolean", default: false },
          approveAllManualReview: { type: "boolean" },
          corrections: {
            type: "array",
            items: {
              type: "object",
              required: ["rowNumber", "data"],
              properties: {
                rowNumber: { type: "integer" },
                data: { type: "object" },
                reviewApproved: { type: "boolean" },
              },
            },
          },
        },
      },
      ConfirmBulkImportRequest: {
        type: "object",
        properties: {
          duplicatePolicy: { type: "string", enum: ["SKIP", "UPDATE", "REJECT"] },
          updateInventoryOnDuplicate: { type: "boolean" },
          idempotencyKey: { type: "string" },
          skipUnreviewedRows: { type: "boolean" },
        },
      },
    },
  },
};

export function setupSwagger(app: Express): void {
  app.get("/api-docs.json", (_req, res) => {
    res.status(HTTP_STATUS.OK).json(swaggerDocument);
  });
  app.use(
    APP_CONSTANTS.SWAGGER_UI_PATH,
    swaggerUi.serve,
    swaggerUi.setup(swaggerDocument),
  );
}